import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { Role, SessionStatus } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { createCycleCountSessionSchema, updateCycleCountItemSchema, paginationQuerySchema } from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { reconcileAfterCycleCount } from "../services/inventoryService";
import { logAction } from "../services/auditService";

export const cycleCountRouter = Router();
cycleCountRouter.use(authMiddleware as any);
cycleCountRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /cycle-count/sessions
cycleCountRouter.get("/sessions", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);

    const query = db.collection(collections.cycleCountSessions(storeId))
      .orderBy("createdAt", "desc");

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /cycle-count/sessions
cycleCountRouter.post("/sessions", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = createCycleCountSessionSchema.parse(req.body);

    const sessionId = uuidv4();
    const now = Timestamp.now();

    const session = {
      id: sessionId,
      storeId,
      userId: user.id,
      name: data.name,
      status: SessionStatus.IN_PROGRESS,
      totalItems: data.productIds.length,
      countedItems: 0,
      discrepancies: 0,
      createdAt: now,
      completedAt: null,
    };

    await db.collection(collections.cycleCountSessions(storeId)).doc(sessionId).set(session);

    // Create items for each product
    const batch = db.batch();
    for (const productId of data.productIds) {
      const productDoc = await db.collection(collections.products(storeId)).doc(productId).get();
      const expectedQty = productDoc.exists ? (productDoc.data()!.currentStock || 0) : 0;

      const itemId = uuidv4();
      batch.set(
        db.collection(collections.cycleCountItems(storeId, sessionId)).doc(itemId),
        {
          id: itemId,
          sessionId,
          productId,
          expectedQty,
          countedQty: null,
          discrepancy: 0,
          isResolved: false,
          resolvedBy: null,
          resolvedAt: null,
        },
      );
    }
    await batch.commit();

    res.status(201).json(session);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /cycle-count/sessions/:id
cycleCountRouter.get("/sessions/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    const sessionDoc = await db.collection(collections.cycleCountSessions(storeId)).doc(id).get();
    if (!sessionDoc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Session not found");

    const itemsSnap = await db.collection(collections.cycleCountItems(storeId, id)).get();
    const items = itemsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    res.json({ ...sessionDoc.data(), items });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// PATCH /cycle-count/sessions/:sessionId/items/:itemId
cycleCountRouter.patch("/sessions/:sessionId/items/:itemId", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { sessionId, itemId } = req.params;
    const { countedQty } = updateCycleCountItemSchema.parse(req.body);

    const itemRef = db.collection(collections.cycleCountItems(storeId, sessionId)).doc(itemId);
    const itemDoc = await itemRef.get();

    if (!itemDoc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Item not found");

    const item = itemDoc.data()!;
    const discrepancy = countedQty - item.expectedQty;

    await itemRef.update({ countedQty, discrepancy });

    // Update session counters
    const sessionRef = db.collection(collections.cycleCountSessions(storeId)).doc(sessionId);
    const allItems = await db.collection(collections.cycleCountItems(storeId, sessionId)).get();

    let countedItems = 0;
    let discrepancies = 0;
    allItems.docs.forEach((doc) => {
      const d = doc.data();
      const qty = doc.id === itemId ? countedQty : d.countedQty;
      if (qty !== null) countedItems++;
      const disc = doc.id === itemId ? discrepancy : d.discrepancy;
      if (disc !== 0) discrepancies++;
    });

    await sessionRef.update({ countedItems, discrepancies });

    res.json({ countedQty, discrepancy });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /cycle-count/sessions/:id/complete
cycleCountRouter.post("/sessions/:id/complete", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;

    const sessionRef = db.collection(collections.cycleCountSessions(storeId)).doc(id);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Session not found");

    const session = sessionDoc.data()!;
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new AppError(ErrorCode.CONFLICT, "Session is not in progress");
    }

    // Get all items with counts
    const itemsSnap = await db.collection(collections.cycleCountItems(storeId, id)).get();
    const itemsToReconcile = itemsSnap.docs
      .filter((doc) => doc.data().countedQty !== null && doc.data().discrepancy !== 0)
      .map((doc) => {
        const d = doc.data();
        return {
          productId: d.productId,
          expectedQty: d.expectedQty,
          countedQty: d.countedQty,
        };
      });

    // Apply adjustments
    await reconcileAfterCycleCount(storeId, user.id, itemsToReconcile);

    // Mark items as resolved
    const batch = db.batch();
    itemsSnap.docs.forEach((doc) => {
      if (doc.data().countedQty !== null) {
        batch.update(doc.ref, {
          isResolved: true,
          resolvedBy: user.id,
          resolvedAt: Timestamp.now(),
        });
      }
    });
    await batch.commit();

    await sessionRef.update({
      status: SessionStatus.COMPLETED,
      completedAt: Timestamp.now(),
    });

    await logAction(storeId, user.id, "COMPLETE", "cycleCountSession", id, null, {
      adjustments: itemsToReconcile.length,
    });

    res.json({ message: "Cycle count completed", adjustments: itemsToReconcile.length });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

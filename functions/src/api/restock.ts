import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { Role, PurchaseStatus, MovementType } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import {
  createPurchaseListSchema,
  updatePurchaseStatusSchema,
  verifyPurchaseItemSchema,
  paginationQuerySchema,
} from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { generateSuggestions } from "../services/restockAIService";
import { processMovement } from "../services/inventoryService";
import { logAction } from "../services/auditService";

export const restockRouter = Router();
restockRouter.use(authMiddleware as any);
restockRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /restock/suggestions
restockRouter.get("/suggestions", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const suggestions = await generateSuggestions(storeId);
    res.json({ data: suggestions });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /restock/purchase-lists
restockRouter.post("/purchase-lists", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = createPurchaseListSchema.parse(req.body);
    const now = Timestamp.now();

    const listId = uuidv4();
    const totalEstimatedCost = data.items.reduce(
      (sum, item) => sum + item.confirmedQty * item.unitCost,
      0,
    );

    const purchaseList = {
      id: listId,
      storeId,
      userId: user.id,
      name: data.name,
      supplierId: data.supplierId ?? null,
      status: PurchaseStatus.DRAFT,
      totalEstimatedCost,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection(collections.purchaseLists(storeId)).doc(listId).set(purchaseList);

    // Create items
    const batch = db.batch();
    for (const item of data.items) {
      const itemId = uuidv4();
      const estimatedTotal = item.confirmedQty * item.unitCost;
      batch.set(
        db.collection(collections.purchaseListItems(storeId, listId)).doc(itemId),
        {
          id: itemId,
          purchaseListId: listId,
          productId: item.productId,
          suggestedQty: item.suggestedQty,
          confirmedQty: item.confirmedQty,
          unitCost: item.unitCost,
          estimatedTotal,
          isVerified: false,
        },
      );
    }
    await batch.commit();

    await logAction(storeId, user.id, "CREATE", "purchaseList", listId, null, purchaseList as any);

    res.status(201).json(purchaseList);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /restock/purchase-lists
restockRouter.get("/purchase-lists", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);

    const query = db.collection(collections.purchaseLists(storeId))
      .orderBy("createdAt", "desc");

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /restock/purchase-lists/:id
restockRouter.get("/purchase-lists/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    const listDoc = await db.collection(collections.purchaseLists(storeId)).doc(id).get();
    if (!listDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Purchase list not found");
    }

    const itemsSnap = await db.collection(collections.purchaseListItems(storeId, id)).get();
    const items = itemsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    res.json({ ...listDoc.data(), items });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// PATCH /restock/purchase-lists/:id
restockRouter.patch("/purchase-lists/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;
    const { status } = updatePurchaseStatusSchema.parse(req.body);

    const listRef = db.collection(collections.purchaseLists(storeId)).doc(id);
    const listDoc = await listRef.get();

    if (!listDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Purchase list not found");
    }

    await listRef.update({ status, updatedAt: Timestamp.now() });

    await logAction(storeId, user.id, "UPDATE_STATUS", "purchaseList", id, { status: listDoc.data()!.status }, { status });

    res.json({ message: `Purchase list status updated to ${status}` });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /restock/purchase-lists/:id/verify
restockRouter.post("/purchase-lists/:id/verify", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;
    const { items } = verifyPurchaseItemSchema.parse(req.body);

    const listRef = db.collection(collections.purchaseLists(storeId)).doc(id);
    const listDoc = await listRef.get();

    if (!listDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Purchase list not found");
    }

    let allVerified = true;

    for (const item of items) {
      const itemRef = db.collection(collections.purchaseListItems(storeId, id)).doc(item.itemId);
      const itemDoc = await itemRef.get();

      if (!itemDoc.exists) continue;

      const itemData = itemDoc.data()!;
      await itemRef.update({ isVerified: true, confirmedQty: item.receivedQty });

      if (item.receivedQty < itemData.confirmedQty) {
        allVerified = false;
      }

      // Create restock movement + batch for received items
      if (item.receivedQty > 0) {
        await processMovement(
          storeId,
          user.id,
          itemData.productId,
          MovementType.RESTOCK,
          item.receivedQty,
          `Recepción de compra: lista ${id}`,
        );

        // Create batch
        const batchId = uuidv4();
        await db.collection(collections.batches(storeId)).doc(batchId).set({
          id: batchId,
          productId: itemData.productId,
          supplierId: listDoc.data()!.supplierId,
          purchaseCost: itemData.unitCost,
          quantity: item.receivedQty,
          remainingQty: item.receivedQty,
          expirationDate: null,
          receivedAt: Timestamp.now(),
        });
      }
    }

    // Update purchase list status
    const newStatus = allVerified ? PurchaseStatus.RECEIVED : PurchaseStatus.PARTIALLY_RECEIVED;
    await listRef.update({ status: newStatus, updatedAt: Timestamp.now() });

    res.json({ message: "Verification completed", status: newStatus });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

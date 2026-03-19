import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { Role } from "../models/enums";
import { calculateMargin } from "../models/product";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { createBatchSchema, batchActionSchema } from "../utils/validators";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { checkMarginThreshold } from "../services/pricingService";
import { logAction } from "../services/auditService";

export const batchesRouter = Router();
batchesRouter.use(authMiddleware as any);
batchesRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /products/:id/batches
batchesRouter.get("/products/:id/batches", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    const snapshot = await db.collection(collections.batches(storeId))
      .where("productId", "==", id)
      .orderBy("receivedAt", "desc")
      .get();

    const batches = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ data: batches });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /products/:id/batches
batchesRouter.post("/products/:id/batches", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id: productId } = req.params;
    const data = createBatchSchema.parse(req.body);

    const productDoc = await db.collection(collections.products(storeId)).doc(productId).get();
    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    const batchId = uuidv4();
    const batch = {
      id: batchId,
      productId,
      supplierId: data.supplierId ?? null,
      purchaseCost: data.purchaseCost,
      quantity: data.quantity,
      remainingQty: data.quantity,
      expirationDate: data.expirationDate
        ? Timestamp.fromDate(new Date(data.expirationDate))
        : null,
      receivedAt: Timestamp.now(),
    };

    await db.collection(collections.batches(storeId)).doc(batchId).set(batch);

    // Check if cost changed → margin alert
    const product = productDoc.data()!;
    if (data.purchaseCost !== product.costPrice) {
      await checkMarginThreshold(storeId, productId, data.purchaseCost);

      // Update product cost and margin
      const newMargin = calculateMargin(product.sellingPrice, data.purchaseCost);
      await db.collection(collections.products(storeId)).doc(productId).update({
        costPrice: data.purchaseCost,
        margin: newMargin,
        updatedAt: Timestamp.now(),
      });
    }

    await logAction(storeId, user.id, "CREATE", "batch", batchId, null, batch as any);

    res.status(201).json(batch);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// PATCH /batches/:id
batchesRouter.patch("/batches/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    // Find batch across the batches collection
    const batchRef = db.collection(collections.batches(storeId)).doc(id);
    const batchDoc = await batchRef.get();

    if (!batchDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Batch not found");
    }

    const updates: Record<string, unknown> = {};
    if (req.body.remainingQty !== undefined) updates.remainingQty = req.body.remainingQty;
    if (req.body.expirationDate !== undefined) {
      updates.expirationDate = req.body.expirationDate
        ? Timestamp.fromDate(new Date(req.body.expirationDate))
        : null;
    }

    await batchRef.update(updates);

    const updated = await batchRef.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /batches/:id/action
batchesRouter.post("/batches/:id/action", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;
    const { action, value } = batchActionSchema.parse(req.body);

    const batchRef = db.collection(collections.batches(storeId)).doc(id);
    const batchDoc = await batchRef.get();

    if (!batchDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Batch not found");
    }

    const batch = batchDoc.data()!;

    switch (action) {
      case "discount":
        if (value === undefined) throw new AppError(ErrorCode.VALIDATION_ERROR, "Value required for discount");
        await batchRef.update({ purchaseCost: batch.purchaseCost * (1 - value / 100) });
        break;
      case "return":
        await batchRef.update({ remainingQty: 0 });
        break;
      case "prioritize":
        // Mark batch as prioritized (move to front of FIFO)
        await batchRef.update({ receivedAt: Timestamp.now() });
        break;
    }

    await logAction(storeId, user.id, `BATCH_${action.toUpperCase()}`, "batch", id, null, { action, value });

    const updated = await batchRef.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /batches/expiring
batchesRouter.get("/batches/expiring", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const days = Number(req.query.days) || 30;
    const deadline = Timestamp.fromDate(new Date(Date.now() + days * 24 * 60 * 60 * 1000));

    const snapshot = await db.collection(collections.batches(storeId))
      .where("expirationDate", "<=", deadline)
      .where("remainingQty", ">", 0)
      .get();

    const batches = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ data: batches });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

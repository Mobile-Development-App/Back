import { Router } from "express";
import { db, collections } from "../config/firebase";
import { Role, ROLE_HIERARCHY, MovementType } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { createMovementSchema, adjustStockSchema, paginationQuerySchema } from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { processMovement } from "../services/inventoryService";
import { checkAndCreateAlerts } from "../services/alertEngine";

export const inventoryRouter = Router();
inventoryRouter.use(authMiddleware as any);
inventoryRouter.use(roleGuard(Role.EMPLOYEE) as any);

// POST /inventory/movements
inventoryRouter.post("/movements", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = createMovementSchema.parse(req.body);

    await processMovement(
      storeId,
      user.id,
      data.productId,
      data.type,
      data.quantity,
      data.reason,
      data.batchId ?? null,
    );

    await checkAndCreateAlerts(storeId, data.productId);

    res.status(201).json({ message: "Movement registered successfully" });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /inventory/movements
inventoryRouter.get("/movements", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);
    const { type, productId } = req.query;

    let query = db.collection(collections.stockMovements(storeId))
      .orderBy("createdAt", "desc") as FirebaseFirestore.Query;

    if (type) {
      query = query.where("type", "==", type);
    }
    if (productId) {
      query = query.where("productId", "==", productId);
    }

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /inventory/adjust
inventoryRouter.post("/adjust", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = adjustStockSchema.parse(req.body);

    const productDoc = await db.collection(collections.products(storeId))
      .doc(data.productId).get();

    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    const product = productDoc.data()!;
    const diff = Math.abs(data.newQuantity - product.currentStock);
    const threshold = product.currentStock * 0.5; // 50% change threshold

    // If adjustment exceeds threshold, require MANAGER role
    if (diff > threshold && ROLE_HIERARCHY[user.role] < ROLE_HIERARCHY[Role.MANAGER]) {
      throw new AppError(
        ErrorCode.APPROVAL_REQUIRED,
        `Adjustment of ${diff} units exceeds threshold. Requires MANAGER approval.`,
      );
    }

    const quantityChange = data.newQuantity - product.currentStock;
    await processMovement(
      storeId,
      user.id,
      data.productId,
      MovementType.ADJUSTMENT,
      quantityChange,
      data.reason,
    );

    await checkAndCreateAlerts(storeId, data.productId);

    res.json({ message: "Stock adjusted successfully", newQuantity: data.newQuantity });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /inventory/history/:productId
inventoryRouter.get("/history/:productId", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { productId } = req.params;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);

    const query = db.collection(collections.stockMovements(storeId))
      .where("productId", "==", productId)
      .orderBy("createdAt", "desc");

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

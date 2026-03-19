import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { Role, ROLE_HIERARCHY } from "../models/enums";
import { calculateMargin, Product } from "../models/product";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import {
  createProductSchema,
  updateProductSchema,
  createVariantSchema,
  mergeProductsSchema,
  paginationQuerySchema,
} from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { checkAndCreateAlerts } from "../services/alertEngine";
import { logAction } from "../services/auditService";

export const productsRouter = Router();
productsRouter.use(authMiddleware as any);
productsRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /products
productsRouter.get("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);
    const { category, stockStatus, search } = req.query;

    let query = db.collection(collections.products(storeId))
      .where("isDeleted", "==", false)
      .orderBy("name", "asc") as FirebaseFirestore.Query;

    if (category) {
      query = query.where("categoryId", "==", category);
    }

    if (stockStatus === "low") {
      // This requires a composite index
      query = db.collection(collections.products(storeId))
        .where("isDeleted", "==", false)
        .orderBy("currentStock", "asc");
    }

    const result = await paginateQuery<Product>(query, { limit, startAfter });

    // Client-side search filter if text search is requested
    if (search && typeof search === "string") {
      const term = search.toLowerCase();
      result.data = result.data.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term) ||
          (p.barcode && p.barcode.toLowerCase().includes(term)),
      );
    }

    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /products/low-stock
productsRouter.get("/low-stock", async (req, res) => {
  try {
    const storeId = req.storeId!;

    const snapshot = await db.collection(collections.products(storeId))
      .where("isDeleted", "==", false)
      .get();

    const products = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }) as Product)
      .filter((p) => p.currentStock > 0 && p.currentStock <= p.minStock);

    res.json({ data: products });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /products/out-of-stock
productsRouter.get("/out-of-stock", async (req, res) => {
  try {
    const storeId = req.storeId!;

    const snapshot = await db.collection(collections.products(storeId))
      .where("isDeleted", "==", false)
      .where("currentStock", "==", 0)
      .get();

    const products = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ data: products });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /products/expiring-soon
productsRouter.get("/expiring-soon", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const daysAhead = Number(req.query.days) || 30;
    const deadline = Timestamp.fromDate(
      new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000),
    );

    const batchesSnap = await db.collection(collections.batches(storeId))
      .where("expirationDate", "<=", deadline)
      .where("remainingQty", ">", 0)
      .get();

    const results = batchesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ data: results });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /products/dead-stock
productsRouter.get("/dead-stock", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { getDeadStockReport } = await import("../services/analyticsService");
    const deadStock = await getDeadStockReport(storeId);
    res.json({ data: deadStock });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /products/:id
productsRouter.get("/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    const productDoc = await db.collection(collections.products(storeId)).doc(id).get();
    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    const product = { id: productDoc.id, ...productDoc.data() };

    // Get batches for this product
    const batchesSnap = await db.collection(collections.batches(storeId))
      .where("productId", "==", id)
      .where("remainingQty", ">", 0)
      .orderBy("receivedAt", "desc")
      .get();

    const batches = batchesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    res.json({ ...product, batches });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /products
productsRouter.post("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = createProductSchema.parse(req.body);

    const margin = calculateMargin(data.sellingPrice, data.costPrice);
    const now = Timestamp.now();
    const id = uuidv4();

    const product = {
      id,
      storeId,
      ...data,
      supplierId: data.supplierId ?? null,
      barcode: data.barcode ?? null,
      imageUrl: data.imageUrl ?? null,
      margin,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection(collections.products(storeId)).doc(id).set(product);

    await logAction(storeId, user.id, "CREATE", "product", id, null, product);

    res.status(201).json(product);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// PATCH /products/:id
productsRouter.patch("/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;
    const data = updateProductSchema.parse(req.body);

    const productRef = db.collection(collections.products(storeId)).doc(id);
    const productDoc = await productRef.get();

    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    const oldData = productDoc.data()!;
    const updateData: Record<string, unknown> = { ...data, updatedAt: Timestamp.now() };

    // Recalculate margin if prices changed
    const costPrice = data.costPrice ?? oldData.costPrice;
    const sellingPrice = data.sellingPrice ?? oldData.sellingPrice;
    if (data.costPrice !== undefined || data.sellingPrice !== undefined) {
      updateData.margin = calculateMargin(sellingPrice, costPrice);
    }

    await productRef.update(updateData);

    await logAction(storeId, user.id, "UPDATE", "product", id, oldData as Record<string, unknown>, updateData);

    // Check alerts after stock/price changes
    await checkAndCreateAlerts(storeId, id);

    const updated = await productRef.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// DELETE /products/:id (soft delete)
productsRouter.delete("/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;

    const productRef = db.collection(collections.products(storeId)).doc(id);
    const productDoc = await productRef.get();

    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    await productRef.update({ isDeleted: true, updatedAt: Timestamp.now() });

    await logAction(storeId, user.id, "SOFT_DELETE", "product", id, null, null);

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /products/:id/variants
productsRouter.post("/:id/variants", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;
    const data = createVariantSchema.parse(req.body);

    const productDoc = await db.collection(collections.products(storeId)).doc(id).get();
    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    const variantId = uuidv4();
    const variant = { id: variantId, productId: id, ...data };

    await db.collection(collections.productVariants(storeId, id)).doc(variantId).set(variant);

    res.status(201).json(variant);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /products/:id/merge
productsRouter.post("/:id/merge", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id: targetId } = req.params;
    const { sourceProductIds } = mergeProductsSchema.parse(req.body);

    if (ROLE_HIERARCHY[user.role] < ROLE_HIERARCHY[Role.MANAGER]) {
      throw new AppError(ErrorCode.INSUFFICIENT_PERMISSIONS, "Merge requires MANAGER role");
    }

    const targetRef = db.collection(collections.products(storeId)).doc(targetId);
    const targetDoc = await targetRef.get();
    if (!targetDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Target product not found");
    }

    let additionalStock = 0;

    for (const sourceId of sourceProductIds) {
      const sourceRef = db.collection(collections.products(storeId)).doc(sourceId);
      const sourceDoc = await sourceRef.get();
      if (sourceDoc.exists) {
        additionalStock += sourceDoc.data()!.currentStock || 0;
        await sourceRef.update({ isDeleted: true, updatedAt: Timestamp.now() });
      }
    }

    await targetRef.update({
      currentStock: (targetDoc.data()!.currentStock || 0) + additionalStock,
      updatedAt: Timestamp.now(),
    });

    await logAction(storeId, user.id, "MERGE", "product", targetId, null, {
      sourceProductIds,
      additionalStock,
    });

    const merged = await targetRef.get();
    res.json({ id: merged.id, ...merged.data() });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});


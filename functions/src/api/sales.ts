import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { startOfDay, endOfDay, subDays, startOfWeek, startOfMonth, format } from "date-fns";
import { db, collections } from "../config/firebase";
import { Role, MovementType } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { createSaleSchema, paginationQuerySchema, salesSummaryQuerySchema } from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { processMovement } from "../services/inventoryService";
import { checkAndCreateAlerts } from "../services/alertEngine";

export const salesRouter = Router();
salesRouter.use(authMiddleware as any);
salesRouter.use(roleGuard(Role.EMPLOYEE) as any);

// POST /sales
salesRouter.post("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = createSaleSchema.parse(req.body);

    // Verify product exists and has enough stock
    const productDoc = await db.collection(collections.products(storeId))
      .doc(data.productId).get();

    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Product not found");
    }

    const product = productDoc.data()!;
    if (product.currentStock < data.quantity) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        `Insufficient stock. Available: ${product.currentStock}`,
      );
    }

    const totalAmount = data.quantity * data.unitPrice;
    const saleId = uuidv4();

    // Create sale record
    await db.collection(collections.saleRecords(storeId)).doc(saleId).set({
      id: saleId,
      storeId,
      productId: data.productId,
      userId: user.id,
      quantity: data.quantity,
      unitPrice: data.unitPrice,
      totalAmount,
      createdAt: Timestamp.now(),
    });

    // Process stock movement
    await processMovement(
      storeId,
      user.id,
      data.productId,
      MovementType.SALE,
      data.quantity,
      `Venta: ${data.quantity} unidades a $${data.unitPrice}`,
    );

    // Check for alerts
    await checkAndCreateAlerts(storeId, data.productId);

    res.status(201).json({
      id: saleId,
      productId: data.productId,
      quantity: data.quantity,
      unitPrice: data.unitPrice,
      totalAmount,
    });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /sales
salesRouter.get("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);

    const query = db.collection(collections.saleRecords(storeId))
      .orderBy("createdAt", "desc");

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /sales/summary
salesRouter.get("/summary", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { period, dateFrom, dateTo } = salesSummaryQuerySchema.parse(req.query);

    const now = new Date();
    const fromDate = dateFrom ? new Date(dateFrom) : subDays(now, 30);
    const toDate = dateTo ? new Date(dateTo) : now;

    const salesSnap = await db.collection(collections.saleRecords(storeId))
      .where("createdAt", ">=", Timestamp.fromDate(startOfDay(fromDate)))
      .where("createdAt", "<=", Timestamp.fromDate(endOfDay(toDate)))
      .orderBy("createdAt", "asc")
      .get();

    const summaryMap = new Map<string, { period: string; sales: number; revenue: number; units: number }>();

    salesSnap.docs.forEach((doc) => {
      const data = doc.data();
      const date = data.createdAt.toDate();

      let key: string;
      switch (period) {
        case "week":
          key = format(startOfWeek(date), "yyyy-MM-dd");
          break;
        case "month":
          key = format(startOfMonth(date), "yyyy-MM");
          break;
        default:
          key = format(date, "yyyy-MM-dd");
      }

      const existing = summaryMap.get(key) || { period: key, sales: 0, revenue: 0, units: 0 };
      existing.sales++;
      existing.revenue += data.totalAmount || 0;
      existing.units += data.quantity || 0;
      summaryMap.set(key, existing);
    });

    const summary = Array.from(summaryMap.values());

    res.json({
      period,
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
      data: summary,
      totals: {
        sales: summary.reduce((sum, s) => sum + s.sales, 0),
        revenue: Math.round(summary.reduce((sum, s) => sum + s.revenue, 0)),
        units: summary.reduce((sum, s) => sum + s.units, 0),
      },
    });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

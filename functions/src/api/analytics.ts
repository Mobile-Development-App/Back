import { Router } from "express";
import { Role } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { handleError } from "../utils/errors";
import {
  getDashboardKPIs,
  getSalesTrend,
  getStockByCategory,
  getRotationRanking,
  getMarginAnalysis,
  getDeadStockReport,
} from "../services/analyticsService";

export const analyticsRouter = Router();
analyticsRouter.use(authMiddleware as any);
analyticsRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /analytics/dashboard
analyticsRouter.get("/dashboard", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const kpis = await getDashboardKPIs(storeId);
    res.json(kpis);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /analytics/sales-trend
analyticsRouter.get("/sales-trend", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const days = Number(req.query.days) || 30;
    const trend = await getSalesTrend(storeId, days);
    res.json({ data: trend });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /analytics/stock-by-category
analyticsRouter.get("/stock-by-category", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const data = await getStockByCategory(storeId);
    res.json({ data });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /analytics/rotation
analyticsRouter.get("/rotation", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const limit = Number(req.query.limit) || 20;
    const data = await getRotationRanking(storeId, limit);
    res.json({ data });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /analytics/margins
analyticsRouter.get("/margins", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const data = await getMarginAnalysis(storeId);
    res.json({ data });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /analytics/waste
analyticsRouter.get("/waste", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const deadStock = await getDeadStockReport(storeId);
    res.json({ data: deadStock });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

import { Timestamp } from "firebase-admin/firestore";
import { subDays, startOfDay, endOfDay, format } from "date-fns";
import { db, collections } from "../config/firebase";
import { MovementType } from "../models/enums";
import { Product } from "../models/product";

export interface DashboardKPIs {
  totalProducts: number;
  totalStockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  todaySales: number;
  todayRevenue: number;
  activeAlerts: number;
}

export async function getDashboardKPIs(storeId: string): Promise<DashboardKPIs> {
  const today = new Date();
  const startOfToday = Timestamp.fromDate(startOfDay(today));
  const endOfToday = Timestamp.fromDate(endOfDay(today));

  const [productsSnap, salesSnap, alertsSnap] = await Promise.all([
    db.collection(collections.products(storeId)).where("isDeleted", "==", false).get(),
    db.collection(collections.saleRecords(storeId))
      .where("createdAt", ">=", startOfToday)
      .where("createdAt", "<=", endOfToday)
      .get(),
    db.collection(collections.alerts(storeId)).where("isRead", "==", false).get(),
  ]);

  let totalStockValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  productsSnap.docs.forEach((doc) => {
    const p = doc.data();
    totalStockValue += (p.currentStock || 0) * (p.costPrice || 0);
    if (p.currentStock === 0) outOfStockCount++;
    else if (p.currentStock <= p.minStock) lowStockCount++;
  });

  let todayRevenue = 0;
  salesSnap.docs.forEach((doc) => {
    todayRevenue += doc.data().totalAmount || 0;
  });

  return {
    totalProducts: productsSnap.size,
    totalStockValue: Math.round(totalStockValue),
    lowStockCount,
    outOfStockCount,
    todaySales: salesSnap.size,
    todayRevenue: Math.round(todayRevenue),
    activeAlerts: alertsSnap.size,
  };
}

export interface SalesTrendPoint {
  date: string;
  sales: number;
  revenue: number;
}

export async function getSalesTrend(
  storeId: string,
  days: number = 30,
): Promise<SalesTrendPoint[]> {
  const since = Timestamp.fromDate(subDays(new Date(), days));

  const salesSnap = await db.collection(collections.saleRecords(storeId))
    .where("createdAt", ">=", since)
    .orderBy("createdAt", "asc")
    .get();

  const trendMap = new Map<string, SalesTrendPoint>();

  salesSnap.docs.forEach((doc) => {
    const data = doc.data();
    const dateKey = format(data.createdAt.toDate(), "yyyy-MM-dd");
    const existing = trendMap.get(dateKey) || { date: dateKey, sales: 0, revenue: 0 };
    existing.sales++;
    existing.revenue += data.totalAmount || 0;
    trendMap.set(dateKey, existing);
  });

  return Array.from(trendMap.values());
}

export interface RotationItem {
  productId: string;
  productName: string;
  totalSold: number;
  currentStock: number;
  rotationRate: number;
}

export async function getRotationRanking(
  storeId: string,
  limit: number = 20,
): Promise<RotationItem[]> {
  const thirtyDaysAgo = Timestamp.fromDate(subDays(new Date(), 30));

  const [productsSnap, movementsSnap] = await Promise.all([
    db.collection(collections.products(storeId)).where("isDeleted", "==", false).get(),
    db.collection(collections.stockMovements(storeId))
      .where("type", "==", MovementType.SALE)
      .where("createdAt", ">=", thirtyDaysAgo)
      .get(),
  ]);

  const salesByProduct = new Map<string, number>();
  movementsSnap.docs.forEach((doc) => {
    const data = doc.data();
    const current = salesByProduct.get(data.productId) || 0;
    salesByProduct.set(data.productId, current + Math.abs(data.quantity));
  });

  const items: RotationItem[] = productsSnap.docs.map((doc) => {
    const p = doc.data() as Product;
    const totalSold = salesByProduct.get(doc.id) || 0;
    const avgStock = p.currentStock > 0 ? p.currentStock : 1;
    return {
      productId: doc.id,
      productName: p.name,
      totalSold,
      currentStock: p.currentStock,
      rotationRate: totalSold / avgStock,
    };
  });

  return items.sort((a, b) => b.rotationRate - a.rotationRate).slice(0, limit);
}

export async function getDeadStockReport(storeId: string): Promise<RotationItem[]> {
  const ranking = await getRotationRanking(storeId, 1000);
  return ranking.filter((item) => item.totalSold === 0 && item.currentStock > 0);
}

export interface StockByCategory {
  categoryId: string;
  productCount: number;
  totalStock: number;
  totalValue: number;
}

export async function getStockByCategory(storeId: string): Promise<StockByCategory[]> {
  const productsSnap = await db.collection(collections.products(storeId))
    .where("isDeleted", "==", false)
    .get();

  const categoryMap = new Map<string, StockByCategory>();

  productsSnap.docs.forEach((doc) => {
    const p = doc.data();
    const catId = p.categoryId || "uncategorized";
    const existing = categoryMap.get(catId) || {
      categoryId: catId,
      productCount: 0,
      totalStock: 0,
      totalValue: 0,
    };
    existing.productCount++;
    existing.totalStock += p.currentStock || 0;
    existing.totalValue += (p.currentStock || 0) * (p.costPrice || 0);
    categoryMap.set(catId, existing);
  });

  return Array.from(categoryMap.values());
}

export interface MarginAnalysis {
  productId: string;
  productName: string;
  costPrice: number;
  sellingPrice: number;
  margin: number;
}

export async function getMarginAnalysis(storeId: string): Promise<MarginAnalysis[]> {
  const productsSnap = await db.collection(collections.products(storeId))
    .where("isDeleted", "==", false)
    .get();

  return productsSnap.docs
    .map((doc) => {
      const p = doc.data() as Product;
      return {
        productId: doc.id,
        productName: p.name,
        costPrice: p.costPrice,
        sellingPrice: p.sellingPrice,
        margin: p.margin,
      };
    })
    .sort((a, b) => a.margin - b.margin);
}

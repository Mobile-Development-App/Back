import { Timestamp } from "firebase-admin/firestore";
import { subDays } from "date-fns";
import { db, collections } from "../config/firebase";
import { Product } from "../models/product";
import { MovementType } from "../models/enums";

export interface RestockSuggestion {
  productId: string;
  productName: string;
  currentStock: number;
  minStock: number;
  avgDailySales: number;
  daysUntilStockout: number | null;
  suggestedQty: number;
  estimatedCost: number;
  priority: "HIGH" | "MEDIUM" | "LOW";
}

export async function generateSuggestions(storeId: string): Promise<RestockSuggestion[]> {
  const thirtyDaysAgo = Timestamp.fromDate(subDays(new Date(), 30));

  // Get all active products
  const productsSnap = await db.collection(collections.products(storeId))
    .where("isDeleted", "==", false)
    .get();

  const suggestions: RestockSuggestion[] = [];

  for (const productDoc of productsSnap.docs) {
    const product = { id: productDoc.id, ...productDoc.data() } as Product;

    // Get sales movements for the last 30 days
    const salesSnap = await db.collection(collections.stockMovements(storeId))
      .where("productId", "==", product.id)
      .where("type", "==", MovementType.SALE)
      .where("createdAt", ">=", thirtyDaysAgo)
      .get();

    const totalSold = salesSnap.docs.reduce(
      (sum, doc) => sum + Math.abs(doc.data().quantity),
      0,
    );
    const avgDailySales = totalSold / 30;

    if (avgDailySales === 0 && product.currentStock > product.minStock) {
      continue;
    }

    const daysUntilStockout = avgDailySales > 0
      ? Math.floor(product.currentStock / avgDailySales)
      : null;

    // Suggest restocking to cover 30 days of demand + safety buffer
    const targetStock = Math.ceil(avgDailySales * 30) + product.minStock;
    const suggestedQty = Math.max(0, targetStock - product.currentStock);

    if (suggestedQty === 0) continue;

    let priority: "HIGH" | "MEDIUM" | "LOW";
    if (product.currentStock === 0 || (daysUntilStockout !== null && daysUntilStockout <= 3)) {
      priority = "HIGH";
    } else if (product.currentStock <= product.minStock || (daysUntilStockout !== null && daysUntilStockout <= 7)) {
      priority = "MEDIUM";
    } else {
      priority = "LOW";
    }

    suggestions.push({
      productId: product.id,
      productName: product.name,
      currentStock: product.currentStock,
      minStock: product.minStock,
      avgDailySales: Math.round(avgDailySales * 100) / 100,
      daysUntilStockout,
      suggestedQty,
      estimatedCost: suggestedQty * product.costPrice,
      priority,
    });
  }

  // Sort by priority (HIGH first) then by daysUntilStockout
  return suggestions.sort((a, b) => {
    const priorityOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;
    return (a.daysUntilStockout ?? Infinity) - (b.daysUntilStockout ?? Infinity);
  });
}

import { onSchedule } from "firebase-functions/v2/scheduler";
import { Timestamp } from "firebase-admin/firestore";
import { subDays } from "date-fns";
import { logger } from "firebase-functions/v2";
import { db, collections } from "../config/firebase";
import { MovementType, AlertType, AlertPriority } from "../models/enums";
import { Product } from "../models/product";
import { createAlert } from "../services/alertEngine";

export const detectDeadStock = onSchedule(
  {
    schedule: "0 7 * * 1", // Every Monday at 7 AM
    timeZone: "America/Bogota",
    region: "us-central1",
  },
  async () => {
    logger.info("Running weekly dead stock detection");

    const storesSnap = await db.collection(collections.stores).get();
    const thirtyDaysAgo = Timestamp.fromDate(subDays(new Date(), 30));

    for (const storeDoc of storesSnap.docs) {
      const storeId = storeDoc.id;

      const productsSnap = await db.collection(collections.products(storeId))
        .where("isDeleted", "==", false)
        .where("currentStock", ">", 0)
        .get();

      let deadStockCount = 0;

      for (const productDoc of productsSnap.docs) {
        const product = { id: productDoc.id, ...productDoc.data() } as Product;

        // Check if product had any sales in last 30 days
        const salesSnap = await db.collection(collections.stockMovements(storeId))
          .where("productId", "==", product.id)
          .where("type", "==", MovementType.SALE)
          .where("createdAt", ">=", thirtyDaysAgo)
          .limit(1)
          .get();

        if (salesSnap.empty) {
          await createAlert(
            storeId,
            product.id,
            AlertType.DEAD_STOCK,
            AlertPriority.INFO,
            "Stock muerto",
            `${product.name} no ha tenido ventas en los últimos 30 días (stock: ${product.currentStock})`,
            product.name,
          );
          deadStockCount++;
        }
      }

      logger.info(`Store ${storeId}: ${deadStockCount} dead stock products detected`);
    }
  },
);

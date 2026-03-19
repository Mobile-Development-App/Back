import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { db, collections } from "../config/firebase";
import { AlertType, AlertPriority } from "../models/enums";
import { createAlert } from "../services/alertEngine";

export const onBatchCreated = onDocumentCreated(
  "stores/{storeId}/batches/{batchId}",
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { storeId } = event.params;

    logger.info(`Batch created: ${event.params.batchId} for product ${data.productId}`);

    // Check if purchase cost differs from current product cost
    const productDoc = await db.collection(collections.products(storeId))
      .doc(data.productId).get();

    if (!productDoc.exists) return;

    const product = productDoc.data()!;

    if (data.purchaseCost !== product.costPrice) {
      await createAlert(
        storeId,
        data.productId,
        AlertType.PRICE_CHANGE,
        AlertPriority.INFO,
        "Cambio de precio",
        `Cambio de costo en ${product.name}: $${product.costPrice} → $${data.purchaseCost}`,
        product.name,
      );
    }
  },
);

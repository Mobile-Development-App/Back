import { onDocumentUpdated } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { AlertType, AlertPriority } from "../models/enums";
import { createAlert } from "../services/alertEngine";

export const onStockChange = onDocumentUpdated(
  "stores/{storeId}/products/{productId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();

    if (!before || !after) return;

    // Only process if currentStock changed
    if (before.currentStock === after.currentStock) return;

    const storeId = event.params.storeId;
    const productId = event.params.productId;

    logger.info(`Stock changed for ${productId}: ${before.currentStock} → ${after.currentStock}`);

    if (after.currentStock === 0) {
      await createAlert(
        storeId,
        productId,
        AlertType.OUT_OF_STOCK,
        AlertPriority.CRITICAL,
        "Producto agotado",
        `${after.name} está agotado`,
        after.name,
      );
    } else if (after.currentStock <= after.minStock && before.currentStock > before.minStock) {
      await createAlert(
        storeId,
        productId,
        AlertType.LOW_STOCK,
        AlertPriority.WARNING,
        "Stock bajo",
        `${after.name} tiene stock bajo: ${after.currentStock} unidades (mínimo: ${after.minStock})`,
        after.name,
      );
    }
  },
);

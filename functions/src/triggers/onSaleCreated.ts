import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { logAction } from "../services/auditService";

export const onSaleCreated = onDocumentCreated(
  "stores/{storeId}/saleRecords/{saleId}",
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { storeId } = event.params;

    logger.info(`Sale created: ${event.params.saleId} in store ${storeId}`);

    // Log audit entry
    await logAction(
      storeId,
      data.userId,
      "SALE_CREATED",
      "saleRecord",
      event.params.saleId,
      null,
      {
        productId: data.productId,
        quantity: data.quantity,
        totalAmount: data.totalAmount,
      },
    );
  },
);

import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions/v2";
import { logAction } from "../services/auditService";

export const onMovementCreated = onDocumentCreated(
  "stores/{storeId}/stockMovements/{movementId}",
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { storeId } = event.params;

    logger.info(`Movement created: ${data.type} for product ${data.productId}, qty: ${data.quantity}`);

    await logAction(
      storeId,
      data.userId,
      `MOVEMENT_${data.type}`,
      "stockMovement",
      event.params.movementId,
      null,
      {
        productId: data.productId,
        type: data.type,
        quantity: data.quantity,
        reason: data.reason,
      },
    );
  },
);

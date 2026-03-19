import { onSchedule } from "firebase-functions/v2/scheduler";
import { Timestamp } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { db, collections } from "../config/firebase";
import { ReservationStatus, MovementType } from "../models/enums";
import { processMovement } from "../services/inventoryService";

export const expireReservations = onSchedule(
  {
    schedule: "0 * * * *", // Every hour
    timeZone: "America/Bogota",
    region: "us-central1",
  },
  async () => {
    logger.info("Running hourly reservation expiration check");

    const storesSnap = await db.collection(collections.stores).get();
    const now = Timestamp.now();

    for (const storeDoc of storesSnap.docs) {
      const storeId = storeDoc.id;

      const expiredSnap = await db.collection(collections.reservations(storeId))
        .where("status", "==", ReservationStatus.ACTIVE)
        .where("pickupDeadline", "<", now)
        .get();

      for (const reservationDoc of expiredSnap.docs) {
        const reservation = reservationDoc.data();

        // Update status to EXPIRED
        await reservationDoc.ref.update({ status: ReservationStatus.EXPIRED });

        // Restore reserved stock
        await processMovement(
          storeId,
          "system",
          reservation.productId,
          MovementType.RETURN,
          reservation.quantity,
          `Reservación expirada: ${reservationDoc.id} (cliente: ${reservation.customerName})`,
        );

        logger.info(`Expired reservation ${reservationDoc.id} in store ${storeId}`);
      }

      if (!expiredSnap.empty) {
        logger.info(`Store ${storeId}: expired ${expiredSnap.size} reservations`);
      }
    }
  },
);

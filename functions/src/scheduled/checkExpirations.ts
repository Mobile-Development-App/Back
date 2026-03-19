import { onSchedule } from "firebase-functions/v2/scheduler";
import { Timestamp } from "firebase-admin/firestore";
import { logger } from "firebase-functions/v2";
import { addDays } from "date-fns";
import { db, collections } from "../config/firebase";
import { AlertType, AlertPriority } from "../models/enums";
import { Store } from "../models/store";
import { createAlert } from "../services/alertEngine";

export const checkExpirations = onSchedule(
  {
    schedule: "0 6 * * *",
    timeZone: "America/Bogota",
    region: "us-central1",
  },
  async () => {
    logger.info("Running daily expiration check");

    const storesSnap = await db.collection(collections.stores).get();

    for (const storeDoc of storesSnap.docs) {
      const store = storeDoc.data() as Store;
      const leadDays = store.alertConfig.expirationLeadDays;
      const deadline = Timestamp.fromDate(addDays(new Date(), leadDays));

      const batchesSnap = await db.collection(collections.batches(storeDoc.id))
        .where("expirationDate", "<=", deadline)
        .where("remainingQty", ">", 0)
        .get();

      for (const batchDoc of batchesSnap.docs) {
        const batch = batchDoc.data();
        const expirationDate = batch.expirationDate?.toDate();

        if (!expirationDate) continue;

        const now = new Date();
        const isExpired = expirationDate <= now;

        if (isExpired) {
          await createAlert(
            storeDoc.id,
            batch.productId,
            AlertType.EXPIRED,
            AlertPriority.CRITICAL,
            `Lote ${batchDoc.id} del producto ${batch.productId} ha expirado`,
          );
        } else {
          await createAlert(
            storeDoc.id,
            batch.productId,
            AlertType.EXPIRING_SOON,
            AlertPriority.WARNING,
            `Lote ${batchDoc.id} del producto ${batch.productId} expira el ${expirationDate.toISOString().split("T")[0]}`,
          );
        }
      }

      logger.info(`Store ${storeDoc.id}: checked ${batchesSnap.size} batches`);
    }
  },
);

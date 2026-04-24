/**
 * One-time migration: copies documents from stores/{storeId}/sales
 * to stores/{storeId}/saleRecords (the correct collection name).
 *
 * Call via: GET https://us-central1-inventaria-app-ae5ce.cloudfunctions.net/migrateSales
 * After running successfully, this function can be removed.
 */
import { onRequest } from "firebase-functions/v2/https";
import { db, collections } from "./config/firebase";

export const migrateSales = onRequest({ region: "us-central1" }, async (_req, res) => {
  const storesSnap = await db.collection(collections.stores).get();
  let totalMigrated = 0;

  for (const storeDoc of storesSnap.docs) {
    const storeId = storeDoc.id;

    // Read from the WRONG collection (where seed wrote)
    const salesSnap = await db.collection(`stores/${storeId}/sales`).get();

    if (salesSnap.empty) {
      continue;
    }

    // Copy to the CORRECT collection
    const batch = db.batch();
    let count = 0;

    for (const saleDoc of salesSnap.docs) {
      const data = saleDoc.data();
      const targetRef = db.collection(collections.saleRecords(storeId)).doc(saleDoc.id);
      batch.set(targetRef, data);
      count++;

      // Firestore batch limit is 500
      if (count % 450 === 0) {
        await batch.commit();
      }
    }

    await batch.commit();
    totalMigrated += count;

    console.log(`Store ${storeId}: migrated ${count} sales from 'sales' to 'saleRecords'`);
  }

  res.json({
    message: `Migration complete. ${totalMigrated} sale records migrated.`,
    totalMigrated,
  });
});

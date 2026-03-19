import { Timestamp } from "firebase-admin/firestore";
import { db, collections } from "../config/firebase";
import { Product, calculateMargin } from "../models/product";
import { AlertType, AlertPriority } from "../models/enums";
import { Store } from "../models/store";
import { createAlert } from "./alertEngine";

export { calculateMargin };

export async function recalculatePricesForCategory(
  storeId: string,
  categoryId: string,
  marginTarget: number,
): Promise<number> {
  const snapshot = await db.collection(collections.products(storeId))
    .where("categoryId", "==", categoryId)
    .where("isDeleted", "==", false)
    .get();

  let updated = 0;
  const batch = db.batch();

  snapshot.docs.forEach((doc) => {
    const product = doc.data() as Product;
    const newSellingPrice = product.costPrice / (1 - marginTarget / 100);
    const newMargin = calculateMargin(newSellingPrice, product.costPrice);

    batch.update(doc.ref, {
      sellingPrice: Math.ceil(newSellingPrice),
      margin: newMargin,
      updatedAt: Timestamp.now(),
    });
    updated++;
  });

  if (updated > 0) {
    await batch.commit();
  }
  return updated;
}

export async function checkMarginThreshold(
  storeId: string,
  productId: string,
  newCostPrice: number,
): Promise<void> {
  const productDoc = await db.collection(collections.products(storeId)).doc(productId).get();
  if (!productDoc.exists) return;

  const product = { id: productDoc.id, ...productDoc.data() } as Product;
  const newMargin = calculateMargin(product.sellingPrice, newCostPrice);

  const storeDoc = await db.collection(collections.stores).doc(storeId).get();
  if (!storeDoc.exists) return;

  const store = storeDoc.data() as Store;

  if (newMargin < store.alertConfig.marginThreshold) {
    await createAlert(
      storeId,
      productId,
      AlertType.MARGIN_WARNING,
      AlertPriority.WARNING,
      "Margen bajo",
      `Cambio de costo en ${product.name}: nuevo margen ${newMargin.toFixed(1)}% (umbral: ${store.alertConfig.marginThreshold}%)`,
      product.name,
    );
  }
}

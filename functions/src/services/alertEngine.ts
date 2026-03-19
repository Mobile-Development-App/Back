import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { AlertType, AlertPriority } from "../models/enums";
import { Product } from "../models/product";
import { Store } from "../models/store";

export async function createAlert(
  storeId: string,
  productId: string,
  type: AlertType,
  priority: AlertPriority,
  title: string,
  message: string,
  productName: string,
): Promise<void> {
  // Avoid duplicate active alerts for the same product+type
  const existing = await db.collection(collections.alerts(storeId))
    .where("productId", "==", productId)
    .where("type", "==", type)
    .where("isRead", "==", false)
    .limit(1)
    .get();

  if (!existing.empty) return;

  const id = uuidv4();
  await db.collection(collections.alerts(storeId)).doc(id).set({
    id,
    storeId,
    productId,
    type,
    priority,
    title,
    message,
    productName,
    isRead: false,
    createdAt: Timestamp.now(),
    readAt: null,
  });
}

export async function checkAndCreateAlerts(
  storeId: string,
  productId: string,
): Promise<void> {
  const productDoc = await db.collection(collections.products(storeId)).doc(productId).get();
  if (!productDoc.exists) return;

  const product = { id: productDoc.id, ...productDoc.data() } as Product;

  if (product.currentStock === 0) {
    await createAlert(
      storeId,
      productId,
      AlertType.OUT_OF_STOCK,
      AlertPriority.CRITICAL,
      "Producto agotado",
      `${product.name} está agotado`,
      product.name,
    );
  } else if (product.currentStock <= product.minStock) {
    await createAlert(
      storeId,
      productId,
      AlertType.LOW_STOCK,
      AlertPriority.WARNING,
      "Stock bajo",
      `${product.name} tiene stock bajo: ${product.currentStock} unidades (mínimo: ${product.minStock})`,
      product.name,
    );
  }

  // Check margin warning
  const storeDoc = await db.collection(collections.stores).doc(storeId).get();
  if (storeDoc.exists) {
    const store = storeDoc.data() as Store;
    if (product.margin < store.alertConfig.marginThreshold) {
      await createAlert(
        storeId,
        productId,
        AlertType.MARGIN_WARNING,
        AlertPriority.WARNING,
        "Margen bajo",
        `${product.name} tiene un margen bajo: ${product.margin.toFixed(1)}% (umbral: ${store.alertConfig.marginThreshold}%)`,
        product.name,
      );
    }
  }
}

export async function summarizeAlerts(
  storeId: string,
): Promise<Record<string, number>> {
  const snapshot = await db.collection(collections.alerts(storeId))
    .where("isRead", "==", false)
    .get();

  const summary: Record<string, number> = {
    [AlertPriority.CRITICAL]: 0,
    [AlertPriority.WARNING]: 0,
    [AlertPriority.INFO]: 0,
    total: 0,
  };

  snapshot.docs.forEach((doc) => {
    const data = doc.data();
    summary[data.priority as string] = (summary[data.priority as string] || 0) + 1;
    summary.total++;
  });

  return summary;
}

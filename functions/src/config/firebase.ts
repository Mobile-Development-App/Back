import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";

const app = initializeApp();
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

/** Firestore collection paths helper */
export const collections = {
  stores: "stores",
  storeUsers: (storeId: string) => `stores/${storeId}/users`,
  products: (storeId: string) => `stores/${storeId}/products`,
  productVariants: (storeId: string, productId: string) =>
    `stores/${storeId}/products/${productId}/variants`,
  batches: (storeId: string) => `stores/${storeId}/batches`,
  stockMovements: (storeId: string) => `stores/${storeId}/stockMovements`,
  alerts: (storeId: string) => `stores/${storeId}/alerts`,
  saleRecords: (storeId: string) => `stores/${storeId}/saleRecords`,
  purchaseLists: (storeId: string) => `stores/${storeId}/purchaseLists`,
  purchaseListItems: (storeId: string, listId: string) =>
    `stores/${storeId}/purchaseLists/${listId}/items`,
  reservations: (storeId: string) => `stores/${storeId}/reservations`,
  cycleCountSessions: (storeId: string) => `stores/${storeId}/cycleCountSessions`,
  cycleCountItems: (storeId: string, sessionId: string) =>
    `stores/${storeId}/cycleCountSessions/${sessionId}/items`,
  auditLogs: (storeId: string) => `stores/${storeId}/auditLogs`,
} as const;

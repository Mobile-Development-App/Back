import { Timestamp } from "firebase-admin/firestore";

export interface Batch {
  id: string;
  productId: string;
  supplierId: string | null;
  purchaseCost: number;
  quantity: number;
  remainingQty: number;
  expirationDate: Timestamp | null;
  receivedAt: Timestamp;
}

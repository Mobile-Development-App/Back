import { Timestamp } from "firebase-admin/firestore";

export interface SaleRecord {
  id: string;
  storeId: string;
  productId: string;
  userId: string;
  quantity: number;
  unitPrice: number;
  /** Computed: quantity * unitPrice */
  totalAmount: number;
  createdAt: Timestamp;
}

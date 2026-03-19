import { Timestamp } from "firebase-admin/firestore";
import { PurchaseStatus } from "./enums";

export interface PurchaseList {
  id: string;
  storeId: string;
  userId: string;
  name: string;
  supplierId: string | null;
  status: PurchaseStatus;
  totalEstimatedCost: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PurchaseListItem {
  id: string;
  purchaseListId: string;
  productId: string;
  suggestedQty: number;
  confirmedQty: number;
  unitCost: number;
  /** Computed: confirmedQty * unitCost */
  estimatedTotal: number;
  isVerified: boolean;
}

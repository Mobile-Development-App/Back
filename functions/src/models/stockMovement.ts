import { Timestamp } from "firebase-admin/firestore";
import { MovementType } from "./enums";

export interface StockMovement {
  id: string;
  productId: string;
  storeId: string;
  userId: string;
  batchId: string | null;
  type: MovementType;
  quantity: number;
  reason: string;
  createdAt: Timestamp;
}

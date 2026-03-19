import { Timestamp } from "firebase-admin/firestore";
import { AlertType, AlertPriority } from "./enums";

export interface Alert {
  id: string;
  storeId: string;
  productId: string;
  type: AlertType;
  priority: AlertPriority;
  title: string;
  message: string;
  productName: string;
  isRead: boolean;
  createdAt: Timestamp;
  readAt: Timestamp | null;
}

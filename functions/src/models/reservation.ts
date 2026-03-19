import { Timestamp } from "firebase-admin/firestore";
import { ReservationStatus } from "./enums";

export interface Reservation {
  id: string;
  storeId: string;
  productId: string;
  userId: string;
  customerName: string;
  quantity: number;
  pickupDeadline: Timestamp;
  status: ReservationStatus;
  createdAt: Timestamp;
}

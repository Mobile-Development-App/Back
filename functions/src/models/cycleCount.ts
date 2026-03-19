import { Timestamp } from "firebase-admin/firestore";
import { SessionStatus } from "./enums";

export interface CycleCountSession {
  id: string;
  storeId: string;
  userId: string;
  name: string;
  status: SessionStatus;
  totalItems: number;
  countedItems: number;
  discrepancies: number;
  createdAt: Timestamp;
  completedAt: Timestamp | null;
}

export interface CycleCountItem {
  id: string;
  sessionId: string;
  productId: string;
  expectedQty: number;
  countedQty: number | null;
  /** Computed: (countedQty ?? 0) - expectedQty */
  discrepancy: number;
  isResolved: boolean;
  resolvedBy: string | null;
  resolvedAt: Timestamp | null;
}

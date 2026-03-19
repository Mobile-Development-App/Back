import { Timestamp } from "firebase-admin/firestore";

export interface AuditLog {
  id: string;
  storeId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: Timestamp;
}

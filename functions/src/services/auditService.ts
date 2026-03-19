import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";

export async function logAction(
  storeId: string,
  userId: string,
  action: string,
  entityType: string,
  entityId: string,
  oldValue: Record<string, unknown> | null = null,
  newValue: Record<string, unknown> | null = null,
): Promise<void> {
  const id = uuidv4();
  await db.collection(collections.auditLogs(storeId)).doc(id).set({
    id,
    storeId,
    userId,
    action,
    entityType,
    entityId,
    oldValue,
    newValue,
    createdAt: Timestamp.now(),
  });
}

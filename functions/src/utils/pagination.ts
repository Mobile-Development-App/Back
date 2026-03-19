import { Query, DocumentSnapshot } from "firebase-admin/firestore";
import { db } from "../config/firebase";

export interface PaginationParams {
  limit: number;
  startAfter?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export async function paginateQuery<T>(
  query: Query,
  params: PaginationParams,
): Promise<PaginatedResult<T>> {
  const { limit, startAfter } = params;

  let paginatedQuery = query.limit(limit + 1);

  if (startAfter) {
    const cursorDoc = await db.doc(startAfter).get();
    if (cursorDoc.exists) {
      paginatedQuery = paginatedQuery.startAfter(cursorDoc);
    }
  }

  const snapshot = await paginatedQuery.get();
  const docs = snapshot.docs;
  const hasMore = docs.length > limit;
  const resultDocs = hasMore ? docs.slice(0, limit) : docs;

  const data = resultDocs.map((doc: DocumentSnapshot) => ({
    id: doc.id,
    ...doc.data(),
  })) as T[];

  const lastDoc = resultDocs[resultDocs.length - 1];
  const nextCursor = hasMore && lastDoc ? lastDoc.ref.path : null;

  return { data, nextCursor, hasMore };
}

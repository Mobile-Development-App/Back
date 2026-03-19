import { Router } from "express";
import { db, collections } from "../config/firebase";
import { Role } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { paginationQuerySchema } from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError } from "../utils/errors";

export const auditRouter = Router();
auditRouter.use(authMiddleware as any);
auditRouter.use(roleGuard(Role.OWNER) as any);

// GET /audit/logs
auditRouter.get("/logs", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);
    const { entityType, userId, action } = req.query;

    let query = db.collection(collections.auditLogs(storeId))
      .orderBy("createdAt", "desc") as FirebaseFirestore.Query;

    if (entityType) query = query.where("entityType", "==", entityType);
    if (userId) query = query.where("userId", "==", userId);
    if (action) query = query.where("action", "==", action);

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { db, collections } from "../config/firebase";
import { Role } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { alertQuerySchema } from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { summarizeAlerts } from "../services/alertEngine";

export const alertsRouter = Router();
alertsRouter.use(authMiddleware as any);
alertsRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /alerts
alertsRouter.get("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { type, priority, isRead, limit, startAfter } = alertQuerySchema.parse(req.query);

    let query = db.collection(collections.alerts(storeId))
      .orderBy("createdAt", "desc") as FirebaseFirestore.Query;

    if (type) query = query.where("type", "==", type);
    if (priority) query = query.where("priority", "==", priority);
    if (isRead !== undefined) query = query.where("isRead", "==", isRead === "true");

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /alerts/summary
alertsRouter.get("/summary", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const summary = await summarizeAlerts(storeId);
    res.json(summary);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// PATCH /alerts/:id/read
alertsRouter.patch("/:id/read", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    const alertRef = db.collection(collections.alerts(storeId)).doc(id);
    const alertDoc = await alertRef.get();

    if (!alertDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "Alert not found");
    }

    await alertRef.update({ isRead: true, readAt: Timestamp.now() });

    res.json({ message: "Alert marked as read" });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /alerts/mark-all-read
alertsRouter.post("/mark-all-read", async (req, res) => {
  try {
    const storeId = req.storeId!;

    const snapshot = await db.collection(collections.alerts(storeId))
      .where("isRead", "==", false)
      .get();

    const batch = db.batch();
    const now = Timestamp.now();

    snapshot.docs.forEach((doc) => {
      batch.update(doc.ref, { isRead: true, readAt: now });
    });

    await batch.commit();

    res.json({ message: `${snapshot.size} alerts marked as read` });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

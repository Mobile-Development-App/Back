import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { Role, ReservationStatus, MovementType } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { createReservationSchema, updateReservationSchema, paginationQuerySchema } from "../utils/validators";
import { paginateQuery } from "../utils/pagination";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { processMovement } from "../services/inventoryService";

export const reservationsRouter = Router();
reservationsRouter.use(authMiddleware as any);
reservationsRouter.use(roleGuard(Role.EMPLOYEE) as any);

// GET /reservations
reservationsRouter.get("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { limit, startAfter } = paginationQuerySchema.parse(req.query);
    const { status } = req.query;

    let query = db.collection(collections.reservations(storeId))
      .orderBy("createdAt", "desc") as FirebaseFirestore.Query;

    if (status) query = query.where("status", "==", status);

    const result = await paginateQuery(query, { limit, startAfter });
    res.json(result);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// GET /reservations/:id
reservationsRouter.get("/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { id } = req.params;

    const doc = await db.collection(collections.reservations(storeId)).doc(id).get();
    if (!doc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Reservation not found");

    res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// POST /reservations
reservationsRouter.post("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const data = createReservationSchema.parse(req.body);

    // Check stock availability
    const productDoc = await db.collection(collections.products(storeId))
      .doc(data.productId).get();

    if (!productDoc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Product not found");

    const product = productDoc.data()!;
    if (product.currentStock < data.quantity) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, `Insufficient stock. Available: ${product.currentStock}`);
    }

    const id = uuidv4();
    const reservation = {
      id,
      storeId,
      productId: data.productId,
      userId: user.id,
      customerName: data.customerName,
      quantity: data.quantity,
      pickupDeadline: Timestamp.fromDate(new Date(data.pickupDeadline)),
      status: ReservationStatus.ACTIVE,
      createdAt: Timestamp.now(),
    };

    await db.collection(collections.reservations(storeId)).doc(id).set(reservation);

    // Reserve stock
    await processMovement(
      storeId, user.id, data.productId, MovementType.RESERVATION,
      data.quantity, `Reservación para ${data.customerName}`,
    );

    res.status(201).json(reservation);
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// PATCH /reservations/:id
reservationsRouter.patch("/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;
    const data = updateReservationSchema.parse(req.body);

    const reservationRef = db.collection(collections.reservations(storeId)).doc(id);
    const reservationDoc = await reservationRef.get();

    if (!reservationDoc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Reservation not found");

    const current = reservationDoc.data()!;

    if (data.status === ReservationStatus.PICKED_UP && current.status === ReservationStatus.ACTIVE) {
      // No need to restore stock — it was already decremented
    } else if (data.status === ReservationStatus.CANCELLED && current.status === ReservationStatus.ACTIVE) {
      // Restore reserved stock
      await processMovement(
        storeId, user.id, current.productId, MovementType.RETURN,
        current.quantity, `Reservación cancelada: ${id}`,
      );
    }

    const updates: Record<string, unknown> = {};
    if (data.status) updates.status = data.status;
    if (data.customerName) updates.customerName = data.customerName;
    if (data.quantity) updates.quantity = data.quantity;
    if (data.pickupDeadline) updates.pickupDeadline = Timestamp.fromDate(new Date(data.pickupDeadline));

    await reservationRef.update(updates);

    const updated = await reservationRef.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

// DELETE /reservations/:id
reservationsRouter.delete("/:id", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const user = req.user!;
    const { id } = req.params;

    const reservationRef = db.collection(collections.reservations(storeId)).doc(id);
    const reservationDoc = await reservationRef.get();

    if (!reservationDoc.exists) throw new AppError(ErrorCode.NOT_FOUND, "Reservation not found");

    const current = reservationDoc.data()!;

    if (current.status === ReservationStatus.ACTIVE) {
      await processMovement(
        storeId, user.id, current.productId, MovementType.RETURN,
        current.quantity, `Reservación eliminada: ${id}`,
      );
    }

    await reservationRef.update({ status: ReservationStatus.CANCELLED });

    res.json({ message: "Reservation cancelled" });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

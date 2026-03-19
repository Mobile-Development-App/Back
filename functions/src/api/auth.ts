import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { auth, db, collections } from "../config/firebase";
import { Role } from "../models/enums";
import { DEFAULT_ALERT_CONFIG } from "../models/store";
import { registerSchema } from "../utils/validators";
import { handleError, AppError, ErrorCode } from "../utils/errors";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);

    // Create Firebase Auth user
    const userRecord = await auth.createUser({
      email: data.email,
      password: data.password,
      displayName: data.name,
    });

    const now = Timestamp.now();
    const storeId = uuidv4();

    // Create store
    await db.collection(collections.stores).doc(storeId).set({
      id: storeId,
      name: data.storeName,
      address: data.storeAddress ?? "",
      phone: data.storePhone ?? "",
      currency: "COP",
      language: "es",
      timezone: "America/Bogota",
      darkMode: false,
      predictiveRestockEnabled: true,
      alertConfig: DEFAULT_ALERT_CONFIG,
      createdAt: now,
      updatedAt: now,
    });

    // Create user in store
    await db.collection(collections.storeUsers(storeId)).doc(userRecord.uid).set({
      id: userRecord.uid,
      storeId,
      email: data.email,
      name: data.name,
      role: Role.OWNER,
      isActive: true,
      createdAt: now,
      lastLogin: now,
    });

    // Set custom claims
    await auth.setCustomUserClaims(userRecord.uid, {
      storeId,
      role: Role.OWNER,
    });

    res.status(201).json({
      uid: userRecord.uid,
      storeId,
      email: data.email,
      name: data.name,
      role: Role.OWNER,
    });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

authRouter.post("/login", async (req, res) => {
  try {
    const { uid } = req.body;
    if (!uid) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "uid is required");
    }

    // Get storeId from custom claims (set during register)
    const userRecord = await auth.getUser(uid);
    const claims = userRecord.customClaims as { storeId?: string; role?: string } | undefined;

    let storeId = claims?.storeId;

    // Fallback: search across all stores if claims are missing
    if (!storeId) {
      const storesSnap = await db.collection(collections.stores).get();
      for (const storeDoc of storesSnap.docs) {
        const userDoc = await db
          .collection(collections.storeUsers(storeDoc.id))
          .doc(uid)
          .get();
        if (userDoc.exists) {
          storeId = storeDoc.id;
          break;
        }
      }
    }

    if (!storeId) {
      throw new AppError(ErrorCode.NOT_FOUND, "No store found for this user");
    }

    const userDoc = await db.collection(collections.storeUsers(storeId)).doc(uid).get();
    if (!userDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, "User not found");
    }

    const user = userDoc.data()!;

    // Refresh custom claims with current role + storeId
    await auth.setCustomUserClaims(uid, {
      storeId,
      role: user.role,
    });

    // Update last login
    await userDoc.ref.update({ lastLogin: Timestamp.now() });

    res.json({
      uid,
      storeId,
      email: user.email,
      name: user.name,
      role: user.role,
    });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

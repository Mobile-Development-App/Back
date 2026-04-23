import { Router } from "express";
import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { auth, db, collections } from "../config/firebase";
import { Role } from "../models/enums";
import { DEFAULT_ALERT_CONFIG } from "../models/store";
import { registerSchema, oauthRegisterSchema } from "../utils/validators";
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

/**
 * POST /auth/oauth-register
 *
 * Provisions a store + storeUser document for a user that was created in
 * Firebase Auth via an OAuth provider (Google, Microsoft, Apple, etc.).
 *
 * Unlike /auth/register, this endpoint does NOT create the Firebase Auth user
 * — the OAuth provider already did. We just create the backend data.
 *
 * Security: we verify the uid exists in Firebase Auth AND that the email from
 * the body matches the one in Firebase Auth, so a malicious client can't
 * provision a store for someone else's uid.
 *
 * Idempotent: if the user already has a store, returns the existing data
 * instead of creating a duplicate.
 */
authRouter.post("/oauth-register", async (req, res) => {
  try {
    const data = oauthRegisterSchema.parse(req.body);

    // 1. Verify the Firebase Auth user exists and email matches
    let userRecord;
    try {
      userRecord = await auth.getUser(data.uid);
    } catch {
      throw new AppError(
        ErrorCode.NOT_FOUND,
        "Firebase Auth user does not exist. Sign in with the OAuth provider first.",
      );
    }

    if (userRecord.email !== data.email) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        "Email mismatch: the email in the body does not match the Firebase Auth record.",
      );
    }

    // 2. Idempotency: if a storeUser already exists for this uid, return it
    const existingClaims = userRecord.customClaims as
      | { storeId?: string; role?: string }
      | undefined;

    if (existingClaims?.storeId) {
      const existingStoreDoc = await db
        .collection(collections.storeUsers(existingClaims.storeId))
        .doc(data.uid)
        .get();

      if (existingStoreDoc.exists) {
        const existingUser = existingStoreDoc.data()!;
        res.status(200).json({
          uid: data.uid,
          storeId: existingClaims.storeId,
          email: existingUser.email,
          name: existingUser.name,
          role: existingUser.role,
          alreadyRegistered: true,
        });
        return;
      }
    }

    // 3. Create a new store + storeUser for this OAuth user
    const now = Timestamp.now();
    const storeId = uuidv4();
    const storeName = data.storeName ?? `Tienda de ${data.name}`;

    await db.collection(collections.stores).doc(storeId).set({
      id: storeId,
      name: storeName,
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

    await db.collection(collections.storeUsers(storeId)).doc(data.uid).set({
      id: data.uid,
      storeId,
      email: data.email,
      name: data.name,
      role: Role.OWNER,
      isActive: true,
      provider: "oauth",
      createdAt: now,
      lastLogin: now,
    });

    // 4. Set custom claims so future /auth/login calls are fast
    await auth.setCustomUserClaims(data.uid, {
      storeId,
      role: Role.OWNER,
    });

    res.status(201).json({
      uid: data.uid,
      storeId,
      email: data.email,
      name: data.name,
      role: Role.OWNER,
      alreadyRegistered: false,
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

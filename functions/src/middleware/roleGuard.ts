import { Request, Response, NextFunction } from "express";
import { db, collections } from "../config/firebase";
import { Role, ROLE_HIERARCHY } from "../models/enums";
import { User } from "../models/user";
import { AppError, ErrorCode } from "../utils/errors";

export function roleGuard(minRole: Role) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const storeId = req.headers["x-store-id"] as string | undefined;
      if (!storeId) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, "Missing X-Store-Id header");
      }

      const uid = req.uid;
      if (!uid) {
        throw new AppError(ErrorCode.UNAUTHORIZED, "Not authenticated");
      }

      const userDoc = await db
        .collection(collections.storeUsers(storeId))
        .doc(uid)
        .get();

      if (!userDoc.exists) {
        throw new AppError(ErrorCode.UNAUTHORIZED, "User not found in this store");
      }

      const user = { id: userDoc.id, ...userDoc.data() } as User;

      if (!user.isActive) {
        throw new AppError(ErrorCode.UNAUTHORIZED, "User account is deactivated");
      }

      if (ROLE_HIERARCHY[user.role] < ROLE_HIERARCHY[minRole]) {
        throw new AppError(
          ErrorCode.INSUFFICIENT_PERMISSIONS,
          `Requires ${minRole} role or higher`,
        );
      }

      req.storeId = storeId;
      req.user = user;
      next();
    } catch (error) {
      if (error instanceof AppError) {
        res.status(error.status).json({ error: { code: error.code, message: error.message } });
        return;
      }
      res.status(500).json({
        error: { code: ErrorCode.INTERNAL_ERROR, message: "Authorization check failed" },
      });
    }
  };
}

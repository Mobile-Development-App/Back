import { Request, Response, NextFunction } from "express";
import { auth } from "../config/firebase";
import { AppError, ErrorCode } from "../utils/errors";

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw new AppError(ErrorCode.UNAUTHORIZED, "Missing or invalid Authorization header");
    }

    const idToken = authHeader.split("Bearer ")[1];
    const decodedToken = await auth.verifyIdToken(idToken);

    req.uid = decodedToken.uid;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.status).json({ error: { code: error.code, message: error.message } });
      return;
    }
    res.status(401).json({
      error: { code: ErrorCode.UNAUTHORIZED, message: "Invalid or expired token" },
    });
  }
}

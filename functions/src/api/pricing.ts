import { Router } from "express";
import { Role } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { handleError, AppError, ErrorCode } from "../utils/errors";
import { recalculatePricesForCategory } from "../services/pricingService";

export const pricingRouter = Router();
pricingRouter.use(authMiddleware as any);
pricingRouter.use(roleGuard(Role.MANAGER) as any);

// POST /pricing/recalculate
pricingRouter.post("/recalculate", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const { categoryId, marginTarget } = req.body;

    if (!categoryId || marginTarget === undefined) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, "categoryId and marginTarget are required");
    }

    const updated = await recalculatePricesForCategory(storeId, categoryId, marginTarget);

    res.json({ message: `${updated} products updated`, updated });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

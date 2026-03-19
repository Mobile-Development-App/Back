import { Router } from "express";
import { logger } from "firebase-functions/v2";
import { Role } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { telemetryEventSchema } from "../utils/validators";
import { handleError } from "../utils/errors";

export const telemetryRouter = Router();
telemetryRouter.use(authMiddleware as any);
telemetryRouter.use(roleGuard(Role.EMPLOYEE) as any);

// POST /telemetry/events
telemetryRouter.post("/events", async (req, res) => {
  try {
    const user = req.user!;
    const { events } = telemetryEventSchema.parse(req.body);

    // Log telemetry events
    events.forEach((event) => {
      logger.info("Telemetry event", {
        userId: user.id,
        eventName: event.name,
        params: event.params,
        timestamp: event.timestamp,
      });
    });

    res.json({ message: `${events.length} events received` });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

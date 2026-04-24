import { onRequest } from "firebase-functions/v2/https";
import express from "express";
import cors from "cors";

// Import API routers
import { authRouter } from "./api/auth";
import { productsRouter } from "./api/products";
import { inventoryRouter } from "./api/inventory";
import { salesRouter } from "./api/sales";
import { batchesRouter } from "./api/batches";
import { alertsRouter } from "./api/alerts";
import { restockRouter } from "./api/restock";
import { reservationsRouter } from "./api/reservations";
import { cycleCountRouter } from "./api/cycleCount";
import { analyticsRouter } from "./api/analytics";
import { exportsRouter } from "./api/exports";
import { auditRouter } from "./api/audit";
import { telemetryRouter } from "./api/telemetry";
import { pricingRouter } from "./api/pricing";

// Import triggers
export { onStockChange } from "./triggers/onStockChange";
export { onSaleCreated } from "./triggers/onSaleCreated";
export { onBatchCreated } from "./triggers/onBatchCreated";
export { onMovementCreated } from "./triggers/onMovementCreated";

// Import scheduled functions
export { checkExpirations } from "./scheduled/checkExpirations";
export { detectDeadStock } from "./scheduled/detectDeadStock";
export { expireReservations } from "./scheduled/expireReservations";

// Seed function (call once to populate test data)
export { seedData } from "./seed";

// Create Express app
const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// Health check (before auth-protected routers)
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Mount routers
app.use("/auth", authRouter);
app.use("/products", productsRouter);
app.use("/inventory", inventoryRouter);
app.use("/sales", salesRouter);
app.use("/", batchesRouter); // batches routes have /products/:id/batches and /batches/* paths
app.use("/alerts", alertsRouter);
app.use("/restock", restockRouter);
app.use("/reservations", reservationsRouter);
app.use("/cycle-count", cycleCountRouter);
app.use("/analytics", analyticsRouter);
app.use("/exports", exportsRouter);
app.use("/audit", auditRouter);
app.use("/telemetry", telemetryRouter);
app.use("/pricing", pricingRouter);

// Export the Express app as a Firebase Function
export const api = onRequest({ region: "us-central1" }, app);

// Temporary migration function — remove after running once
export { migrateSales } from "./migrateSales";

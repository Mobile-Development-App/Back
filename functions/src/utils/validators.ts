import { z } from "zod";
import {
  MovementType,
  AlertType,
  AlertPriority,
  PurchaseStatus,
  ReservationStatus,
  RegistrationMethod,
  ExportFormat,
} from "../models/enums";

// --- Auth ---
export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(100),
  storeName: z.string().min(1).max(100),
  storeAddress: z.string().max(200).optional(),
  storePhone: z.string().max(20).optional(),
});

/// Schema for OAuth-based registration (Google, Microsoft, etc.).
/// The user was already created in Firebase Auth via the OAuth provider.
/// We only need to provision the store + storeUser document for them.
export const oauthRegisterSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1).max(100),
  storeName: z.string().min(1).max(100).optional(),
  storeAddress: z.string().max(200).optional(),
  storePhone: z.string().max(20).optional(),
});

// --- Products ---
export const createProductSchema = z.object({
  categoryId: z.string().min(1),
  supplierId: z.string().nullable().optional(),
  name: z.string().min(1).max(200),
  sku: z.string().min(1).max(50),
  barcode: z.string().nullable().optional(),
  costPrice: z.number().min(0),
  sellingPrice: z.number().min(0),
  currentStock: z.number().int().min(0),
  minStock: z.number().int().min(0),
  location: z.string().default(""),
  imageUrl: z.string().url().nullable().optional(),
  unit: z.string().default("unidad"),
  registrationMethod: z.nativeEnum(RegistrationMethod).default(RegistrationMethod.MANUAL),
});

export const updateProductSchema = createProductSchema.partial();

export const createVariantSchema = z.object({
  attribute: z.string().min(1),
  value: z.string().min(1),
});

export const mergeProductsSchema = z.object({
  sourceProductIds: z.array(z.string()).min(1),
});

// --- Inventory ---
export const createMovementSchema = z.object({
  productId: z.string().min(1),
  batchId: z.string().nullable().optional(),
  type: z.nativeEnum(MovementType),
  quantity: z.number().int(),
  reason: z.string().min(1).max(500),
});

export const adjustStockSchema = z.object({
  productId: z.string().min(1),
  newQuantity: z.number().int().min(0),
  reason: z.string().min(1).max(500),
});

// --- Batches ---
export const createBatchSchema = z.object({
  supplierId: z.string().nullable().optional(),
  purchaseCost: z.number().min(0),
  quantity: z.number().int().min(1),
  expirationDate: z.string().datetime().nullable().optional(),
});

export const batchActionSchema = z.object({
  action: z.enum(["discount", "return", "prioritize"]),
  value: z.number().optional(),
});

// --- Sales ---
export const createSaleSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1),
  unitPrice: z.number().min(0),
});

// --- Alerts ---
export const alertQuerySchema = z.object({
  type: z.nativeEnum(AlertType).optional(),
  priority: z.nativeEnum(AlertPriority).optional(),
  isRead: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  startAfter: z.string().optional(),
});

// --- Purchase Lists ---
export const createPurchaseListSchema = z.object({
  name: z.string().min(1).max(200),
  supplierId: z.string().nullable().optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    suggestedQty: z.number().int().min(1),
    confirmedQty: z.number().int().min(0),
    unitCost: z.number().min(0),
  })).min(1),
});

export const updatePurchaseStatusSchema = z.object({
  status: z.nativeEnum(PurchaseStatus),
});

export const verifyPurchaseItemSchema = z.object({
  items: z.array(z.object({
    itemId: z.string().min(1),
    receivedQty: z.number().int().min(0),
  })).min(1),
});

// --- Reservations ---
export const createReservationSchema = z.object({
  productId: z.string().min(1),
  customerName: z.string().min(1).max(200),
  quantity: z.number().int().min(1),
  pickupDeadline: z.string().datetime(),
});

export const updateReservationSchema = z.object({
  status: z.nativeEnum(ReservationStatus).optional(),
  customerName: z.string().min(1).max(200).optional(),
  quantity: z.number().int().min(1).optional(),
  pickupDeadline: z.string().datetime().optional(),
});

// --- Cycle Count ---
export const createCycleCountSessionSchema = z.object({
  name: z.string().min(1).max(200),
  productIds: z.array(z.string()).min(1),
});

export const updateCycleCountItemSchema = z.object({
  countedQty: z.number().int().min(0),
});

// --- Exports ---
export const exportSchema = z.object({
  format: z.nativeEnum(ExportFormat),
  type: z.enum(["products", "sales", "movements", "inventory"]),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

// --- Telemetry ---
export const telemetryEventSchema = z.object({
  events: z.array(z.object({
    name: z.string().min(1),
    params: z.record(z.string(), z.unknown()).optional(),
    timestamp: z.string().datetime(),
  })).min(1),
});

// --- Generic pagination query ---
export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  startAfter: z.string().optional(),
});

// --- Sales summary ---
export const salesSummaryQuerySchema = z.object({
  period: z.enum(["day", "week", "month"]).default("day"),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

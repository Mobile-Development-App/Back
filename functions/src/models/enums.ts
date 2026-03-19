export enum Role {
  OWNER = "OWNER",
  MANAGER = "MANAGER",
  EMPLOYEE = "EMPLOYEE",
}

export enum MovementType {
  SALE = "SALE",
  RESTOCK = "RESTOCK",
  ADJUSTMENT = "ADJUSTMENT",
  RETURN = "RETURN",
  DAMAGE = "DAMAGE",
  TRANSFER = "TRANSFER",
  RESERVATION = "RESERVATION",
  CYCLE_COUNT = "CYCLE_COUNT",
}

export enum AlertType {
  LOW_STOCK = "LOW_STOCK",
  OUT_OF_STOCK = "OUT_OF_STOCK",
  EXPIRING_SOON = "EXPIRING_SOON",
  EXPIRED = "EXPIRED",
  MARGIN_WARNING = "MARGIN_WARNING",
  DEAD_STOCK = "DEAD_STOCK",
  PRICE_CHANGE = "PRICE_CHANGE",
}

export enum AlertPriority {
  CRITICAL = "CRITICAL",
  WARNING = "WARNING",
  INFO = "INFO",
}

export enum PurchaseStatus {
  DRAFT = "DRAFT",
  SENT = "SENT",
  PARTIALLY_RECEIVED = "PARTIALLY_RECEIVED",
  RECEIVED = "RECEIVED",
  CANCELLED = "CANCELLED",
}

export enum ReservationStatus {
  ACTIVE = "ACTIVE",
  PICKED_UP = "PICKED_UP",
  EXPIRED = "EXPIRED",
  CANCELLED = "CANCELLED",
}

export enum SessionStatus {
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum RegistrationMethod {
  BARCODE_SCAN = "BARCODE_SCAN",
  AI_RECOGNITION = "AI_RECOGNITION",
  MANUAL = "MANUAL",
}

export enum ExportFormat {
  PDF = "PDF",
  EXCEL_CSV = "EXCEL_CSV",
}

export enum SupportType {
  BUG = "BUG",
  FEATURE_REQUEST = "FEATURE_REQUEST",
  QUESTION = "QUESTION",
  OTHER = "OTHER",
}

export enum SupportStatus {
  OPEN = "OPEN",
  IN_PROGRESS = "IN_PROGRESS",
  RESOLVED = "RESOLVED",
  CLOSED = "CLOSED",
}

/** Role hierarchy for permission checks: OWNER > MANAGER > EMPLOYEE */
export const ROLE_HIERARCHY: Record<Role, number> = {
  [Role.OWNER]: 3,
  [Role.MANAGER]: 2,
  [Role.EMPLOYEE]: 1,
};

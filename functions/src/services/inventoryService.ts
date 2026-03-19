import { Timestamp } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db, collections } from "../config/firebase";
import { MovementType } from "../models/enums";
import { Product } from "../models/product";
import { AppError, ErrorCode } from "../utils/errors";
import { logAction } from "./auditService";

export async function updateStock(
  storeId: string,
  productId: string,
  quantityChange: number,
  userId: string,
  type: MovementType,
  reason: string,
  batchId: string | null = null,
): Promise<void> {
  const productRef = db.collection(collections.products(storeId)).doc(productId);

  await db.runTransaction(async (transaction) => {
    const productDoc = await transaction.get(productRef);
    if (!productDoc.exists) {
      throw new AppError(ErrorCode.NOT_FOUND, `Product ${productId} not found`);
    }

    const product = productDoc.data() as Product;
    const newStock = product.currentStock + quantityChange;

    if (newStock < 0) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        `Insufficient stock. Current: ${product.currentStock}, requested change: ${quantityChange}`,
      );
    }

    transaction.update(productRef, {
      currentStock: newStock,
      updatedAt: Timestamp.now(),
    });

    const movementId = uuidv4();
    const movementRef = db.collection(collections.stockMovements(storeId)).doc(movementId);
    transaction.set(movementRef, {
      id: movementId,
      productId,
      storeId,
      userId,
      batchId,
      type,
      quantity: quantityChange,
      reason,
      createdAt: Timestamp.now(),
    });
  });

  await logAction(storeId, userId, `STOCK_${type}`, "product", productId, null, {
    quantityChange,
    reason,
  });
}

export async function processMovement(
  storeId: string,
  userId: string,
  productId: string,
  type: MovementType,
  quantity: number,
  reason: string,
  batchId: string | null = null,
): Promise<string> {
  let quantityChange: number;

  switch (type) {
    case MovementType.SALE:
    case MovementType.DAMAGE:
    case MovementType.RESERVATION:
      quantityChange = -Math.abs(quantity);
      break;
    case MovementType.RESTOCK:
    case MovementType.RETURN:
      quantityChange = Math.abs(quantity);
      break;
    case MovementType.ADJUSTMENT:
    case MovementType.CYCLE_COUNT:
    case MovementType.TRANSFER:
      quantityChange = quantity;
      break;
    default:
      throw new AppError(ErrorCode.VALIDATION_ERROR, `Invalid movement type: ${type}`);
  }

  await updateStock(storeId, productId, quantityChange, userId, type, reason, batchId);
  return productId;
}

export async function reconcileAfterCycleCount(
  storeId: string,
  userId: string,
  items: Array<{ productId: string; expectedQty: number; countedQty: number }>,
): Promise<void> {
  for (const item of items) {
    const discrepancy = item.countedQty - item.expectedQty;
    if (discrepancy !== 0) {
      await updateStock(
        storeId,
        item.productId,
        discrepancy,
        userId,
        MovementType.CYCLE_COUNT,
        `Cycle count adjustment: expected ${item.expectedQty}, counted ${item.countedQty}`,
      );
    }
  }
}

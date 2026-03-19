import { Timestamp } from "firebase-admin/firestore";
import { RegistrationMethod } from "./enums";

export interface Product {
  id: string;
  storeId: string;
  categoryId: string;
  supplierId: string | null;
  name: string;
  sku: string;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  /** Computed: ((sellingPrice - costPrice) / sellingPrice) * 100 */
  margin: number;
  currentStock: number;
  minStock: number;
  location: string;
  imageUrl: string | null;
  unit: string;
  registrationMethod: RegistrationMethod;
  isDeleted: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ProductVariant {
  id: string;
  productId: string;
  attribute: string;
  value: string;
}

export function calculateMargin(sellingPrice: number, costPrice: number): number {
  if (sellingPrice <= 0) return 0;
  return ((sellingPrice - costPrice) / sellingPrice) * 100;
}

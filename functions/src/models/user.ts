import { Timestamp } from "firebase-admin/firestore";
import { Role } from "./enums";

export interface User {
  id: string;
  storeId: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: Timestamp;
  lastLogin: Timestamp;
}

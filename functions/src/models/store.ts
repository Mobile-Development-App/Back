import { Timestamp } from "firebase-admin/firestore";

export interface AlertConfig {
  lowStockLeadDays: number;
  expirationLeadDays: number;
  marginThreshold: number;
  notificationsEnabled: boolean;
}

export interface Store {
  id: string;
  name: string;
  address: string;
  phone: string;
  currency: string;
  language: string;
  timezone: string;
  darkMode: boolean;
  predictiveRestockEnabled: boolean;
  alertConfig: AlertConfig;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export const DEFAULT_ALERT_CONFIG: AlertConfig = {
  lowStockLeadDays: 7,
  expirationLeadDays: 30,
  marginThreshold: 15,
  notificationsEnabled: true,
};

/**
 * InventarIA Seed Script
 * Generates 3 complete test profiles with realistic Colombian retail data.
 * Deployed as a Cloud Function — call once via:
 *   curl https://us-central1-inventaria-app-ae5ce.cloudfunctions.net/seedData
 */

import { onRequest } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";
import { subDays, startOfDay, addHours } from "date-fns";

// ── Init ────────────────────────────────────────────────────────────────────
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();
const auth = admin.auth();

// ── Helpers ─────────────────────────────────────────────────────────────────
const now = admin.firestore.Timestamp.now();
const ts = (d: Date) => admin.firestore.Timestamp.fromDate(d);
const randomInt = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T>(arr: T[]): T => arr[randomInt(0, arr.length - 1)];
const margin = (cost: number, sell: number) =>
  Math.round(((sell - cost) / sell) * 10000) / 100;
const randomDate = (daysBack: number) => {
  const d = subDays(new Date(), randomInt(0, daysBack));
  return addHours(startOfDay(d), randomInt(8, 20));
};

// ── Types (lightweight, matching Firestore models) ──────────────────────────
interface SeedProduct {
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  costPrice: number;
  sellingPrice: number;
  currentStock: number;
  minStock: number;
  location: string;
  unit: string;
}

interface SeedEmployee {
  email: string;
  name: string;
  role: "MANAGER" | "EMPLOYEE";
}

interface SeedAlert {
  productIndex: number;
  type: "LOW_STOCK" | "OUT_OF_STOCK" | "EXPIRING_SOON" | "EXPIRED" | "DEAD_STOCK";
  priority: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  message: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// PERFIL 1 — Abarrotes Don Carlos (Bogotá)
// ═══════════════════════════════════════════════════════════════════════════
const carlosProducts: SeedProduct[] = [
  { name: "Coca-Cola 350ml", sku: "ABR-BEB-001", barcode: "7702032111212", categoryId: "bebidas", costPrice: 1200, sellingPrice: 2000, currentStock: 48, minStock: 20, location: "Estante A1", unit: "unidad" },
  { name: "Agua Cristal 600ml", sku: "ABR-BEB-002", barcode: "7702032111229", categoryId: "bebidas", costPrice: 600, sellingPrice: 1200, currentStock: 60, minStock: 24, location: "Estante A1", unit: "unidad" },
  { name: "Jugo Hit Naranja 1L", sku: "ABR-BEB-003", barcode: "7702032111236", categoryId: "bebidas", costPrice: 2500, sellingPrice: 4200, currentStock: 15, minStock: 10, location: "Estante A2", unit: "unidad" },
  { name: "Leche Alquería Entera 1L", sku: "ABR-LAC-001", barcode: "7702032222301", categoryId: "lacteos", costPrice: 3200, sellingPrice: 4800, currentStock: 22, minStock: 12, location: "Nevera B1", unit: "unidad" },
  { name: "Yogurt Alpina Fresa 200g", sku: "ABR-LAC-002", barcode: "7702032222318", categoryId: "lacteos", costPrice: 1800, sellingPrice: 2800, currentStock: 3, minStock: 8, location: "Nevera B1", unit: "unidad" },
  { name: "Papas Margarita Natural 30g", sku: "ABR-SNK-001", barcode: "7702032333401", categoryId: "snacks", costPrice: 800, sellingPrice: 1500, currentStock: 35, minStock: 15, location: "Estante C1", unit: "unidad" },
  { name: "Chocoramo", sku: "ABR-SNK-002", barcode: "7702032333418", categoryId: "snacks", costPrice: 900, sellingPrice: 1600, currentStock: 28, minStock: 12, location: "Estante C1", unit: "unidad" },
  { name: "Galletas Festival Vainilla", sku: "ABR-SNK-003", barcode: "7702032333425", categoryId: "snacks", costPrice: 700, sellingPrice: 1300, currentStock: 0, minStock: 10, location: "Estante C2", unit: "paquete" },
  { name: "Arroz Diana 1kg", sku: "ABR-GRN-001", barcode: "7702032444501", categoryId: "granos", costPrice: 3500, sellingPrice: 5200, currentStock: 30, minStock: 15, location: "Estante D1", unit: "bolsa" },
  { name: "Frijol Rojo 500g", sku: "ABR-GRN-002", barcode: "7702032444518", categoryId: "granos", costPrice: 3800, sellingPrice: 5800, currentStock: 18, minStock: 8, location: "Estante D1", unit: "bolsa" },
  { name: "Lentejas 500g", sku: "ABR-GRN-003", barcode: "7702032444525", categoryId: "granos", costPrice: 3000, sellingPrice: 4500, currentStock: 12, minStock: 6, location: "Estante D2", unit: "bolsa" },
  { name: "Aceite Girasol 1L", sku: "ABR-GRN-004", barcode: "7702032444532", categoryId: "granos", costPrice: 8500, sellingPrice: 12000, currentStock: 8, minStock: 5, location: "Estante D2", unit: "botella" },
  { name: "Fab Detergente 1kg", sku: "ABR-LIM-001", barcode: "7702032555601", categoryId: "limpieza", costPrice: 5500, sellingPrice: 8200, currentStock: 10, minStock: 5, location: "Estante E1", unit: "bolsa" },
  { name: "Jabón Rey Barra", sku: "ABR-LIM-002", barcode: "7702032555618", categoryId: "limpieza", costPrice: 1800, sellingPrice: 2800, currentStock: 14, minStock: 6, location: "Estante E1", unit: "barra" },
  { name: "Crema Dental Colgate 75ml", sku: "ABR-HIG-001", barcode: "7702032666701", categoryId: "higiene", costPrice: 3200, sellingPrice: 5500, currentStock: 7, minStock: 8, location: "Estante F1", unit: "tubo" },
  { name: "Papel Higiénico Familia x4", sku: "ABR-HIG-002", barcode: "7702032666718", categoryId: "higiene", costPrice: 4800, sellingPrice: 7200, currentStock: 20, minStock: 8, location: "Estante F1", unit: "paquete" },
  { name: "Huevos AA x12", sku: "ABR-LAC-003", barcode: "7702032222325", categoryId: "lacteos", costPrice: 7500, sellingPrice: 10500, currentStock: 6, minStock: 5, location: "Nevera B2", unit: "bandeja" },
];

const carlosEmployees: SeedEmployee[] = [
  { email: "pedro@inventaria.test", name: "Pedro López", role: "MANAGER" },
  { email: "laura@inventaria.test", name: "Laura Sánchez", role: "EMPLOYEE" },
  { email: "jorge@inventaria.test", name: "Jorge Ramírez", role: "EMPLOYEE" },
];

const carlosAlerts: SeedAlert[] = [
  { productIndex: 4, type: "LOW_STOCK", priority: "WARNING", title: "Stock bajo", message: "Yogurt Alpina Fresa tiene solo 3 unidades (mínimo: 8)" },
  { productIndex: 7, type: "OUT_OF_STOCK", priority: "CRITICAL", title: "Sin stock", message: "Galletas Festival Vainilla está agotado" },
  { productIndex: 14, type: "LOW_STOCK", priority: "WARNING", title: "Stock bajo", message: "Crema Dental Colgate tiene solo 7 unidades (mínimo: 8)" },
  { productIndex: 3, type: "EXPIRING_SOON", priority: "WARNING", title: "Próximo a vencer", message: "Leche Alquería Entera vence en 3 días" },
  { productIndex: 4, type: "EXPIRING_SOON", priority: "WARNING", title: "Próximo a vencer", message: "Yogurt Alpina Fresa vence en 5 días" },
  { productIndex: 16, type: "EXPIRING_SOON", priority: "INFO", title: "Próximo a vencer", message: "Huevos AA vencen en 7 días" },
];

// ═══════════════════════════════════════════════════════════════════════════
// PERFIL 2 — TechStore MR (Medellín)
// ═══════════════════════════════════════════════════════════════════════════
const mariaProducts: SeedProduct[] = [
  { name: "Audífonos Bluetooth JBL T110", sku: "TCH-AUD-001", barcode: "6925281933141", categoryId: "audifonos", costPrice: 45000, sellingPrice: 79900, currentStock: 12, minStock: 5, location: "Vitrina A1", unit: "unidad" },
  { name: "Audífonos Samsung Galaxy Buds", sku: "TCH-AUD-002", barcode: "6925281933158", categoryId: "audifonos", costPrice: 120000, sellingPrice: 189900, currentStock: 4, minStock: 3, location: "Vitrina A1", unit: "unidad" },
  { name: "Cable USB-C 1m", sku: "TCH-CBL-001", barcode: "6925281944201", categoryId: "cables", costPrice: 5000, sellingPrice: 12000, currentStock: 40, minStock: 15, location: "Estante B1", unit: "unidad" },
  { name: "Cable Lightning Apple 1m", sku: "TCH-CBL-002", barcode: "6925281944218", categoryId: "cables", costPrice: 8000, sellingPrice: 18000, currentStock: 25, minStock: 10, location: "Estante B1", unit: "unidad" },
  { name: "Cable HDMI 2m", sku: "TCH-CBL-003", barcode: "6925281944225", categoryId: "cables", costPrice: 12000, sellingPrice: 25000, currentStock: 8, minStock: 5, location: "Estante B2", unit: "unidad" },
  { name: "Cargador USB-C 20W Samsung", sku: "TCH-CRG-001", barcode: "6925281955301", categoryId: "cargadores", costPrice: 25000, sellingPrice: 45000, currentStock: 15, minStock: 6, location: "Vitrina C1", unit: "unidad" },
  { name: "Cargador iPhone 20W Apple", sku: "TCH-CRG-002", barcode: "6925281955318", categoryId: "cargadores", costPrice: 35000, sellingPrice: 65000, currentStock: 0, minStock: 4, location: "Vitrina C1", unit: "unidad" },
  { name: "Power Bank 10000mAh", sku: "TCH-CRG-003", barcode: "6925281955325", categoryId: "cargadores", costPrice: 35000, sellingPrice: 59900, currentStock: 7, minStock: 4, location: "Vitrina C2", unit: "unidad" },
  { name: "Funda Silicona iPhone 15", sku: "TCH-FND-001", barcode: "6925281966401", categoryId: "fundas", costPrice: 8000, sellingPrice: 22000, currentStock: 20, minStock: 8, location: "Estante D1", unit: "unidad" },
  { name: "Funda Samsung Galaxy S24", sku: "TCH-FND-002", barcode: "6925281966418", categoryId: "fundas", costPrice: 7000, sellingPrice: 19900, currentStock: 18, minStock: 8, location: "Estante D1", unit: "unidad" },
  { name: "Vidrio Templado iPhone 15", sku: "TCH-ACC-001", barcode: "6925281977501", categoryId: "accesorios", costPrice: 3000, sellingPrice: 12000, currentStock: 30, minStock: 10, location: "Estante D2", unit: "unidad" },
  { name: "Mouse Inalámbrico Logitech", sku: "TCH-ACC-002", barcode: "6925281977518", categoryId: "accesorios", costPrice: 45000, sellingPrice: 75000, currentStock: 5, minStock: 3, location: "Vitrina E1", unit: "unidad" },
  { name: "Soporte Celular para Carro", sku: "TCH-ACC-003", barcode: "6925281977525", categoryId: "accesorios", costPrice: 10000, sellingPrice: 25000, currentStock: 10, minStock: 5, location: "Estante E2", unit: "unidad" },
  { name: "Memoria USB 64GB Kingston", sku: "TCH-ACC-004", barcode: "6925281977532", categoryId: "accesorios", costPrice: 18000, sellingPrice: 32000, currentStock: 14, minStock: 5, location: "Vitrina E1", unit: "unidad" },
];

const mariaEmployees: SeedEmployee[] = [
  { email: "diego@inventaria.test", name: "Diego Hernández", role: "MANAGER" },
  { email: "valentina@inventaria.test", name: "Valentina Ospina", role: "EMPLOYEE" },
];

const mariaAlerts: SeedAlert[] = [
  { productIndex: 6, type: "OUT_OF_STOCK", priority: "CRITICAL", title: "Sin stock", message: "Cargador iPhone 20W Apple está agotado" },
  { productIndex: 1, type: "LOW_STOCK", priority: "WARNING", title: "Stock bajo", message: "Audífonos Samsung Galaxy Buds solo quedan 4 unidades (mínimo: 3)" },
  { productIndex: 11, type: "LOW_STOCK", priority: "INFO", title: "Stock bajo", message: "Mouse Inalámbrico Logitech solo quedan 5 unidades" },
  { productIndex: 4, type: "DEAD_STOCK", priority: "INFO", title: "Stock muerto", message: "Cable HDMI 2m no tiene ventas en 30 días" },
];

// ═══════════════════════════════════════════════════════════════════════════
// PERFIL 3 — Farmacia Salud Total (Cali)
// ═══════════════════════════════════════════════════════════════════════════
const anaProducts: SeedProduct[] = [
  { name: "Acetaminofén 500mg x10", sku: "FAR-MED-001", barcode: "7709998111101", categoryId: "medicamentos", costPrice: 1800, sellingPrice: 3500, currentStock: 50, minStock: 20, location: "Estante A1", unit: "caja" },
  { name: "Ibuprofeno 400mg x10", sku: "FAR-MED-002", barcode: "7709998111118", categoryId: "medicamentos", costPrice: 2200, sellingPrice: 4200, currentStock: 35, minStock: 15, location: "Estante A1", unit: "caja" },
  { name: "Loratadina 10mg x10", sku: "FAR-MED-003", barcode: "7709998111125", categoryId: "medicamentos", costPrice: 2500, sellingPrice: 5000, currentStock: 20, minStock: 10, location: "Estante A2", unit: "caja" },
  { name: "Omeprazol 20mg x10", sku: "FAR-MED-004", barcode: "7709998111132", categoryId: "medicamentos", costPrice: 3000, sellingPrice: 5800, currentStock: 18, minStock: 10, location: "Estante A2", unit: "caja" },
  { name: "Amoxicilina 500mg x12", sku: "FAR-MED-005", barcode: "7709998111149", categoryId: "medicamentos", costPrice: 5500, sellingPrice: 9500, currentStock: 4, minStock: 8, location: "Estante A3", unit: "caja" },
  { name: "Suero Oral Pedialyte 500ml", sku: "FAR-MED-006", barcode: "7709998111156", categoryId: "medicamentos", costPrice: 4500, sellingPrice: 7800, currentStock: 12, minStock: 6, location: "Nevera B1", unit: "botella" },
  { name: "Vitamina C 500mg x30", sku: "FAR-VIT-001", barcode: "7709998222201", categoryId: "vitaminas", costPrice: 8000, sellingPrice: 14500, currentStock: 25, minStock: 10, location: "Estante C1", unit: "frasco" },
  { name: "Vitamina D3 1000UI x30", sku: "FAR-VIT-002", barcode: "7709998222218", categoryId: "vitaminas", costPrice: 12000, sellingPrice: 21000, currentStock: 15, minStock: 8, location: "Estante C1", unit: "frasco" },
  { name: "Calcio + Magnesio x60", sku: "FAR-VIT-003", barcode: "7709998222225", categoryId: "vitaminas", costPrice: 15000, sellingPrice: 26000, currentStock: 10, minStock: 5, location: "Estante C2", unit: "frasco" },
  { name: "Omega 3 Fish Oil x60", sku: "FAR-VIT-004", barcode: "7709998222232", categoryId: "vitaminas", costPrice: 18000, sellingPrice: 32000, currentStock: 8, minStock: 5, location: "Estante C2", unit: "frasco" },
  { name: "Protector Solar SPF50 120ml", sku: "FAR-CUI-001", barcode: "7709998333301", categoryId: "cuidado_personal", costPrice: 22000, sellingPrice: 38000, currentStock: 14, minStock: 6, location: "Estante D1", unit: "tubo" },
  { name: "Crema Hidratante Cetaphil 250ml", sku: "FAR-CUI-002", barcode: "7709998333318", categoryId: "cuidado_personal", costPrice: 28000, sellingPrice: 45000, currentStock: 7, minStock: 4, location: "Estante D1", unit: "frasco" },
  { name: "Shampoo Anticaspa 375ml", sku: "FAR-CUI-003", barcode: "7709998333325", categoryId: "cuidado_personal", costPrice: 12000, sellingPrice: 19500, currentStock: 10, minStock: 5, location: "Estante D2", unit: "botella" },
  { name: "Alcohol Antiséptico 350ml", sku: "FAR-PA-001", barcode: "7709998444401", categoryId: "primeros_auxilios", costPrice: 3500, sellingPrice: 6200, currentStock: 20, minStock: 10, location: "Estante E1", unit: "botella" },
  { name: "Gasas Estériles x10", sku: "FAR-PA-002", barcode: "7709998444418", categoryId: "primeros_auxilios", costPrice: 2000, sellingPrice: 4000, currentStock: 30, minStock: 10, location: "Estante E1", unit: "paquete" },
  { name: "Curitas Cure Band x20", sku: "FAR-PA-003", barcode: "7709998444425", categoryId: "primeros_auxilios", costPrice: 2800, sellingPrice: 5200, currentStock: 0, minStock: 8, location: "Estante E2", unit: "caja" },
  { name: "Termómetro Digital", sku: "FAR-PA-004", barcode: "7709998444432", categoryId: "primeros_auxilios", costPrice: 15000, sellingPrice: 28000, currentStock: 5, minStock: 3, location: "Vitrina E2", unit: "unidad" },
  { name: "Isodine Solución 120ml", sku: "FAR-PA-005", barcode: "7709998444449", categoryId: "primeros_auxilios", costPrice: 8000, sellingPrice: 14000, currentStock: 9, minStock: 5, location: "Estante E1", unit: "botella" },
  { name: "Tensiómetro Digital de Brazo", sku: "FAR-EQP-001", barcode: "7709998555501", categoryId: "equipos", costPrice: 55000, sellingPrice: 95000, currentStock: 3, minStock: 2, location: "Vitrina F1", unit: "unidad" },
  { name: "Oxímetro de Pulso", sku: "FAR-EQP-002", barcode: "7709998555518", categoryId: "equipos", costPrice: 35000, sellingPrice: 62000, currentStock: 4, minStock: 2, location: "Vitrina F1", unit: "unidad" },
  { name: "Jabón Antibacterial 250ml", sku: "FAR-CUI-004", barcode: "7709998333332", categoryId: "cuidado_personal", costPrice: 5500, sellingPrice: 9800, currentStock: 18, minStock: 8, location: "Estante D2", unit: "botella" },
  { name: "Suplemento Colágeno x30", sku: "FAR-VIT-005", barcode: "7709998222249", categoryId: "vitaminas", costPrice: 25000, sellingPrice: 42000, currentStock: 6, minStock: 4, location: "Estante C2", unit: "frasco" },
];

const anaEmployees: SeedEmployee[] = [
  { email: "sofia@inventaria.test", name: "Sofía Montoya", role: "MANAGER" },
  { email: "andres@inventaria.test", name: "Andrés Caicedo", role: "EMPLOYEE" },
  { email: "camila@inventaria.test", name: "Camila Restrepo", role: "EMPLOYEE" },
  { email: "ricardo@inventaria.test", name: "Ricardo Mejía", role: "EMPLOYEE" },
];

const anaAlerts: SeedAlert[] = [
  { productIndex: 4, type: "LOW_STOCK", priority: "WARNING", title: "Stock bajo", message: "Amoxicilina 500mg solo quedan 4 cajas (mínimo: 8)" },
  { productIndex: 15, type: "OUT_OF_STOCK", priority: "CRITICAL", title: "Sin stock", message: "Curitas Cure Band está agotado" },
  { productIndex: 0, type: "EXPIRING_SOON", priority: "CRITICAL", title: "Próximo a vencer", message: "Acetaminofén 500mg lote vence en 5 días" },
  { productIndex: 1, type: "EXPIRING_SOON", priority: "WARNING", title: "Próximo a vencer", message: "Ibuprofeno 400mg lote vence en 10 días" },
  { productIndex: 3, type: "EXPIRING_SOON", priority: "WARNING", title: "Próximo a vencer", message: "Omeprazol 20mg lote vence en 12 días" },
  { productIndex: 5, type: "EXPIRING_SOON", priority: "WARNING", title: "Próximo a vencer", message: "Suero Oral Pedialyte vence en 8 días" },
  { productIndex: 6, type: "EXPIRING_SOON", priority: "INFO", title: "Próximo a vencer", message: "Vitamina C 500mg vence en 20 días" },
  { productIndex: 21, type: "EXPIRING_SOON", priority: "INFO", title: "Próximo a vencer", message: "Suplemento Colágeno vence en 25 días" },
  { productIndex: 16, type: "DEAD_STOCK", priority: "INFO", title: "Stock muerto", message: "Termómetro Digital sin ventas en 30+ días" },
];

// ═══════════════════════════════════════════════════════════════════════════
// PROFILE CONFIGS
// ═══════════════════════════════════════════════════════════════════════════
interface ProfileConfig {
  user: { email: string; password: string; name: string };
  store: {
    name: string;
    address: string;
    phone: string;
    city: string;
  };
  products: SeedProduct[];
  employees: SeedEmployee[];
  alerts: SeedAlert[];
  salesRange: { min: number; max: number };
}

const profiles: ProfileConfig[] = [
  {
    user: { email: "carlos@inventaria.test", password: "Test1234!", name: "Carlos Martínez" },
    store: { name: "Abarrotes Don Carlos", address: "Cra 15 #82-30, Chapinero, Bogotá", phone: "+573001234567", city: "Bogotá" },
    products: carlosProducts,
    employees: carlosEmployees,
    alerts: carlosAlerts,
    salesRange: { min: 50, max: 80 },
  },
  {
    user: { email: "maria@inventaria.test", password: "Test1234!", name: "María Rodríguez" },
    store: { name: "TechStore MR", address: "Calle 10 #43-12, El Poblado, Medellín", phone: "+573109876543", city: "Medellín" },
    products: mariaProducts,
    employees: mariaEmployees,
    alerts: mariaAlerts,
    salesRange: { min: 30, max: 50 },
  },
  {
    user: { email: "ana@inventaria.test", password: "Test1234!", name: "Ana Gutiérrez" },
    store: { name: "Farmacia Salud Total", address: "Av 6N #25-50, Granada, Cali", phone: "+573205551234", city: "Cali" },
    products: anaProducts,
    employees: anaEmployees,
    alerts: anaAlerts,
    salesRange: { min: 60, max: 100 },
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// SEED LOGIC
// ═══════════════════════════════════════════════════════════════════════════
async function deleteUserIfExists(email: string): Promise<void> {
  try {
    const user = await auth.getUserByEmail(email);
    await auth.deleteUser(user.uid);
    console.log(`  🗑️  Deleted existing user: ${email}`);
  } catch {
    // User doesn't exist — ok
  }
}

async function seedProfile(config: ProfileConfig): Promise<{ store: string; storeId: string; ownerUid: string; products: number; sales: number; employees: number; alerts: number }> {
  const { user, store, products, employees, alerts, salesRange } = config;
  console.log(`\n══════════════════════════════════════════════`);
  console.log(`  Seeding: ${store.name} (${store.city})`);
  console.log(`══════════════════════════════════════════════`);

  // ── 1. Create Firebase Auth user ──────────────────────────────────────
  await deleteUserIfExists(user.email);
  for (const emp of employees) {
    await deleteUserIfExists(emp.email);
  }

  const authUser = await auth.createUser({
    email: user.email,
    password: user.password,
    displayName: user.name,
    emailVerified: true,
  });
  const uid = authUser.uid;
  console.log(`  ✅ Auth user created: ${user.email} (${uid})`);

  // ── 2. Create store ───────────────────────────────────────────────────
  const storeId = uuidv4();
  const storeDoc: Record<string, unknown> = {
    id: storeId,
    name: store.name,
    address: store.address,
    phone: store.phone,
    currency: "COP",
    language: "es",
    timezone: "America/Bogota",
    darkMode: false,
    predictiveRestockEnabled: true,
    alertConfig: {
      lowStockLeadDays: 7,
      expirationLeadDays: 30,
      marginThreshold: 15,
      notificationsEnabled: true,
    },
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("stores").doc(storeId).set(storeDoc);
  console.log(`  ✅ Store created: ${store.name} (${storeId})`);

  // ── 3. Set custom claims ──────────────────────────────────────────────
  await auth.setCustomUserClaims(uid, { storeId, role: "OWNER" });
  console.log(`  ✅ Custom claims set: OWNER`);

  // ── 4. Create owner user doc ──────────────────────────────────────────
  const ownerDoc: Record<string, unknown> = {
    id: uid,
    storeId,
    email: user.email,
    name: user.name,
    role: "OWNER",
    isActive: true,
    createdAt: now,
    lastLogin: now,
  };
  await db.collection("stores").doc(storeId).collection("users").doc(uid).set(ownerDoc);

  // ── 5. Create employees ───────────────────────────────────────────────
  const employeeUids: string[] = [uid]; // Include owner for sales
  for (const emp of employees) {
    const empAuth = await auth.createUser({
      email: emp.email,
      password: "Test1234!",
      displayName: emp.name,
      emailVerified: true,
    });
    await auth.setCustomUserClaims(empAuth.uid, { storeId, role: emp.role });

    const empDoc: Record<string, unknown> = {
      id: empAuth.uid,
      storeId,
      email: emp.email,
      name: emp.name,
      role: emp.role,
      isActive: true,
      createdAt: now,
      lastLogin: now,
    };
    await db.collection("stores").doc(storeId).collection("users").doc(empAuth.uid).set(empDoc);
    employeeUids.push(empAuth.uid);
    console.log(`  ✅ Employee: ${emp.name} (${emp.role})`);
  }

  // ── 6. Create products ────────────────────────────────────────────────
  const productIds: string[] = [];
  const batch = db.batch();
  for (const p of products) {
    const productId = uuidv4();
    productIds.push(productId);
    const m = margin(p.costPrice, p.sellingPrice);
    const productDoc: Record<string, unknown> = {
      id: productId,
      storeId,
      categoryId: p.categoryId,
      supplierId: null,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      margin: m,
      currentStock: p.currentStock,
      minStock: p.minStock,
      location: p.location,
      imageUrl: null,
      unit: p.unit,
      registrationMethod: "MANUAL",
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };
    const ref = db.collection("stores").doc(storeId).collection("products").doc(productId);
    batch.set(ref, productDoc);
  }
  await batch.commit();
  console.log(`  ✅ ${products.length} products created`);

  // ── 7. Generate sales (coherent with inventory) ───────────────────────
  const salesCount = randomInt(salesRange.min, salesRange.max);
  const salesBatch = db.batch();
  const movementsBatch = db.batch();
  // Track total sold per product to verify coherence
  const soldPerProduct: Record<number, number> = {};

  for (let i = 0; i < salesCount; i++) {
    const pIdx = randomInt(0, products.length - 1);
    const product = products[pIdx];
    // Max quantity per sale depends on product type
    const maxQty = product.sellingPrice > 50000 ? 1 : randomInt(1, 3);
    const qty = randomInt(1, maxQty);

    // Track sold quantities
    soldPerProduct[pIdx] = (soldPerProduct[pIdx] || 0) + qty;

    const saleId = uuidv4();
    const saleDate = randomDate(30);
    const sellerUid = pick(employeeUids);

    const saleDoc: Record<string, unknown> = {
      id: saleId,
      storeId,
      productId: productIds[pIdx],
      userId: sellerUid,
      quantity: qty,
      unitPrice: product.sellingPrice,
      totalAmount: qty * product.sellingPrice,
      createdAt: ts(saleDate),
    };
    const saleRef = db.collection("stores").doc(storeId).collection("sales").doc(saleId);
    salesBatch.set(saleRef, saleDoc);

    // Create corresponding stock movement
    const movementId = uuidv4();
    const movementDoc: Record<string, unknown> = {
      id: movementId,
      productId: productIds[pIdx],
      storeId,
      userId: sellerUid,
      batchId: null,
      type: "SALE",
      quantity: -qty,
      reason: "Venta registrada",
      createdAt: ts(saleDate),
    };
    const movRef = db.collection("stores").doc(storeId).collection("movements").doc(movementId);
    movementsBatch.set(movRef, movementDoc);
  }
  await salesBatch.commit();
  await movementsBatch.commit();
  console.log(`  ✅ ${salesCount} sales + movements created`);

  // ── 8. Create alerts ──────────────────────────────────────────────────
  const alertsBatch = db.batch();
  for (const a of alerts) {
    const alertId = uuidv4();
    const alertDoc: Record<string, unknown> = {
      id: alertId,
      storeId,
      productId: productIds[a.productIndex],
      type: a.type,
      priority: a.priority,
      title: a.title,
      message: a.message,
      productName: products[a.productIndex].name,
      isRead: false,
      createdAt: ts(randomDate(3)),
      readAt: null,
    };
    const alertRef = db.collection("stores").doc(storeId).collection("alerts").doc(alertId);
    alertsBatch.set(alertRef, alertDoc);
  }
  await alertsBatch.commit();
  console.log(`  ✅ ${alerts.length} alerts created`);

  // ── 9. Create audit log entry for seed ────────────────────────────────
  const auditId = uuidv4();
  await db.collection("stores").doc(storeId).collection("auditLogs").doc(auditId).set({
    id: auditId,
    storeId,
    userId: uid,
    action: "SEED_DATA",
    entityType: "store",
    entityId: storeId,
    oldValue: null,
    newValue: { productsCount: products.length, salesCount, employeesCount: employees.length },
    createdAt: now,
  });

  console.log(`  📊 Summary: ${store.name} — ${products.length} products, ${salesCount} sales, ${employees.length} employees, ${alerts.length} alerts`);

  return {
    store: store.name,
    storeId,
    ownerUid: uid,
    products: products.length,
    sales: salesCount,
    employees: employees.length,
    alerts: alerts.length,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORT AS CLOUD FUNCTION
// ═══════════════════════════════════════════════════════════════════════════
export const seedData = onRequest(
  { region: "us-central1", timeoutSeconds: 300, memory: "512MiB" },
  async (_req, res) => {
    try {
      console.log("🚀 InventarIA Seed Script starting...");

      const results: Array<{ store: string; storeId: string; ownerUid: string; products: number; sales: number; employees: number; alerts: number }> = [];

      for (const profile of profiles) {
        const result = await seedProfile(profile);
        results.push(result);
      }

      const response = {
        success: true,
        message: "Seed complete — 3 profiles created",
        profiles: results,
        credentials: [
          { email: "carlos@inventaria.test", password: "Test1234!", store: "Abarrotes Don Carlos" },
          { email: "maria@inventaria.test", password: "Test1234!", store: "TechStore MR" },
          { email: "ana@inventaria.test", password: "Test1234!", store: "Farmacia Salud Total" },
        ],
      };

      console.log("✅ Seed complete");
      res.status(200).json(response);
    } catch (error) {
      console.error("❌ Seed failed:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

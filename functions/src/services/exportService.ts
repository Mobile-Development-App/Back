import { Timestamp } from "firebase-admin/firestore";
import { db, collections, storage } from "../config/firebase";
import { ExportFormat } from "../models/enums";

export interface ExportOptions {
  storeId: string;
  format: ExportFormat;
  type: "products" | "sales" | "movements" | "inventory";
  dateFrom?: Date;
  dateTo?: Date;
}

export async function generateCSV(options: ExportOptions): Promise<string> {
  const data = await fetchExportData(options);

  if (data.length === 0) return "";

  const headers = Object.keys(data[0]);
  const rows = data.map((row) =>
    headers.map((h) => {
      const val = row[h];
      if (val === null || val === undefined) return "";
      if (typeof val === "string" && val.includes(",")) return `"${val}"`;
      return String(val);
    }).join(","),
  );

  return [headers.join(","), ...rows].join("\n");
}

export async function generatePDF(options: ExportOptions): Promise<string> {
  // PDF generation - returns CSV content as a simple text-based report
  // In production, use a library like pdfkit or puppeteer
  const data = await fetchExportData(options);
  const title = `Reporte de ${options.type} - ${new Date().toISOString().split("T")[0]}`;
  let content = `${title}\n${"=".repeat(title.length)}\n\n`;

  if (data.length === 0) {
    content += "No se encontraron datos para este período.\n";
    return content;
  }

  const headers = Object.keys(data[0]);
  content += headers.join(" | ") + "\n";
  content += headers.map(() => "---").join(" | ") + "\n";

  data.forEach((row) => {
    content += headers.map((h) => String(row[h] ?? "")).join(" | ") + "\n";
  });

  return content;
}

export async function uploadToStorage(
  storeId: string,
  content: string,
  filename: string,
  contentType: string,
): Promise<string> {
  const bucket = storage.bucket();
  const filePath = `exports/${storeId}/${filename}`;
  const file = bucket.file(filePath);

  await file.save(content, { contentType });

  const [url] = await file.getSignedUrl({
    action: "read",
    expires: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  });

  return url;
}

async function fetchExportData(
  options: ExportOptions,
): Promise<Record<string, unknown>[]> {
  const { storeId, type, dateFrom, dateTo } = options;

  let collectionPath: string;
  switch (type) {
    case "products":
      collectionPath = collections.products(storeId);
      break;
    case "sales":
      collectionPath = collections.saleRecords(storeId);
      break;
    case "movements":
      collectionPath = collections.stockMovements(storeId);
      break;
    case "inventory":
      collectionPath = collections.products(storeId);
      break;
    default:
      return [];
  }

  let query = db.collection(collectionPath).orderBy("createdAt", "desc");

  if (dateFrom) {
    query = query.where("createdAt", ">=", Timestamp.fromDate(dateFrom));
  }
  if (dateTo) {
    query = query.where("createdAt", "<=", Timestamp.fromDate(dateTo));
  }

  const snapshot = await query.limit(5000).get();

  return snapshot.docs.map((doc) => {
    const data = doc.data();
    // Convert Timestamps to ISO strings for export
    const cleaned: Record<string, unknown> = { id: doc.id };
    for (const [key, value] of Object.entries(data)) {
      if (value instanceof Timestamp) {
        cleaned[key] = value.toDate().toISOString();
      } else {
        cleaned[key] = value;
      }
    }
    return cleaned;
  });
}

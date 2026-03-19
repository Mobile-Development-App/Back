import { Router } from "express";
import { Role, ExportFormat } from "../models/enums";
import { authMiddleware } from "../middleware/auth";
import { roleGuard } from "../middleware/roleGuard";
import { exportSchema } from "../utils/validators";
import { handleError } from "../utils/errors";
import { generateCSV, generatePDF, uploadToStorage } from "../services/exportService";

export const exportsRouter = Router();
exportsRouter.use(authMiddleware as any);
exportsRouter.use(roleGuard(Role.MANAGER) as any);

// POST /exports
exportsRouter.post("/", async (req, res) => {
  try {
    const storeId = req.storeId!;
    const data = exportSchema.parse(req.body);

    const options = {
      storeId,
      format: data.format,
      type: data.type,
      dateFrom: data.dateFrom ? new Date(data.dateFrom) : undefined,
      dateTo: data.dateTo ? new Date(data.dateTo) : undefined,
    };

    let content: string;
    let filename: string;
    let contentType: string;

    if (data.format === ExportFormat.EXCEL_CSV) {
      content = await generateCSV(options);
      filename = `${data.type}_${new Date().toISOString().split("T")[0]}.csv`;
      contentType = "text/csv";
    } else {
      content = await generatePDF(options);
      filename = `${data.type}_${new Date().toISOString().split("T")[0]}.txt`;
      contentType = "text/plain";
    }

    const url = await uploadToStorage(storeId, content, filename, contentType);

    res.json({ url, filename, format: data.format });
  } catch (error) {
    const { status, body } = handleError(error);
    res.status(status).json(body);
  }
});

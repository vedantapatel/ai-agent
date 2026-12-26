import ExcelJS from "exceljs";
import type { RawImportedRow } from "./csv";

export async function parseXlsxContacts(buffer: ArrayBuffer): Promise<{
  headers: string[];
  rows: RawImportedRow[];
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return { headers: [], rows: [] };

  const headers: string[] = [];
  const rows: RawImportedRow[] = [];

  sheet.eachRow((row, rowNumber) => {
    const values = row.values as Array<string | number | null | undefined>;
    if (rowNumber === 1) {
      for (let i = 1; i < values.length; i++) {
        headers.push(String(values[i] ?? "").trim().toLowerCase());
      }
      return;
    }

    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = String(values[idx + 1] ?? "").trim();
    });

    const phone =
      record.phone ||
      record["phone number"] ||
      record.mobile ||
      record.whatsapp ||
      record.number ||
      "";
    const name =
      record.name || record["full name"] || record["customer name"] || record.customer || "";
    const email = record.email || record["email address"] || "";

    if (phone || name || email) {
      rows.push({ name, phone, email, sourceRow: rowNumber });
    }
  });

  return { headers, rows };
}

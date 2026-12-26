import Papa from "papaparse";

export interface RawImportedRow {
  name?: string;
  phone?: string;
  email?: string;
  sourceRow: number;
}

export function parseCsvContacts(csvText: string): {
  headers: string[];
  rows: RawImportedRow[];
} {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  const headers = parsed.meta.fields || [];
  const rows: RawImportedRow[] = parsed.data.map((r, idx) => ({
    name: r.name || r["full name"] || r["customer name"] || r.customer || "",
    phone: r.phone || r["phone number"] || r.mobile || r.whatsapp || r.number || "",
    email: r.email || r["email address"] || "",
    sourceRow: idx + 2,
  }));

  return { headers, rows };
}

import { parsePhoneNumberFromString, CountryCode } from "libphonenumber-js";

export function normalizePhoneE164(
  raw: string,
  defaultCountry: CountryCode = "IN"
): { valid: boolean; e164: string | null; digits: string | null } {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return { valid: false, e164: null, digits: null };

  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    return { valid: false, e164: null, digits: null };
  }

  const e164 = parsed.number;
  return {
    valid: true,
    e164,
    digits: e164.replace(/[^\d]/g, ""),
  };
}

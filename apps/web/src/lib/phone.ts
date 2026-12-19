import { normalizePhone } from "@gym/whatsapp";

/** Checks a phone number the way WhatsApp will need it. Returns what staff typed (tidied) or an error. */
export function checkPhone(input: string): { phone: string } | { error: string } {
  const phone = input.replace(/\s+/g, " ").trim();
  if (!phone) return { error: "Enter a phone number, so the member gets WhatsApp messages" };
  try {
    normalizePhone(phone);
    return { phone };
  } catch {
    return { error: `"${phone}" does not look like a phone number. Example: 71 123 456` };
  }
}

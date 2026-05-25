export function normalizeContactNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");

  if (digits.length === 10) {
    return `1${digits}`;
  }

  if (digits.length === 11 && digits.startsWith("1")) {
    return digits;
  }

  return "";
}

export function buildWhatsAppUrl(phone: string): string | null {
  const normalized = normalizeContactNumber(phone);
  return normalized ? `https://wa.me/${normalized}` : null;
}

export function buildTelUrl(phone: string): string | null {
  const normalized = normalizeContactNumber(phone);
  return normalized ? `tel:+${normalized}` : null;
}

export const UPI_PLACEHOLDER = "yourname@upi";

const LEGACY_UPI_PLACEHOLDERS = new Set(["rajesh@upi", UPI_PLACEHOLDER]);

export function isPlaceholderUpiId(value?: string | null): boolean {
  const normalized = (value || "").trim().toLowerCase();
  return !normalized || LEGACY_UPI_PLACEHOLDERS.has(normalized);
}

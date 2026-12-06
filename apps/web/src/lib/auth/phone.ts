import { ApiError } from "@/lib/api-error";

export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const national = digits.startsWith("91") && digits.length === 12 ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(national)) {
    throw new ApiError(400, "INVALID_PHONE", "Enter a valid 10-digit Indian mobile number");
  }
  return `+91${national}`;
}

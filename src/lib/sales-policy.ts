import type { UserRole } from "@prisma/client";
import type { StoreSettings } from "@/lib/settings";

type DiscountSettings = Pick<StoreSettings, "allowDiscounts" | "maxCashierDiscountPercent">;

export function assertDiscountAllowed(
  role: UserRole,
  discountPercent: number,
  settings: DiscountSettings,
) {
  if (discountPercent === 0) return;
  if (!settings.allowDiscounts) throw new Error("Discounts are disabled.");
  if (role === "CASHIER" && discountPercent > settings.maxCashierDiscountPercent) {
    throw new Error(
      `Cashier discounts cannot exceed ${settings.maxCashierDiscountPercent}%.`,
    );
  }
}

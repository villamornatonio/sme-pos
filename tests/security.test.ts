import { beforeEach, describe, expect, it, vi } from "vitest";
import { csvNumber, csvText } from "@/lib/csv";
import { assertDiscountAllowed } from "@/lib/sales-policy";
import { DEFAULT_SETTINGS } from "@/lib/settings";

const dashboardMocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  aggregate: vi.fn(),
}));

vi.mock("@/lib/authorization", () => ({
  requireAdmin: dashboardMocks.requireAdmin,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { sale: { aggregate: dashboardMocks.aggregate } },
}));

import DashboardPage from "@/app/(app)/dashboard/page";

describe("discount authorization", () => {
  it("rejects cashier discounts above the configured ceiling", () => {
    expect(() => assertDiscountAllowed("CASHIER", 10, {
      ...DEFAULT_SETTINGS,
      allowDiscounts: true,
      maxCashierDiscountPercent: 10,
    })).not.toThrow();
    expect(() => assertDiscountAllowed("CASHIER", 10.5, {
      ...DEFAULT_SETTINGS,
      allowDiscounts: true,
      maxCashierDiscountPercent: 10,
    })).toThrow("Cashier discounts cannot exceed 10%");
  });

  it("rejects a cashier 100% discount and leaves administrator overrides possible", () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      allowDiscounts: true,
      maxCashierDiscountPercent: 10,
    };
    expect(() => assertDiscountAllowed("CASHIER", 100, settings)).toThrow();
    expect(() => assertDiscountAllowed("ADMIN", 100, settings)).not.toThrow();
  });

  it("still rejects discounts globally when they are disabled", () => {
    expect(() => assertDiscountAllowed("ADMIN", 1, DEFAULT_SETTINGS)).toThrow(
      "Discounts are disabled.",
    );
  });
});

describe("CSV export encoding", () => {
  it.each([
    ["=1+1", "\"'=1+1\""],
    ["+SUM(A1:A2)", "\"'+SUM(A1:A2)\""],
    ["-cmd", "\"'-cmd\""],
    ["@SUM(A1)", "\"'@SUM(A1)\""],
    [" \t=HYPERLINK(\"https://example.test\")", "\"' \t=HYPERLINK(\"\"https://example.test\"\")\""],
    ["\r\n=1", "\"'\r\n=1\""],
  ])("neutralizes spreadsheet formulas in %j", (input, expected) => {
    expect(csvText(input)).toBe(expected);
  });

  it("preserves trusted numeric fields without formula escaping", () => {
    expect(csvNumber("-12.50")).toBe("\"-12.50\"");
  });
});

describe("dashboard authorization", () => {
  beforeEach(() => {
    dashboardMocks.requireAdmin.mockReset();
    dashboardMocks.aggregate.mockReset();
  });

  it("rejects unauthorized access before querying dashboard data", async () => {
    dashboardMocks.requireAdmin.mockRejectedValue(new Error("Administrator access required."));

    await expect(DashboardPage()).rejects.toThrow("Administrator access required.");
    expect(dashboardMocks.aggregate).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from "vitest";
import { filterProducts, indexProducts } from "@/lib/pos-products";
import { buildDailySales } from "@/lib/reporting";
import { money } from "@/lib/utils";

describe("POS product filtering", () => {
  const products = [
    { id: "1", categoryId: "grocery", name: "Full Cream Milk", sku: "MILK-2L" },
    { id: "2", categoryId: "snacks", name: "Sea Salt Crisps", sku: "CRISP-SALT" },
  ];

  it("searches pre-indexed values case-insensitively", () => {
    const indexed = indexProducts(products);
    expect(filterProducts(indexed, "  milk-2l ", "all")).toEqual([products[0]]);
  });

  it("combines text and category filters without losing identity", () => {
    const indexed = indexProducts(products);
    expect(filterProducts(indexed, "crisp", "grocery")).toEqual([]);
    expect(filterProducts(indexed, "crisp", "snacks")).toEqual([products[1]]);
  });
});

describe("daily reporting aggregation", () => {
  it("buckets sales in one pass and ignores dates outside the chart", () => {
    const to = new Date(2026, 11, 24, 12);
    const days = buildDailySales([
      { completedAt: new Date(2026, 11, 23, 9), total: 10, gst: 1.3 },
      { completedAt: new Date(2026, 11, 23, 18), total: 20, gst: 2.6 },
      { completedAt: new Date(2025, 11, 1), total: 999, gst: 99 },
    ], to, 2);

    expect(days[0]).toMatchObject({ label: "23 Dec", revenue: 30, profit: 0 });
    expect(days[0].gst).toBeCloseTo(3.9);
    expect(days[1]).toEqual(
      { label: "24 Dec", revenue: 0, gst: 0, profit: 0 },
    );
  });
});

describe("money formatting", () => {
  it("continues to format currency correctly with cached formatters", () => {
    expect(money(12.5)).toBe("$12.50");
    expect(money("12.50")).toBe("$12.50");
    expect(money(12.5, "USD")).toMatch(/US\$12\.50/);
  });
});

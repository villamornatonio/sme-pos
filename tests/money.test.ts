import { describe, expect, it } from "vitest";
import { calculateLine, decimal } from "@/lib/money";

describe("GST calculations", () => {
  it("extracts GST from inclusive prices", () => {
    const line = calculateLine(2, decimal(11.5), true, true, decimal(0.15), true);
    expect(line.lineSubtotal.toString()).toBe("20");
    expect(line.lineGst.toString()).toBe("3");
    expect(line.lineTotal.toString()).toBe("23");
  });

  it("adds GST to exclusive prices", () => {
    const line = calculateLine(2, decimal(10), true, true, decimal(0.15), false);
    expect(line.lineSubtotal.toString()).toBe("20");
    expect(line.lineGst.toString()).toBe("3");
    expect(line.lineTotal.toString()).toBe("23");
  });

  it("does not charge GST when GST is disabled", () => {
    const line = calculateLine(3, decimal(4.25), true, false, decimal(0.15), true);
    expect(line.lineSubtotal.toString()).toBe("12.75");
    expect(line.lineGst.toString()).toBe("0");
    expect(line.lineTotal.toString()).toBe("12.75");
  });

  it("does not tax a non-taxable product", () => {
    const line = calculateLine(1, decimal(10), false, true, decimal(0.15), false);
    expect(line.lineGst.toString()).toBe("0");
    expect(line.lineTotal.toString()).toBe("10");
  });
});

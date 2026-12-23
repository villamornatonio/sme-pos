import { Prisma } from "@prisma/client";

export const ZERO = new Prisma.Decimal(0);

export function decimal(value: Prisma.Decimal.Value) {
  return new Prisma.Decimal(value);
}

export function roundMoney(value: Prisma.Decimal.Value) {
  return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function calculateLine(
  quantity: number,
  unitPrice: Prisma.Decimal.Value,
  taxable: boolean,
  gstEnabled: boolean,
  gstRate: Prisma.Decimal.Value,
  pricesIncludeGst: boolean,
) {
  const rawTotal = decimal(unitPrice).mul(quantity);
  const rate = taxable && gstEnabled ? decimal(gstRate) : ZERO;
  const total = pricesIncludeGst ? rawTotal : roundMoney(rawTotal.mul(decimal(1).add(rate)));
  const gst = pricesIncludeGst
    ? roundMoney(total.mul(rate).div(decimal(1).add(rate)))
    : roundMoney(rawTotal.mul(rate));
  const subtotal = roundMoney(total.sub(gst));

  return {
    lineSubtotal: subtotal,
    lineGst: gst,
    lineTotal: roundMoney(total),
  };
}

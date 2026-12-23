import { MovementType, Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { calculateLine, decimal, roundMoney } from "@/lib/money";
import { assertDiscountAllowed } from "@/lib/sales-policy";
import { getSettings } from "@/lib/settings";
import type { reversalSchema, saleSchema } from "@/lib/validation";
import type { z } from "zod";

type SaleInput = z.infer<typeof saleSchema>;
type ReversalInput = z.infer<typeof reversalSchema>;

export async function createSale(userId: string, input: SaleInput) {
  const [settings, actor] = await Promise.all([
    getSettings(),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true, active: true } }),
  ]);
  if (!actor?.active) throw new Error("Authentication required.");
  if (settings.requireNotes && !input.notes) throw new Error("A transaction note is required.");
  assertDiscountAllowed(actor.role, input.discountPercent, settings);

  return prisma.$transaction(
    async (tx) => {
      const duplicate = await tx.sale.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (duplicate) return duplicate;

      const ids = [...new Set(input.items.map((item) => item.productId))];
      const products = await tx.product.findMany({
        where: { id: { in: ids }, active: true },
      });
      if (products.length !== ids.length) throw new Error("One or more selected products are unavailable.");

      const items = input.items.map((item) => {
        const product = products.find((candidate) => candidate.id === item.productId);
        if (!product) throw new Error("A selected product was not found.");
        const totals = calculateLine(
          item.quantity,
          product.sellingPrice,
          product.taxable,
          settings.gstEnabled,
          decimal(settings.gstRate),
          settings.pricesIncludeGst,
        );
        const factor = decimal(1).sub(decimal(input.discountPercent).div(100));
        return {
          input: item,
          product,
          lineSubtotal: roundMoney(totals.lineSubtotal.mul(factor)),
          lineGst: roundMoney(totals.lineGst.mul(factor)),
          lineTotal: roundMoney(totals.lineTotal.mul(factor)),
        };
      });

      const subtotal = items.reduce((sum, item) => sum.add(item.lineSubtotal), decimal(0));
      const gst = items.reduce((sum, item) => sum.add(item.lineGst), decimal(0));
      const total = roundMoney(subtotal.add(gst));
      const undiscounted = input.items.reduce((sum, item) => {
        const product = products.find((candidate) => candidate.id === item.productId)!;
        return sum.add(product.sellingPrice.mul(item.quantity));
      }, decimal(0));
      const factor = decimal(1).sub(decimal(input.discountPercent).div(100));
      const discountAmount = roundMoney(undiscounted.sub(undiscounted.mul(factor)));
      const amountReceived = decimal(input.amountReceived ?? total.toNumber());
      if (input.paymentMethod === "CASH" && amountReceived.lessThan(total)) {
        throw new Error("Amount received is less than the sale total.");
      }
      const changeDue =
        input.paymentMethod === "CASH" ? roundMoney(amountReceived.sub(total)) : decimal(0);

      for (const item of items) {
        const update = await tx.product.updateMany({
          where: settings.allowNegativeStock
            ? { id: item.product.id }
            : { id: item.product.id, stock: { gte: item.input.quantity } },
          data: { stock: { decrement: item.input.quantity } },
        });
        if (update.count !== 1) {
          throw new Error(`Insufficient stock for ${item.product.name}.`);
        }
      }

      const sale = await tx.sale.create({
        data: {
          transactionNo: `${settings.transactionPrefix}-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          userId,
          subtotal,
          gst,
          total,
          discountAmount,
          discountPercent: input.discountPercent,
          gstEnabled: settings.gstEnabled,
          gstRate: settings.gstRate,
          pricesIncludeGst: settings.pricesIncludeGst,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
          items: {
            create: items.map(({ input: item, product, ...totals }) => ({
              productId: product.id,
              productName: product.name,
              sku: product.sku,
              quantity: item.quantity,
              unitPrice: product.sellingPrice,
              unitCost: product.costPrice,
              taxable: product.taxable,
              ...totals,
            })),
          },
          payment: {
            create: {
              method: input.paymentMethod,
              amount: total,
              amountReceived: input.paymentMethod === "CASH" ? amountReceived : total,
              changeDue,
              bankReference: input.bankReference,
              confirmationNote: input.confirmationNote,
            },
          },
        },
      });

      for (const item of items) {
        const current = await tx.product.findUniqueOrThrow({
          where: { id: item.product.id },
          select: { stock: true },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.product.id,
            type: MovementType.SALE,
            quantity: -item.input.quantity,
            previousStock: current.stock + item.input.quantity,
            newStock: current.stock,
            referenceId: sale.id,
            userId,
          },
        });
      }
      return sale;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function reverseSale(userId: string, input: ReversalInput) {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: input.saleId },
      include: { items: true, payment: true },
    });
    if (!sale) throw new Error("Sale not found.");

    const claimed = await tx.sale.updateMany({
      where: { id: sale.id, status: "COMPLETED" },
      data: {
        status: input.kind,
        voidReason: input.reason,
      },
    });
    if (claimed.count !== 1) throw new Error("This sale has already been reversed.");

    await tx.saleReversal.create({
      data: {
        saleId: sale.id,
        amount: sale.total,
        reason: input.reason,
        returnStock: input.returnStock,
        userId,
      },
    });
    if (input.returnStock) {
      for (const item of sale.items) {
        const current = await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: input.kind === "REFUNDED" ? "REFUND" : "VOID",
            quantity: item.quantity,
            previousStock: current.stock - item.quantity,
            newStock: current.stock,
            referenceId: sale.id,
            reason: input.reason,
            userId,
          },
        });
      }
    }
    return tx.sale.findUniqueOrThrow({ where: { id: sale.id } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

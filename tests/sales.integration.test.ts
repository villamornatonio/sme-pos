import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { createSale, reverseSale } from "@/lib/sales-service";
import { DEFAULT_SETTINGS } from "@/lib/settings";

const prisma = new PrismaClient();
const prefix = `TEST-${randomUUID().slice(0, 8)}`;
let userId: string;
let categoryId: string;
let productId: string;

beforeAll(async () => {
  await prisma.setting.upsert({ where: { id: "app" }, update: {}, create: { id: "app", data: DEFAULT_SETTINGS } });
  const user = await prisma.user.create({
    data: { name: "Integration Cashier", email: `${prefix}@example.test`, passwordHash: await hash("integration-only-password", 4), role: "CASHIER" },
  });
  const category = await prisma.category.create({ data: { name: prefix } });
  const product = await prisma.product.create({
    data: { name: `${prefix} product`, sku: `${prefix}-SKU`, categoryId: category.id, costPrice: 2, sellingPrice: 11.5, stock: 1 },
  });
  userId = user.id;
  categoryId = category.id;
  productId = product.id;
});

afterAll(async () => {
  const sales = await prisma.sale.findMany({ where: { userId }, select: { id: true } });
  const saleIds = sales.map((sale) => sale.id);
  await prisma.saleReversal.deleteMany({ where: { saleId: { in: saleIds } } });
  await prisma.payment.deleteMany({ where: { saleId: { in: saleIds } } });
  await prisma.saleItem.deleteMany({ where: { saleId: { in: saleIds } } });
  await prisma.stockMovement.deleteMany({ where: { referenceId: { in: saleIds } } });
  await prisma.sale.deleteMany({ where: { id: { in: saleIds } } });
  await prisma.product.deleteMany({ where: { id: productId } });
  await prisma.category.deleteMany({ where: { id: categoryId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

describe("transactional sales", () => {
  it("prevents concurrent overselling and persists a refund reversal", async () => {
    const attempts = await Promise.allSettled([
      createSale(userId, { idempotencyKey: randomUUID(), items: [{ productId, quantity: 1 }], paymentMethod: "CASH", amountReceived: 11.5, discountPercent: 0 }),
      createSale(userId, { idempotencyKey: randomUUID(), items: [{ productId, quantity: 1 }], paymentMethod: "EFTPOS", discountPercent: 0 }),
    ]);
    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((attempt) => attempt.status === "rejected")).toHaveLength(1);
    const sale = await prisma.sale.findFirstOrThrow({ where: { userId } });
    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.stock).toBe(0);
    const reversals = await Promise.allSettled([
      reverseSale(userId, { saleId: sale.id, reason: "Integration test refund", kind: "REFUNDED", returnStock: true }),
      reverseSale(userId, { saleId: sale.id, reason: "Concurrent duplicate refund", kind: "REFUNDED", returnStock: true }),
    ]);
    expect(reversals.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    expect(reversals.filter((attempt) => attempt.status === "rejected")).toHaveLength(1);
    const refunded = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id }, include: { reversals: true } });
    expect(refunded.status).toBe("REFUNDED");
    expect(refunded.reversals).toHaveLength(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(1);
  });

  it("accepts a bank transfer without an optional reference", async () => {
    const sale = await createSale(userId, {
      idempotencyKey: randomUUID(),
      items: [{ productId, quantity: 1 }],
      paymentMethod: "BANK_TRANSFER",
      discountPercent: 0,
    });

    const persisted = await prisma.sale.findUniqueOrThrow({
      where: { id: sale.id },
      include: { payment: true },
    });
    expect(persisted.payment?.bankReference).toBeNull();
  });
});

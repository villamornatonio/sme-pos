import { z } from "zod";

export const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});

export const bootstrapSchema = z.object({
  secret: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  password: z.string().min(12).max(128),
});

export const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(150),
  sku: z.string().trim().min(1).max(80),
  barcode: z.string().trim().max(100).optional(),
  description: z.string().trim().max(1000).optional(),
  categoryId: z.string().min(1),
  costPrice: z.coerce.number().min(0).max(999999999),
  sellingPrice: z.coerce.number().min(0).max(999999999),
  stock: z.coerce.number().int().min(0).default(0),
  minimumStock: z.coerce.number().int().min(0).default(5),
  taxable: z.boolean().default(true),
  active: z.boolean().default(true),
});

export const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  active: z.boolean().default(true),
});

export const stockMovementSchema = z.object({
  productId: z.string().min(1),
  type: z.enum(["RECEIPT", "RETURN", "DAMAGE", "LOSS", "ADJUSTMENT"]),
  quantity: z.coerce.number().int().positive(),
  reason: z.string().trim().min(3).max(500),
  supplier: z.string().trim().max(150).optional(),
  unitCost: z.coerce.number().positive().max(999999999).optional(),
});

export const saleSchema = z.object({
  idempotencyKey: z.uuid(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(10000),
      }),
    )
    .min(1)
    .max(200),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER", "EFTPOS"]),
  amountReceived: z.number().min(0).optional(),
  bankReference: z.string().trim().max(150).optional(),
  confirmationNote: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(500).optional(),
  discountPercent: z.number().min(0).max(100).optional().default(0),
});

export const reversalSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
  returnStock: z.boolean(),
  kind: z.enum(["REFUNDED", "VOIDED"]),
});

export const userSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  role: z.enum(["ADMIN", "CASHIER"]),
  active: z.boolean().default(true),
  password: z.string().min(12).max(128).optional(),
});

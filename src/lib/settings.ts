import { z } from "zod";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const settingsSchema = z.object({
  storeName: z.string().min(1).max(100).default("My Store"),
  logoUrl: z.string().url().or(z.literal("")).default(""),
  address: z.string().max(200).default(""),
  city: z.string().max(100).default(""),
  postalCode: z.string().max(20).default(""),
  country: z.string().max(100).default("New Zealand"),
  phone: z.string().max(50).default(""),
  email: z.email().or(z.literal("")).default(""),
  gstNumber: z.string().max(50).default(""),
  gstEnabled: z.boolean().default(true),
  gstRate: z.coerce.number().min(0).max(1).default(0.15),
  pricesIncludeGst: z.boolean().default(true),
  receiptPaperSize: z.enum(["58mm", "80mm"]).default("80mm"),
  showLogo: z.boolean().default(true),
  showAddress: z.boolean().default(true),
  showPhone: z.boolean().default(true),
  showGstBreakdown: z.boolean().default(true),
  showCashier: z.boolean().default(true),
  receiptFooter: z.string().max(300).default("Thank you for your business!"),
  defaultMinimumStock: z.coerce.number().int().min(0).max(100000).default(5),
  allowNegativeStock: z.boolean().default(false),
  transactionPrefix: z.string().min(1).max(10).default("POS"),
  allowDiscounts: z.boolean().default(false),
  maxCashierDiscountPercent: z.coerce.number().min(0).max(100).default(10),
  allowRefunds: z.boolean().default(true),
  requireNotes: z.boolean().default(false),
  currency: z.string().length(3).default("NZD"),
});

export type StoreSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS = settingsSchema.parse({});

export const getSettings = cache(async (): Promise<StoreSettings> => {
  const record = await prisma.setting.findUnique({ where: { id: "app" } });
  return settingsSchema.parse(record?.data ?? {});
});

export async function ensureSettings() {
  const data = DEFAULT_SETTINGS;
  await prisma.setting.upsert({
    where: { id: "app" },
    update: {},
    create: { id: "app", data },
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { stockMovementSchema } from "@/lib/validation";
import { actionError } from "@/lib/actions/helpers";
import type { ActionResult } from "@/types/actions";
import { parseBulkRestock } from "@/lib/bulk-restock";
import { randomUUID } from "crypto";

export async function adjustInventory(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdmin();
    const parsed = stockMovementSchema.safeParse({
      productId: formData.get("productId"),
      type: formData.get("type"),
      quantity: formData.get("quantity"),
      reason: formData.get("reason"),
      supplier: formData.get("supplier") || undefined,
      unitCost: formData.get("unitCost") || undefined,
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid stock adjustment.");
    const { productId, type, quantity, reason, supplier, unitCost } = parsed.data;
    const increment = type === "RECEIPT" || type === "RETURN" ? quantity : -quantity;

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) throw new Error("Product not found.");
      const newStock = product.stock + increment;
      if (newStock < 0) throw new Error("This adjustment would create negative stock.");
      await tx.product.update({ where: { id: productId }, data: { stock: newStock } });
      await tx.stockMovement.create({
        data: {
          productId,
          type,
          quantity: increment,
          previousStock: product.stock,
          newStock,
          reason,
          supplier,
          unitCost,
          userId: actor.id,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          action: "INVENTORY_ADJUSTED",
          entityType: "Product",
          entityId: productId,
          metadata: { type, quantity: increment, reason },
        },
      });
    });
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    revalidatePath("/products");
    return { success: true, data: undefined, message: "Inventory updated." };
  } catch (error) {
    return actionError(error);
  }
}

export async function bulkRestockInventory(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
      const actor = await requireAdmin();
      const file = formData.get("file");
      if (!(file instanceof File)) throw new Error("Choose an Excel .xlsx file.");
      if (!file.name.toLowerCase().endsWith(".xlsx")) throw new Error("Only Excel .xlsx files are supported.");
      if (file.size > 5 * 1024 * 1024) throw new Error("The Excel file must be smaller than 5 MB.");

      const rows = await parseBulkRestock(Buffer.from(await file.arrayBuffer()));
      const skus = [...new Set(rows.map((row) => row.sku))];
      const products = await prisma.product.findMany({ where: { sku: { in: skus } }, select: { id: true, sku: true, active: true } });
      const productBySku = new Map(products.map((product) => [product.sku, product]));
      const unknownRows = rows.filter((row) => !productBySku.has(row.sku));
      const inactiveRows = rows.filter((row) => productBySku.has(row.sku) && !productBySku.get(row.sku)?.active);
      if (unknownRows.length) {
        throw new Error(`Unknown SKU${unknownRows.length > 1 ? "s" : ""}: ${unknownRows.slice(0, 5).map((row) => `${row.sku} (row ${row.rowNumber})`).join(", ")}.`);
      }
      if (inactiveRows.length) {
        throw new Error(`Inactive products cannot be restocked: ${inactiveRows.slice(0, 5).map((row) => `${row.sku} (row ${row.rowNumber})`).join(", ")}.`);
      }

      const batchId = randomUUID();
      const units = rows.reduce((sum, row) => sum + row.quantity, 0);
      await prisma.$transaction(async (tx) => {
        for (const row of rows) {
          const product = productBySku.get(row.sku)!;
          const locked = await tx.$queryRaw<Array<{ stock: number }>>`
            SELECT stock FROM "Product" WHERE id = ${product.id} FOR UPDATE
          `;
          const newStock = locked[0].stock + row.quantity;
          await tx.product.update({ where: { id: product.id }, data: { stock: newStock } });
          await tx.stockMovement.create({
            data: {
              productId: product.id,
              type: "RECEIPT",
              quantity: row.quantity,
              previousStock: locked[0].stock,
              newStock,
              referenceId: row.reference ?? batchId,
              reason: row.notes || (row.reference ? `Bulk restock ${row.reference}` : `Bulk restock ${batchId.slice(0, 8)}`),
              supplier: row.supplier,
              unitCost: row.unitCost,
              userId: actor.id,
              occurredAt: row.receivedAt,
            },
          });
        }
        await tx.auditLog.create({
          data: {
            userId: actor.id,
            action: "BULK_STOCK_RECEIVED",
            entityType: "BulkRestock",
            entityId: batchId,
            metadata: { rows: rows.length, units, fileName: file.name },
          },
        });
      });

      revalidatePath("/inventory");
      revalidatePath("/dashboard");
      revalidatePath("/products");
      return {
        success: true,
        data: undefined,
        message: `${rows.length} restock row${rows.length === 1 ? "" : "s"} imported (${units} units).`,
      };
  } catch (error) {
    return actionError(error);
  }
}

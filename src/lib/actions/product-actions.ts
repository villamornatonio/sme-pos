"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { categorySchema, productSchema } from "@/lib/validation";
import { actionError, checkboxValue } from "@/lib/actions/helpers";
import type { ActionResult } from "@/types/actions";

export async function saveProduct(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdmin();
    const parsed = productSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      sku: formData.get("sku"),
      barcode: formData.get("barcode") || undefined,
      description: formData.get("description") || undefined,
      categoryId: formData.get("categoryId"),
      costPrice: formData.get("costPrice"),
      sellingPrice: formData.get("sellingPrice"),
      stock: formData.get("stock"),
      minimumStock: formData.get("minimumStock"),
      taxable: checkboxValue(formData, "taxable"),
      active: checkboxValue(formData, "active"),
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid product.");

    const { id, barcode, ...data } = parsed.data;
    const product = await prisma.$transaction(async (tx) => {
      const existing = id ? await tx.product.findUnique({ where: { id } }) : null;
      const saved = id
        ? await tx.product.update({
            where: { id },
            data: { ...data, barcode: barcode || null },
          })
        : await tx.product.create({
            data: { ...data, barcode: barcode || null },
          });

      if (existing && existing.stock !== data.stock) {
        const difference = data.stock - existing.stock;
        await tx.stockMovement.create({
          data: {
            productId: saved.id,
            type: "ADJUSTMENT",
            quantity: difference,
            previousStock: existing.stock,
            newStock: data.stock,
            reason: "Product record stock correction",
            userId: actor.id,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          userId: actor.id,
          action: existing ? "PRODUCT_UPDATED" : "PRODUCT_CREATED",
          entityType: "Product",
          entityId: saved.id,
        },
      });
      return saved;
    });
    revalidatePath("/products");
    revalidatePath("/dashboard");
    return { success: true, data: undefined, message: `${product.name} saved.` };
  } catch (error) {
    return actionError(error);
  }
}

export async function saveCategory(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdmin();
    const parsed = categorySchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      active: checkboxValue(formData, "active"),
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid category.");
    const { id, ...data } = parsed.data;
    const category = id
      ? await prisma.category.update({ where: { id }, data })
      : await prisma.category.create({ data });
    await prisma.auditLog.create({
      data: {
        userId: actor.id,
        action: id ? "CATEGORY_UPDATED" : "CATEGORY_CREATED",
        entityType: "Category",
        entityId: category.id,
      },
    });
    revalidatePath("/categories");
    revalidatePath("/products");
    return { success: true, data: undefined, message: `${category.name} saved.` };
  } catch (error) {
    return actionError(error);
  }
}

export async function deleteCategory(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAdmin();
    const id = String(formData.get("id") ?? "");
    const products = await prisma.product.count({ where: { categoryId: id } });
    if (products > 0) throw new Error("Reassign the category's products before deleting it.");
    await prisma.$transaction([
      prisma.category.delete({ where: { id } }),
      prisma.auditLog.create({
        data: { userId: actor.id, action: "CATEGORY_DELETED", entityType: "Category", entityId: id },
      }),
    ]);
    revalidatePath("/categories");
    return { success: true, data: undefined };
  } catch (error) {
    return actionError(error);
  }
}

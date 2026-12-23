"use server";

import { revalidatePath } from "next/cache";
import { getSettings } from "@/lib/settings";
import { requireAdmin, requireUser } from "@/lib/authorization";
import { reversalSchema, saleSchema } from "@/lib/validation";
import { createSale, reverseSale } from "@/lib/sales-service";
import { actionError } from "@/lib/actions/helpers";
import type { ActionResult } from "@/types/actions";

export async function completeSale(input: unknown): Promise<ActionResult<{ saleId: string }>> {
  try {
    const user = await requireUser();
    const parsed = saleSchema.safeParse(input);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid sale.");
    const sale = await createSale(user.id, parsed.data);
    revalidatePath("/dashboard");
    revalidatePath("/sales");
    revalidatePath("/inventory");
    return { success: true, data: { saleId: sale.id }, message: "Sale completed." };
  } catch (error) {
    return actionError(error);
  }
}

export async function reverseSaleAction(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    if (!(await getSettings()).allowRefunds) throw new Error("Refunds and voids are disabled in settings.");
    const parsed = reversalSchema.safeParse({
      saleId: formData.get("saleId"),
      reason: formData.get("reason"),
      returnStock: formData.get("returnStock") === "on",
      kind: formData.get("kind"),
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid reversal.");
    await reverseSale(admin.id, parsed.data);
    revalidatePath("/sales");
    revalidatePath("/inventory");
    revalidatePath("/reports");
    return { success: true, data: undefined, message: "Sale reversed." };
  } catch (error) {
    return actionError(error);
  }
}

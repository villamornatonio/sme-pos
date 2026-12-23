"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/authorization";
import { settingsSchema } from "@/lib/settings";
import { userSchema } from "@/lib/validation";
import { actionError, checkboxValue } from "@/lib/actions/helpers";
import type { ActionResult } from "@/types/actions";

export async function saveSettings(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const values = Object.fromEntries(formData.entries());
    const parsed = settingsSchema.safeParse({
      ...values,
      gstEnabled: checkboxValue(formData, "gstEnabled"),
      pricesIncludeGst: checkboxValue(formData, "pricesIncludeGst"),
      showLogo: checkboxValue(formData, "showLogo"),
      showAddress: checkboxValue(formData, "showAddress"),
      showPhone: checkboxValue(formData, "showPhone"),
      showGstBreakdown: checkboxValue(formData, "showGstBreakdown"),
      showCashier: checkboxValue(formData, "showCashier"),
      allowNegativeStock: checkboxValue(formData, "allowNegativeStock"),
      allowDiscounts: checkboxValue(formData, "allowDiscounts"),
      allowRefunds: checkboxValue(formData, "allowRefunds"),
      requireNotes: checkboxValue(formData, "requireNotes"),
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid settings.");
    await prisma.$transaction([
      prisma.setting.upsert({
        where: { id: "app" },
        update: { data: parsed.data },
        create: { id: "app", data: parsed.data },
      }),
      prisma.auditLog.create({
        data: { userId: admin.id, action: "SETTINGS_UPDATED", entityType: "Setting", entityId: "app" },
      }),
    ]);
    revalidatePath("/", "layout");
    return { success: true, data: undefined, message: "Settings saved." };
  } catch (error) {
    return actionError(error);
  }
}

export async function saveUser(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const parsed = userSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      email: formData.get("email"),
      role: formData.get("role"),
      active: checkboxValue(formData, "active"),
      password: formData.get("password") || undefined,
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid user.");
    const { id, password, ...data } = parsed.data;
    if (!id && !password) throw new Error("A password is required for a new user.");
    if (id === admin.id && (!data.active || data.role !== "ADMIN")) {
      throw new Error("You cannot deactivate or remove administrator access from your own account.");
    }
    if (id && data.role !== "ADMIN" || (!data.active && data.role === "ADMIN")) {
      const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
      if (target?.role === "ADMIN") {
        const activeAdministrators = await prisma.user.count({ where: { role: "ADMIN", active: true } });
        if (activeAdministrators <= 1) throw new Error("At least one active administrator is required.");
      }
    }

    const user = id
      ? await prisma.user.update({
          where: { id },
          data: {
            ...data,
            email: data.email.toLowerCase(),
            ...(password ? { passwordHash: await hash(password, 12) } : {}),
          },
        })
      : await prisma.user.create({
          data: {
            ...data,
            email: data.email.toLowerCase(),
            passwordHash: await hash(password!, 12),
          },
        });
    await prisma.auditLog.create({
      data: {
        userId: admin.id,
        action: id ? "USER_UPDATED" : "USER_CREATED",
        entityType: "User",
        entityId: user.id,
        metadata: { role: user.role, active: user.active },
      },
    });
    revalidatePath("/users");
    return { success: true, data: undefined, message: "User saved." };
  } catch (error) {
    return actionError(error);
  }
}

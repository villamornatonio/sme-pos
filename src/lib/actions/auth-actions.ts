"use server";

import { hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bootstrapSchema, loginSchema } from "@/lib/validation";
import { actionError } from "@/lib/actions/helpers";
import { ensureSettings } from "@/lib/settings";
import type { ActionResult } from "@/types/actions";

export async function loginAction(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { success: false, error: "Enter a valid email and password." };

  try {
    await signIn("credentials", {
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
      redirect: false,
    });
  } catch {
    return { success: false, error: "The email or password is incorrect." };
  }
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: parsed.data.email.toLowerCase() },
    select: { role: true },
  });
  redirect(user.role === "ADMIN" ? "/dashboard" : "/pos");
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function bootstrapAdministrator(input: unknown): Promise<ActionResult<{ userId: string }>> {
  const parsed = bootstrapSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Check all setup fields and use a password of at least 12 characters." };
  if (!process.env.BOOTSTRAP_SECRET || parsed.data.secret !== process.env.BOOTSTRAP_SECRET) {
    return { success: false, error: "The bootstrap secret is invalid." };
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const administratorCount = await tx.user.count({ where: { role: "ADMIN" } });
      if (administratorCount > 0) throw new Error("Initial administrator setup is already complete.");
      await ensureSettings();
      return tx.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          passwordHash: await hash(parsed.data.password, 12),
          role: "ADMIN",
        },
      });
    });
    return { success: true, data: { userId: user.id }, message: "Administrator created." };
  } catch (error) {
    return actionError(error);
  }
}

import { Prisma } from "@prisma/client";
import type { ActionResult } from "@/types/actions";

export function actionError(error: unknown): ActionResult<never> {
  if (error instanceof Error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { success: false, error: "A record with those unique details already exists." };
    }
    return { success: false, error: error.message };
  }
  return { success: false, error: "The operation could not be completed." };
}

export function booleanValue(value: FormDataEntryValue | null) {
  return value === "on" || value === "true";
}

export function checkboxValue(formData: FormData, name: string) {
  const values = formData.getAll(name);
  return booleanValue(values.at(-1) ?? null);
}

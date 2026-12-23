import { NextResponse } from "next/server";
import { bootstrapAdministrator } from "@/lib/actions/auth-actions";

export async function POST(request: Request) {
  try {
    const result = await bootstrapAdministrator(await request.json());
    return NextResponse.json(result, { status: result.success ? 201 : 400 });
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  }
}

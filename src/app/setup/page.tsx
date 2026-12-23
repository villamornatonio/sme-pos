import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const count = await prisma.user.count({ where: { role: "ADMIN" } });
  if (count > 0) redirect("/login");
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f8f7] px-5 py-12">
      <div className="app-card w-full max-w-lg p-7 sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.15em] text-[#20a274]">Initial setup</p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-.03em]">Create the first administrator</h1>
        <p className="mt-2 text-sm leading-6 text-[#74857d]">This one-time form requires the server-side bootstrap secret. It cannot be used after an administrator exists.</p>
        <SetupForm />
      </div>
    </main>
  );
}

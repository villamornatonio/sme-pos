import { redirect } from "next/navigation";
import { ArrowRight, BarChart3 } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { LoginForm } from "./login-form";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if ((await auth())?.user) redirect("/dashboard");
  const [adminCount, settings] = await Promise.all([
    prisma.user.count({ where: { role: "ADMIN" } }),
    getSettings(),
  ]);
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[#092f24] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-28 -top-28 h-80 w-80 rounded-full bg-[#1d9f75]/20 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#21ad7d]"><BarChart3 size={22} /></span>
          <span className="font-bold">{settings.storeName}</span>
        </div>
        <div className="relative max-w-lg">
          <span className="mb-5 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#8fe0bf]">Simple. Reliable. In control.</span>
          <h1 className="text-5xl font-bold leading-[1.05] tracking-[-0.05em]">Every sale, product and stock movement in one place.</h1>
          <p className="mt-6 max-w-md text-sm leading-6 text-white/60">A focused point-of-sale workspace built for fast checkout and clear store management.</p>
        </div>
        <p className="relative text-xs text-white/35">Secure internal access · Database-backed operations</p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-9 lg:hidden"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#21ad7d] text-white"><BarChart3 size={22} /></span></div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-[#20a274]">Welcome back</p>
          <h2 className="text-3xl font-bold tracking-[-0.04em] text-[#17362c]">Sign in to your store</h2>
          <p className="mt-2 text-sm text-[#7c8983]">Use the credentials provided by your administrator.</p>
          <LoginForm />
          {adminCount === 0 && (
            <Link href="/setup" className="mt-5 flex items-center justify-center gap-2 text-xs font-semibold text-[#19805f]">
              Set up the first administrator <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}

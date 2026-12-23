"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";

export function SetupForm() {
  const router = useRouter();
  const [status, setStatus] = useState<{ error?: string; success?: string }>({});
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setStatus({});
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
    });
    const result = await response.json();
    setPending(false);
    if (!result.success) return setStatus({ error: result.error });
    setStatus({ success: "Administrator created. Redirecting to sign in..." });
    setTimeout(() => router.push("/login"), 800);
  }
  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      {status.error && <p className="flex gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700"><CircleAlert size={15} />{status.error}</p>}
      {status.success && <p className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700"><CheckCircle2 size={15} />{status.success}</p>}
      <label><span className="field-label">Bootstrap secret</span><input className="field" name="secret" type="password" required autoComplete="off" /></label>
      <label><span className="field-label">Full name</span><input className="field" name="name" required autoComplete="name" /></label>
      <label><span className="field-label">Email address</span><input className="field" name="email" type="email" required autoComplete="email" /></label>
      <label><span className="field-label">Password</span><input className="field" name="password" type="password" minLength={12} required autoComplete="new-password" /><span className="mt-1 block text-[11px] text-[#819087]">At least 12 characters.</span></label>
      <button disabled={pending} className="btn btn-primary w-full">{pending && <Loader2 size={15} className="animate-spin" />}{pending ? "Creating..." : "Create administrator"}</button>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { CircleAlert, Loader2, LockKeyhole, Mail } from "lucide-react";
import { loginAction } from "@/lib/actions/auth-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="mt-8 space-y-4">
      {state && !state.success && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700"><CircleAlert size={15} /> {state.error}</div>
      )}
      <label className="block">
        <span className="field-label">Email address</span>
        <span className="field-with-icon">
          <Mail size={16} className="field-icon" aria-hidden="true" />
          <input name="email" type="email" required autoComplete="email" className="field" placeholder="name@store.co.nz" />
        </span>
      </label>
      <label className="block">
        <span className="field-label">Password</span>
        <span className="field-with-icon">
          <LockKeyhole size={16} className="field-icon" aria-hidden="true" />
          <input name="password" type="password" required autoComplete="current-password" className="field" placeholder="Enter your password" />
        </span>
      </label>
      <button disabled={pending} className="btn btn-primary mt-3 h-11 w-full">
        {pending ? <Loader2 size={16} className="animate-spin" /> : null}
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

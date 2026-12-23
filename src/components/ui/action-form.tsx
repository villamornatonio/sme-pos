"use client";

import { useActionState } from "react";
import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import type { ActionResult } from "@/types/actions";

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (previous: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className={className} aria-busy={pending}>
      {pending && (
        <div
          className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700"
          role="status"
          aria-live="polite"
        >
          <Loader2 size={15} className="animate-spin" />
          Saving changes...
        </div>
      )}
      {state && (
        <div
          className={`mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
            state.success ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}
        >
          {state.success ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
          <span className="flex-1">{state.success ? state.message ?? "Saved." : state.error}</span>
        </div>
      )}
      <fieldset disabled={pending} className="action-form-fields">
        {children}
      </fieldset>
    </form>
  );
}

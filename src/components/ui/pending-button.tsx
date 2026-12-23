"use client";

import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";

export function PendingButton({
  children,
  pendingLabel = "Loading...",
  className = "btn btn-secondary",
  disabled,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={className}
      aria-busy={pending}
    >
      {pending && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
      {pending ? pendingLabel : children}
    </button>
  );
}

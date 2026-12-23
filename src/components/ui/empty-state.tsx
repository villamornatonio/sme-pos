import { Inbox } from "lucide-react";

export function EmptyState({ title = "No records found", message }: { title?: string; message?: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center">
      <div className="mb-3 rounded-full bg-emerald-50 p-3 text-emerald-600"><Inbox size={22} /></div>
      <h3 className="text-sm font-bold text-[#294138]">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-xs leading-5 text-[#809087]">{message}</p>}
    </div>
  );
}

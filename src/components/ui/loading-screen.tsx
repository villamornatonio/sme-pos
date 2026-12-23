import { Loader2 } from "lucide-react";

export function LoadingScreen({ label = "Loading page..." }: { label?: string }) {
  return (
    <div className="mx-auto max-w-[1500px]" aria-busy="true" aria-label={label}>
      <div className="mb-6 flex items-center gap-3">
        <Loader2 className="animate-spin text-[#20a274]" size={20} />
        <p className="text-sm font-bold text-[#53675e]" role="status" aria-live="polite">
          {label}
        </p>
      </div>
      <div className="space-y-4" aria-hidden="true">
        <div className="h-20 animate-pulse rounded-[14px] bg-[#e8eeeb]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-[14px] bg-[#e8eeeb]" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-[14px] bg-[#e8eeeb]" />
      </div>
    </div>
  );
}

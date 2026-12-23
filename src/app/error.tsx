"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("StorePOS route failed:", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f8f7] p-6">
      <section className="app-card w-full max-w-md p-7 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle size={22} />
        </span>
        <h1 className="mt-5 text-xl font-bold text-[#17362c]">
          StorePOS is temporarily unavailable
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#718078]">
          The application could not connect to its database. Please wait a moment and try again.
        </p>
        <button onClick={retry} className="btn btn-primary mt-5">
          <RefreshCw size={15} />
          Try again
        </button>
      </section>
    </main>
  );
}

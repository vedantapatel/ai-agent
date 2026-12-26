"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-50 text-slate-900 font-sans">
        <h2 className="text-xl font-bold">Something went wrong</h2>
        <p className="text-sm text-slate-500 mt-2">
          {error?.message || "An unexpected error occurred."}
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-5 px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 text-white"
        >
          Try again
        </button>
      </body>
    </html>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error("SurelySend page error:", error);
    }
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-white px-6 text-center">
      <h1 className="text-3xl font-bold text-gray-900">
        Something Went Wrong
      </h1>

      <p className="max-w-md text-gray-600">
        We could not load this page. Please try again.
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-[#00BF83] px-6 py-3 font-medium text-white hover:bg-[#00A878]"
        >
          Try Again
        </button>

        <Link
          href="/"
          className="rounded-lg border border-gray-300 px-6 py-3 font-medium text-gray-800 hover:bg-gray-50"
        >
          Go Home
        </Link>
      </div>
    </main>
  );
}

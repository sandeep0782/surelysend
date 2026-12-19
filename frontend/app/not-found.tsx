import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-white px-6 text-center">
      <div className="text-7xl font-bold text-[#00BF83]">
        404
      </div>

      <h1 className="text-3xl font-bold text-gray-900">
        Page Not Found
      </h1>

      <p className="max-w-md text-gray-600">
        The page you are looking for may have been moved,
        deleted, or does not exist.
      </p>

      <Link
        href="/"
        className="rounded-lg bg-[#00BF83] px-6 py-3 font-medium text-white transition hover:bg-[#00A878]"
      >
        Back to SurelySend
      </Link>
    </main>
  );
}

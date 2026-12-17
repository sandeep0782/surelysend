import Link from "next/link";

export default function SurelySendHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 text-xl font-bold text-white shadow-lg shadow-emerald-500/20">
            S
          </span>
          <span className="text-2xl font-extrabold tracking-tight">
            Surely<span className="text-emerald-500">Send</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <Link href="/#features" className="hover:text-emerald-600">
            Features
          </Link>
          <Link href="/#how-it-works" className="hover:text-emerald-600">
            How It Works
          </Link>
          <Link href="/#why-surelysend" className="hover:text-emerald-600">
            Why SurelySend
          </Link>
          <Link
            href="/tools"
            className="hover:text-emerald-600"
          >
            Free Tools
          </Link>
        </nav>

        <Link
          href="/login"
          className="rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-600"
        >
          Login <span aria-hidden="true">→</span>
        </Link>
      </div>
    </header>
  );
}

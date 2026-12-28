import Link from "next/link";

const navigation = [
  { href: "/tools", label: "Free Tools" },
  { href: "/guides", label: "Guides" },
  { href: "/solutions", label: "Solutions" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function SurelySendHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8 lg:h-20">
        <Link href="/" aria-label="SurelySend home" className="flex min-w-0 items-center gap-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-xl font-bold text-white">S</span>
          <span className="text-xl font-extrabold tracking-tight sm:text-2xl">Surely<span className="text-emerald-600">Send</span></span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-5 text-sm font-medium text-slate-700 lg:flex">
          {navigation.map(item => <Link key={item.href} href={item.href} className="whitespace-nowrap hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600">{item.label}</Link>)}
        </nav>
        <Link href="/login" className="shrink-0 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 sm:px-6">Login <span aria-hidden="true">→</span></Link>
      </div>
      <nav aria-label="Mobile navigation" className="flex gap-5 overflow-x-auto border-t border-slate-100 px-4 py-3 text-sm font-medium text-slate-700 lg:hidden">
        {navigation.map(item => <Link key={item.href} href={item.href} className="shrink-0 whitespace-nowrap hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600">{item.label}</Link>)}
      </nav>
    </header>
  );
}

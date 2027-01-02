import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Headset,
  LockKeyhole,
  MessageCircle,
  Send,
} from "lucide-react";

const columns = [
  {
    title: "Platform",
    links: [
      { label: "Business Solutions", href: "/solutions" },
      { label: "Pricing & Provider Costs", href: "/pricing" },
      { label: "WhatsApp Marketing", href: "/solutions/whatsapp-marketing" },
      { label: "Email Marketing", href: "/solutions/email-marketing" },
      { label: "AI Voice Calling", href: "/solutions/ai-voice-calling" },
      { label: "Why SurelySend", href: "/#why-surelysend" },
      { label: "How It Works", href: "/#how-it-works" },
      { label: "Get Started", href: "/login" },
    ],
  },
  {
    title: "Free Tools",
    links: [
      { label: "All Online Tools", href: "/tools" },
      { label: "GST Calculator", href: "/tools/gst-calculator" },
      { label: "EMI Calculator", href: "/tools/emi-calculator" },
      { label: "Profit Calculator", href: "/tools/profit-margin-calculator" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Business & Tool Guides", href: "/guides" },
      { label: "Contact Us", href: "/contact" },
      { label: "About Us", href: "/about" },
      { label: "Disclaimer", href: "/disclaimer" },
    ],
  },
  {
    title: "SurelySend",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms & Conditions", href: "/terms-and-conditions" },
      { label: "Cookie Policy", href: "/cookie-policy" },
    ],
  },
];

const toolLinks = [
  { label: "All Free Tools", href: "/tools" },
  { label: "GST Calculator", href: "/tools/gst-calculator" },
  { label: "EMI Calculator", href: "/tools/emi-calculator" },
  { label: "Profit Calculator", href: "/tools/profit-margin-calculator" },
];

export default function SurelySendFooter() {
  return (
    <footer className="border-t border-emerald-500/20 bg-[#090c0b] text-white print:hidden">
      <div className="mx-auto max-w-[1510px] px-5 sm:px-8 lg:px-12">

        {/* Top CTA — MYSMME-inspired */}
        <section
          aria-labelledby="footer-cta-title"
          className="flex flex-col gap-6 border-b border-white/10 py-11 md:flex-row md:items-center md:justify-between"
        >
          <div className="max-w-2xl">
            <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              SurelySend Business Platform
            </p>

            <h2
              id="footer-cta-title"
              className="text-[25px] font-bold leading-tight tracking-tight sm:text-[29px]"
            >
              Better conversations?{" "}
              <span className="text-emerald-400">
                You&apos;re in the right place.
              </span>
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-6 text-white/60">
              Manage WhatsApp and email campaigns, explore AI voice calling, and discover
              free online tools to simplify everyday business tasks.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-400"
            >
              Get Started
            </Link>

            <Link
              href="/tools"
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Explore Tools
            </Link>
          </div>
        </section>

        {/* Brand and four navigation columns */}
        <div className="grid gap-10 border-b border-white/10 py-12 lg:grid-cols-[1.8fr_repeat(4,minmax(0,1fr))] lg:gap-9">
          <div className="max-w-sm">
            <Link
              href="/"
              aria-label="SurelySend homepage"
              className="inline-flex items-center gap-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500 text-white">
                <Send size={22} strokeWidth={2.4} />
              </span>

              <span className="text-[23px] font-extrabold tracking-tight">
                Surely<span className="text-emerald-400">Send</span>
              </span>
            </Link>

            <p className="mt-6 max-w-xs text-[13px] leading-7 text-white/60">
              SurelySend brings WhatsApp, email campaigns, AI voice calling and free online tools together. The SurelySend platform is free; only actual applicable third-party service costs are payable.
            </p>

            <p className="mt-5 text-xs text-white/70">
              Questions or calculation feedback?
            </p>

            <Link
              href="/contact"
              className="mt-2 inline-flex items-center gap-2 text-[13px] font-semibold text-emerald-400 transition hover:text-emerald-300"
            >
              Contact support
              <ArrowRight size={15} />
            </Link>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-4 lg:col-span-4"
          >
            {columns.map((column) => (
              <div key={column.title}>
                <h3 className="mb-6 text-[13px] font-bold text-white">
                  {column.title}
                </h3>

                <ul className="space-y-4">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[13px] leading-5 text-white/60 transition hover:text-emerald-400"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Discovery section */}
        <section
          aria-labelledby="footer-discover-title"
          className="flex flex-col gap-6 border-b border-white/10 py-8 md:flex-row md:items-center md:justify-between"
        >
          <div className="max-w-xl">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400">
              Discover SurelySend
            </p>

            <h2
              id="footer-discover-title"
              className="text-base font-bold tracking-tight"
            >
              Free tools for smarter business decisions
            </h2>

            <p className="mt-2 text-[13px] leading-6 text-white/60">
              Explore online calculators and useful utilities for
              finance, business, and everyday productivity.
            </p>
          </div>

          <nav
            aria-label="Popular free tools"
            className="flex flex-wrap gap-2"
          >
            {toolLinks.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[11px] text-white/70 transition hover:border-emerald-500/50 hover:text-emerald-400"
              >
                {tool.label}
              </Link>
            ))}
          </nav>
        </section>

        {/* Trust strip */}
        <div className="flex flex-col gap-5 border-b border-white/10 py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-x-7 gap-y-4 text-[11px] text-white/55">
            <span className="inline-flex items-center gap-2">
              <LockKeyhole size={15} className="text-emerald-400" />
              Secure Connection
            </span>

            <span className="inline-flex items-center gap-2">
              <MessageCircle size={15} className="text-emerald-400" />
              Business Messaging
            </span>

            <span className="inline-flex items-center gap-2">
              <Calculator size={15} className="text-emerald-400" />
              Free Online Tools
            </span>

            <span className="inline-flex items-center gap-2">
              <Headset size={15} className="text-emerald-400" />
              Contact Support
            </span>
          </div>

          <span className="text-[11px] text-white/55">
            Customer Engagement, AI Voice & Business Tools
          </span>
        </div>

        {/* Copyright */}
        <div className="flex flex-col gap-3 py-5 text-[11px] text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SurelySend. All rights reserved.</p>

          <nav aria-label="Legal and contact links" className="flex flex-wrap gap-5">
            <Link href="/privacy-policy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms-and-conditions" className="hover:text-white">
              Terms
            </Link>
            <Link href="/cookie-policy" className="hover:text-white">
              Cookies
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

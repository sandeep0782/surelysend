import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ContactRound,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
  Workflow,
  Wrench,
} from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "About SurelySend - WhatsApp Marketing Platform",
  description:
    "Learn about SurelySend, a business messaging platform for WhatsApp campaigns, contact management, conversations, and free online business tools.",
  alternates: {
    canonical: "https://surelysend.com/about",
  },
  openGraph: {
    title: "About SurelySend - WhatsApp Marketing Platform",
    description: "Discover SurelySend's approach to simpler business messaging, campaign management, and useful online tools.",
    url: "https://surelysend.com/about",
    siteName: "SurelySend",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "SurelySend logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About SurelySend - WhatsApp Marketing Platform",
    description: "Discover SurelySend's approach to simpler business messaging, campaign management, and useful online tools.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

const capabilities = [
  {
    icon: MessageSquareText,
    title: "Business Messaging",
    description:
      "Chat with your customers on WhatsApp. Keep your messages in one place.",
  },
  {
    icon: Send,
    title: "Manage Campaigns",
    description:
      "Create, send and manage WhatsApp campaigns for your business.",
  },
  {
    icon: ContactRound,
    title: "Manage Contacts",
    description:
      "Save customer details and keep your contact lists up to date.",
  },
  {
    icon: BarChart3,
    title: "Campaign Reports",
    description:
      "Check your campaign results and see available message delivery updates.",
  },
  {
    icon: Workflow,
    title: "Save Time",
    description:
      "Keep your daily messaging tasks in one place. Spend less time on manual work.",
  },
  {
    icon: Wrench,
    title: "Free Online Tools",
    description:
      "Use free calculators and tools for work, money and daily tasks.",
  },
];

const principles = [
  {
    number: "01",
    title: "Keep it simple",
    description:
      "Business software should be easy to learn and simple to use.",
  },
  {
    number: "02",
    title: "Focus on usefulness",
    description:
      "Build useful tools that help businesses with their daily work.",
  },
  {
    number: "03",
    title: "Build responsibly",
    description:
      "Encourage users to get consent before sending messages. Promote safe access and proper use of our tools.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <SurelySendHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-[#061c17] text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-32 -top-44 h-[420px] w-[420px] rounded-full bg-emerald-500/15 blur-[100px]"
          />

          <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 lg:pb-20 lg:pt-14">
            <nav
              aria-label="Breadcrumb"
              className="mb-12 flex items-center gap-2 text-xs text-white/50"
            >
              <Link href="/" className="hover:text-emerald-300">
                Home
              </Link>
              <ChevronRight size={13} aria-hidden="true" />
              <span className="text-emerald-300">About Us</span>
            </nav>

            <div className="max-w-4xl">
              <p className="mb-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
                <Sparkles size={15} />
                About SurelySend
              </p>

              <h1 className="text-4xl font-bold leading-[1.13] tracking-tight sm:text-5xl lg:text-[56px]">
                Better customer chats.
                <span className="block text-emerald-400">
                  Less work for your business.
                </span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-8 text-white/65">
                SurelySend helps you reach customers on WhatsApp. Manage campaigns and use free online tools in one place.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-6 py-3 text-sm font-semibold text-[#061c17] transition hover:bg-emerald-300"
                >
                  Get Started
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/tools"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Explore Free Tools
                  <ArrowUpRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Introduction */}
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[0.85fr_1.5fr] lg:gap-20 lg:py-20">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
              Who we are
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950">
              Built to help your business.
            </h2>
          </div>

          <div className="space-y-5 text-[15px] leading-8 text-slate-600">
            <p>
              SurelySend helps businesses manage their WhatsApp messages. You can save contacts, send campaigns and keep track of your messages in one place.
            </p>

            <p>
              We also offer free online tools and calculators. They help you with work, money and daily tasks.
            </p>

            <p>
              Our goal is to build software that is easy to use. We focus on clear menus and simple steps. Our tools can grow with your business.
            </p>
          </div>
        </section>

        {/* Capabilities */}
        <section className="border-y border-slate-100 bg-[#f7faf8]">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-10 max-w-2xl">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
                What we offer
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-slate-950">
                Tools for your daily work.
              </h2>

              <p className="mt-4 text-sm leading-7 text-slate-600">
                Send messages, manage campaigns and use free online tools. Get your daily work done with fewer steps.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map((item) => {
                const Icon = item.icon;

                return (
                  <article
                    key={item.title}
                    className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-emerald-200 hover:shadow-sm"
                  >
                    <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Icon size={21} />
                    </div>

                    <h3 className="text-base font-bold text-slate-950">
                      {item.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Principles */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.5fr] lg:gap-20">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
                Our approach
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-slate-950">
                Built to help.
              </h2>

              <p className="mt-4 text-sm leading-7 text-slate-600">
                We build simple and useful tools. We encourage safe and responsible business messaging.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {principles.map((item) => (
                <div key={item.number} className="flex gap-5 py-7">
                  <span className="pt-1 text-xs font-bold text-emerald-600">
                    {item.number}
                  </span>

                  <div>
                    <h3 className="text-lg font-bold text-slate-950">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-sm leading-7 text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Responsible usage */}
        <section className="border-y border-slate-100 bg-[#f7faf8]">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
            <div className="flex max-w-2xl items-start gap-4">
              <ShieldCheck
                size={26}
                className="mt-1 shrink-0 text-emerald-700"
              />

              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  Send messages responsibly
                </h2>

                <p className="mt-2 text-sm leading-7 text-slate-600">
                  Get the right consent from people before sending messages. Follow all applicable WhatsApp and Meta rules, as well as privacy and marketing requirements.
                </p>
              </div>
            </div>

            <Link
              href="/terms-and-conditions"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
            >
              View Terms & Conditions
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="flex flex-col gap-7 rounded-2xl bg-[#061c17] px-7 py-9 text-white sm:px-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.17em] text-emerald-400">
                Explore SurelySend
              </p>

              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to make your work easier?
              </h2>

              <p className="mt-3 text-sm leading-7 text-white/60">
                Explore the platform or contact us to learn more.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-3 text-sm font-semibold text-[#061c17] hover:bg-emerald-300"
              >
                Get Started
                <ArrowRight size={16} />
              </Link>

              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SurelySendFooter />
    </div>
  );
}

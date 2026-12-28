import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free WhatsApp, Email & AI Voice Platform | SurelySend",
  description:
    "Free customer engagement platform for WhatsApp, email and AI voice campaigns. Pay only applicable third-party service costs. Explore free online business tools.",
  alternates: {
    canonical: "https://surelysend.com/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Free WhatsApp, Email & AI Voice Platform | SurelySend",
    description: "Use SurelySend for WhatsApp, email and AI voice campaigns without a platform subscription. Applicable third-party service charges still apply.",
    url: "https://surelysend.com/",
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
    title: "Free WhatsApp, Email & AI Voice Platform | SurelySend",
    description: "Free WhatsApp, email and AI voice campaign software. Pay only applicable third-party costs.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

import SurelySendFooter from "@/components/layout/SurelySendFooter";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import Link from "next/link";
import HomeTools from "@/components/tools/HomeTools";
import { HomeUseCases, HomeQuestions, GuidePreview } from "@/components/public/PublicEditorial";
import { ChannelOverview } from "@/components/public/ChannelOverview";

const features = [
  {
    icon: "◎",
    title: "Manage Contacts",
    description:
      "Add your contacts and keep them in one place. Import your customer lists with ease.",
  },
  {
    icon: "▤",
    title: "Message Templates",
    description:
      "Prepare approved WhatsApp templates and email designs with relevant content for each audience.",
  },
  {
    icon: "↗",
    title: "Manage Campaigns",
    description:
      "Create WhatsApp, email and AI voice campaigns with channel-specific sender or agent settings.",
  },
  {
    icon: "◷",
    title: "Delivery Tracking",
    description:
      "Review channel-specific reports, delivery events and call outcomes where available.",
  },
  {
    icon: "♧",
    title: "Manage Your Team",
    description:
      "Manage your teams, business accounts and user access in one place.",
  },
  {
    icon: "✧",
    title: "Simple Workflow",
    description:
      "Add contacts and set up campaigns in a few simple steps.",
  },
];

const steps = [
  {
    number: "01",
    title: "Configure your channel",
    description: "Link an authorised WhatsApp sender, configure an email sender or connect a voice provider and AI agent. Live use requires the relevant setup.",
  },
  {
    number: "02",
    title: "Add your contacts",
    description:
      "Select contacts with appropriate permission for the intended channel and purpose. Review the message, email design or agent conversation.",
  },
  {
    number: "03",
    title: "Launch & track",
    description: "Test with authorised recipients, check execution mode, then launch and review delivery or call reports. Respect opt-outs and investigate failures before retrying.",
  },
];

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://surelysend.com/#organization",
      name: "SurelySend",
      url: "https://surelysend.com/",
      description:
        "Free multi-channel customer engagement software for WhatsApp, email and AI voice calling, with applicable third-party service costs paid separately.",
    },
    {
      "@type": "WebSite",
      "@id": "https://surelysend.com/#website",
      name: "SurelySend",
      url: "https://surelysend.com/",
      description:
        "Free customer engagement and AI voice platform, responsible communication workflows and free online tools; applicable third-party service costs may apply.",
      publisher: {
        "@id": "https://surelysend.com/#organization",
      },
      inLanguage: "en",
    },
  ],
};

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />

      {/* Navigation */}
      <SurelySendHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-teal-50">
          <div className="pointer-events-none absolute -right-28 -top-40 h-96 w-96 rounded-full bg-emerald-200/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-teal-200/40 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
            <div>
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-bold tracking-wide text-emerald-700 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                FREE CUSTOMER ENGAGEMENT PLATFORM
              </div>

              <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl">
                Customer engagement, marketing
                <span className="block text-emerald-600">& AI automation — free.</span>
              </h1>

              <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
                Manage WhatsApp and email campaigns, configure AI voice agents and review campaign reports without a SurelySend subscription or platform fee. Explore 104 free calculators and business utilities. Pay only the actual applicable third-party service costs. Instagram integration is planned.
              </p>

              <div className="mt-9 flex flex-wrap gap-4">
                <Link
                  href="/solutions"
                  className="inline-flex items-center justify-center rounded-full bg-emerald-500 px-8 py-4 text-sm font-bold text-white shadow-xl shadow-emerald-500/20 transition hover:bg-emerald-600"
                >
                  Explore business solutions <span className="ml-3">→</span>
                </Link>
                <Link
                  href="/tools"
                  className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-8 py-4 text-sm font-bold text-slate-800 transition hover:border-emerald-300 hover:text-emerald-600"
                >
                  Explore free tools
                </Link>
              </div>

              <p className="mt-5 text-sm leading-6 text-slate-600">Third-party messaging, email, AI or telephone services may carry charges. <Link href="/pricing" className="font-semibold text-emerald-700 underline underline-offset-4">How pricing works</Link>.</p>
              <div className="mt-6 flex flex-wrap gap-5 text-sm text-slate-600">
                <span>✓ ₹0 platform fee</span>
                <span>✓ No SurelySend subscription fee</span>
                <span>✓ Actual provider costs only</span>
              </div>
            </div>

            {/* Dashboard preview */}
            <div className="relative">
              <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-emerald-200/60 to-teal-100/50 blur-2xl" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-2xl shadow-slate-900/10">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 font-bold text-white">
                      S
                    </span>
                    <div>
                      <p className="text-sm font-bold">Campaign Overview</p>
                      <p className="text-xs text-slate-400">
                        Sample dashboard
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    Demo
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
                  {[
                    ["Contacts", "2,450", "bg-blue-50 text-blue-700"],
                    ["Sent", "1,820", "bg-violet-50 text-violet-700"],
                    ["Delivered", "1,695", "bg-emerald-50 text-emerald-700"],
                    ["Read", "1,204", "bg-amber-50 text-amber-700"],
                  ].map(([label, value, color]) => (
                    <div key={label} className={"rounded-2xl p-4 " + color}>
                      <p className="text-xs font-medium opacity-80">{label}</p>
                      <p className="mt-2 text-2xl font-extrabold">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="px-5 pb-5">
                  <div className="rounded-2xl border border-slate-100 p-5">
                    <div className="mb-5 flex items-center justify-between">
                      <p className="text-sm font-bold">Recent Campaigns</p>
                      <span className="text-xs text-emerald-600">
                        Sample data
                      </span>
                    </div>

                    {[
                      [
                        "Festive Collection Launch",
                        "Completed",
                        "bg-emerald-50 text-emerald-700",
                      ],
                      [
                        "Order Update Notifications",
                        "Completed",
                        "bg-emerald-50 text-emerald-700",
                      ],
                      [
                        "Weekend Promotion",
                        "Scheduled",
                        "bg-blue-50 text-blue-700",
                      ],
                    ].map(([name, status, color]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between gap-3 border-t border-slate-100 py-4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                            ↗
                          </span>
                          <span className="truncate text-xs font-semibold sm:text-sm">
                            {name}
                          </span>
                        </div>
                        <span
                          className={
                            "shrink-0 rounded-full px-3 py-1 text-[10px] font-bold " +
                            color
                          }
                        >
                          {status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-7 -left-5 hidden rounded-2xl border border-emerald-100 bg-white px-5 py-4 shadow-xl sm:block">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-xl text-emerald-600">
                    ✓
                  </span>
                  <div>
                    <p className="text-sm font-bold">Campaign updates</p>
                    <p className="text-xs text-slate-500">
                      Track your message status
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <ChannelOverview />
        <HomeTools />
        <HomeUseCases />
        <GuidePreview />


        {/* Features */}
        <section id="features" className="scroll-mt-24 py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-emerald-600">
                Everything in one place
              </p>
              <h2 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
                Manage contacts, campaigns and results
              </h2>
              <p className="mt-5 text-lg text-slate-500">
                The signed-in workspace separates business communication from public calculators. Organise consented audiences, prepare WhatsApp and email templates, configure AI voice agents and review the channel-specific results.
              </p>
            </div>

            <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className="group rounded-3xl border border-slate-100 bg-white p-8 shadow-sm transition hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-900/5"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-3xl text-emerald-600 transition group-hover:bg-emerald-500 group-hover:text-white">
                    {feature.icon}
                  </span>
                  <h3 className="mt-6 text-xl font-bold">{feature.title}</h3>
                  <p className="mt-3 leading-7 text-slate-500">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-24 bg-slate-50 py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-emerald-600">
                How it works
              </p>
              <h2 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
                Start in three simple steps
              </h2>
              <p className="mt-5 text-lg text-slate-500">
                Choose a communication channel that fits the customer’s request. Configure the necessary permissions and provider, then review the recipient list and a test result.
              </p>
            </div>

            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className="rounded-3xl border border-slate-100 bg-white p-9 shadow-sm"
                >
                  <span className="text-5xl font-extrabold text-emerald-200">
                    {step.number}
                  </span>
                  <h3 className="mt-6 text-xl font-bold">{step.title}</h3>
                  <p className="mt-3 leading-7 text-slate-500">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why SurelySend */}
        <section id="why-surelysend" className="scroll-mt-24 py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-emerald-600">
                Built for growing businesses
              </p>
              <h2 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Less work.
                <br />
                Better customer engagement.
              </h2>
              <p className="mt-6 text-lg leading-8 text-slate-500">
                Use separate workflows for consented promotions, order updates, customer questions and voice follow-ups. Review available reports and conversation outcomes rather than assuming that a sent message or answered call means a successful sale.
              </p>
              <Link
                href="/login"
                className="mt-8 inline-flex rounded-full bg-slate-900 px-8 py-4 text-sm font-bold text-white transition hover:bg-emerald-600"
              >
                Explore SurelySend →
              </Link>
            </div>

            <div className="rounded-[2rem] bg-emerald-50 p-7 sm:p-10">
              {[
                [
                  "✓",
                  "Easy to manage",
                  "A workspace for messaging, email and voice campaign tasks.",
                ],
                [
                  "✓",
                  "Keep campaigns in order",
                  "Manage audiences, templates, voice agents and campaign records.",
                ],
                [
                  "✓",
                  "Clear reporting",
                  "Review the delivery and call information provided by connected services.",
                ],
                [
                  "✓",
                  "Business-ready",
                  "Connect authorised providers and review channel-specific permissions before live use.",
                ],
              ].map(([icon, title, description]) => (
                <div
                  key={title}
                  className="flex gap-4 border-b border-emerald-100 py-5 last:border-0"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white font-bold text-emerald-600 shadow-sm">
                    {icon}
                  </span>
                  <div>
                    <h3 className="font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      {description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <HomeQuestions />

        {/* CTA */}
        <section className="px-5 pb-24 sm:px-8">
          <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-slate-950 px-7 py-16 text-center text-white sm:px-12">
            <div className="mx-auto max-w-2xl">
              <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                Ready to improve your customer engagement?
              </h2>
              <p className="mt-6 text-lg leading-8 text-slate-300">
                Use SurelySend without a platform subscription. Configure the channels you need and check their applicable third-party service costs before launching a campaign.
              </p>
              <Link
                href="/login"
                className="mt-9 inline-flex rounded-full bg-emerald-500 px-9 py-4 text-sm font-bold text-white transition hover:bg-emerald-600"
              >
                Get Started Now →
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SurelySendFooter />

    </div>
  );
}

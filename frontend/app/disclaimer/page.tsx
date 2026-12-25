import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "Website & Online Tools Disclaimer | SurelySend",
  description:
    "Read the SurelySend disclaimer covering WhatsApp marketing, free online calculators, third-party services, accuracy, and liability.",
  alternates: {
    canonical: "https://surelysend.com/disclaimer",
  },
};

const sections = [
  {
    id: "general-information",
    title: "General Information",
    paragraphs: [
      "The information provided on SurelySend is intended for general informational and business purposes. We make reasonable efforts to keep website content accurate and useful, but do not guarantee that all information is complete, current, or error-free.",
      "You are responsible for independently verifying information before relying on it for important business, financial, or operational decisions.",
    ],
  },
  {
    id: "whatsapp-messaging",
    title: "WhatsApp Messaging Services",
    paragraphs: [
      "SurelySend offers tools designed to support business messaging, contact management, and WhatsApp marketing workflows. Use of these services may depend on third-party platforms, including WhatsApp and Meta.",
      "Users are responsible for obtaining appropriate recipient consent and complying with applicable laws, messaging policies, and platform requirements. Third-party providers may change their services or impose restrictions independently of SurelySend.",
    ],
  },
  {
    id: "online-tools",
    title: "Free Online Tools & Calculators",
    paragraphs: [
      "Our calculators and online utilities are provided for convenience and general guidance. Their results depend on user inputs, assumptions, and calculation methods.",
      "Calculator outputs are estimates and should not be considered financial, tax, legal, or other professional advice. Verify results independently when accuracy is important.",
    ],
  },
  {
    id: "availability",
    title: "Accuracy & Service Availability",
    paragraphs: [
      "We aim to provide a reliable website and useful services. However, technical issues, temporary interruptions, calculation differences, or outdated information may occur.",
      "We do not guarantee uninterrupted availability or that every service will meet every user's particular requirements.",
    ],
  },
  {
    id: "third-party-services",
    title: "Third-Party Platforms & Links",
    paragraphs: [
      "SurelySend may use third-party APIs or provide links to external websites. Those services are governed by their own terms, policies, and operational practices.",
      "We do not control independent third-party content, service availability, or policy changes.",
    ],
  },
  {
    id: "liability",
    title: "Limitation of Liability",
    paragraphs: [
      "To the extent permitted by applicable law, SurelySend disclaims liability for losses arising from reliance on informational content, calculator results, service interruptions, or independent third-party actions.",
      "Nothing in this disclaimer limits or excludes any liability that cannot lawfully be limited or excluded.",
    ],
  },
];

export default function DisclaimerPage() {
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <SurelySendHeader />

      <main>
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 lg:pb-20 lg:pt-14">
          <nav
            aria-label="Breadcrumb"
            className="mb-10 flex items-center gap-2 text-xs text-slate-500"
          >
            <Link href="/" className="hover:text-emerald-700">
              Home
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <span className="font-medium text-emerald-700">
              Disclaimer
            </span>
          </nav>

          <header className="max-w-3xl border-b border-slate-200 pb-10">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
              SurelySend / Legal
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Disclaimer<span className="text-emerald-600">.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
              Important information about the use of our WhatsApp
              marketing platform, online calculators, and related services.
            </p>
          </header>

          <div className="grid gap-10 pt-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                On this page
              </p>

              <nav aria-label="Disclaimer sections">
                <ol className="space-y-4">
                  {sections.map((section, index) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="group flex items-start gap-3 text-[13px] leading-5 text-slate-500 transition hover:text-emerald-700"
                      >
                        <span className="font-semibold text-emerald-600">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span>{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>

            <div className="min-w-0">
              <div className="mb-4 text-sm leading-8 text-slate-600">
                By accessing or using surelysend.com, you acknowledge
                the following information concerning the website
                and its services.
              </div>

              {sections.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  aria-labelledby={`${section.id}-title`}
                  className="scroll-mt-28 border-b border-slate-200 py-8 first:pt-5"
                >
                  <div className="flex items-start gap-4">
                    <span className="pt-1 text-xs font-bold tracking-widest text-emerald-600">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0">
                      <h2
                        id={`${section.id}-title`}
                        className="text-xl font-bold tracking-tight text-slate-950 sm:text-[22px]"
                      >
                        {section.title}
                      </h2>

                      <div className="mt-4 space-y-4">
                        {section.paragraphs.map((paragraph) => (
                          <p
                            key={paragraph}
                            className="text-sm leading-8 text-slate-600"
                          >
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              ))}

              <div className="mt-10 flex flex-col gap-5 border-l-[3px] border-emerald-500 bg-[#f6fbf8] px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    Have a question?
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Contact our team for clarification about this disclaimer.
                  </p>
                </div>

                <Link
                  href="/contact"
                  className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                >
                  Contact Us
                  <ArrowRight size={16} />
                </Link>
              </div>

              <nav
                aria-label="Related policies"
                className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px]"
              >
                <span className="font-semibold text-slate-900">
                  Related policies
                </span>

                <Link href="/privacy-policy" className="text-slate-500 hover:text-emerald-700">
                  Privacy Policy
                </Link>
                <Link href="/terms-and-conditions" className="text-slate-500 hover:text-emerald-700">
                  Terms & Conditions
                </Link>
                <Link href="/cookie-policy" className="text-slate-500 hover:text-emerald-700">
                  Cookie Policy
                </Link>
              </nav>
            </div>
          </div>
        </div>
      </main>

      <SurelySendFooter />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  Mail,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import ToolSeoContent from "@/components/tools/tool-seo-content";
import { finalToolContent } from "@/lib/tool-seo-data";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import ContactForm from "@/components/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contact SurelySend - Support & Business Enquiries",
  description:
    "Contact SurelySend about WhatsApp marketing, email campaigns, AI voice calling, planned Instagram integration, free tools or privacy requests.",
  alternates: {
    canonical: "https://surelysend.com/contact",
  },
  openGraph: {
    title: "Contact SurelySend - Support & Business Enquiries",
    description: "Contact SurelySend about WhatsApp marketing, email campaigns, AI voice calling, planned Instagram integration, free tools or privacy requests.",
    url: "https://surelysend.com/contact",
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
    title: "Contact SurelySend - Support & Business Enquiries",
    description: "Contact SurelySend about WhatsApp marketing, email campaigns, AI voice calling, planned Instagram integration, free tools or privacy requests.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <SurelySendHeader />

      <main>
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 lg:pb-20 lg:pt-14">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="mb-10 flex items-center gap-2 text-xs text-slate-500"
          >
            <Link href="/" className="hover:text-emerald-700">
              Home
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <span className="font-medium text-emerald-700">
              Contact Us
            </span>
          </nav>

          {/* Page heading */}
          <header className="max-w-3xl border-b border-slate-200 pb-10">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
              SurelySend / Support
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Contact Us<span className="text-emerald-600">.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
              Have a question about SurelySend, WhatsApp, email marketing, AI voice calling,
              our free tools, or a potential partnership?
              We&apos;d be glad to hear from you.
            </p>
          </header>

          {/* Contact content */}
          <div className="grid gap-12 pt-12 lg:grid-cols-[0.85fr_1.4fr] lg:gap-20">
            {/* Left information */}
            <aside>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-emerald-700">
                Get in touch
              </p>

              <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                Let&apos;s start a conversation.
              </h2>

              <p className="mt-4 text-sm leading-7 text-slate-600">
                Whether you&apos;re exploring our platform or need
                assistance with an existing account, you can
                reach out using the details below.
              </p>

              <div className="mt-9 space-y-7">
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Mail size={20} />
                  </span>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Email Support
                    </h3>

                    <a
                      href="mailto:info@surelysend.com"
                      className="mt-1 inline-flex items-center gap-1 text-sm text-emerald-700 hover:text-emerald-900"
                    >
                      info@surelysend.com
                      <ArrowUpRight size={13} />
                    </a>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      For general questions and business inquiries.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <MessageCircle size={20} />
                  </span>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Product & Technical Support
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      Describe your issue using the contact form
                      and select Technical Support.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <ShieldCheck size={20} />
                  </span>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Privacy & Data Requests
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      For privacy questions, please select
                      Privacy Request in the form.
                    </p>

                    <Link
                      href="/privacy-policy"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                    >
                      Read Privacy Policy
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right form */}
            <section aria-labelledby="contact-form-heading">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_40px_rgba(15,23,42,0.035)] sm:p-9">
                <div className="mb-7 border-b border-slate-100 pb-6">
                  <h2
                    id="contact-form-heading"
                    className="text-xl font-bold tracking-tight text-slate-950"
                  >
                    Send us a message
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    Fill in the details below to compose your inquiry.
                  </p>
                </div>

                <ContactForm />
              </div>
            </section>
          </div>

          {/* Additional help */}
          <div className="mt-14 flex flex-col gap-5 border-t border-slate-200 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Looking for our free online tools?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Explore our calculators and utilities for business
                and everyday tasks.
              </p>
            </div>

            <Link
              href="/tools"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
            >
              Explore Free Tools
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 print:hidden">
          <section className="mx-auto mb-6 max-w-5xl rounded-xl border border-emerald-100 bg-emerald-50 p-5 leading-7 text-slate-700">
            <h2 className="text-lg font-bold text-slate-900">Help us reproduce a problem</h2>
            <p className="mt-2">For a calculator, send the tool URL, non-confidential inputs, the result shown and the result you expected. For a document tool, include file type, approximate size, browser and a description of the error rather than the original confidential file. For campaign issues, describe the channel, status and feature without sending customer contact lists, OTPs, credentials or private call transcripts. For cost queries, review the <Link href="/pricing" className="font-semibold text-emerald-700 underline">pricing page</Link> and identify the relevant provider or charge.</p>
            <p className="mt-2">The form opens your email application; you must send the message there. If no email application is configured, write directly to <a href="mailto:info@surelysend.com" className="font-semibold text-emerald-700 underline">info@surelysend.com</a>.</p>
          </section>
          <ToolSeoContent pageName="SurelySend Support" data={finalToolContent["contact"]} />
        </div>
      </main>

      <SurelySendFooter />
    </div>
  );
}

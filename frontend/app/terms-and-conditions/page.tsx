import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "Terms & Conditions | SurelySend",
  description:
    "Read SurelySend's Terms and Conditions for WhatsApp, email marketing, AI voice campaigns, accounts, free tools and service limitations.",
  alternates: {
    canonical: "https://surelysend.com/terms-and-conditions",
  },
  openGraph: {
    title: "Terms & Conditions | SurelySend",
    description: "Read SurelySend's Terms and Conditions for WhatsApp, email marketing, AI voice campaigns, accounts, free tools and service limitations.",
    url: "https://surelysend.com/terms-and-conditions",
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
    title: "Terms & Conditions | SurelySend",
    description: "Read SurelySend's Terms and Conditions for WhatsApp, email marketing, AI voice campaigns, accounts, free tools and service limitations.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

const sections = [
  {
    id: "acceptance",
    title: "Acceptance of Terms",
    paragraphs: [
      "When you use or access surelysend.com or its related services, you agree to these terms. If you do not agree, do not use our services.",
      "These terms apply to site visitors, registered users, firms and other groups. They cover our website, messaging services and free tools.",
    ],
  },
  {
    id: "services",
    title: "Our Services",
    paragraphs: [
      "SurelySend helps firms manage WhatsApp, email and AI voice campaign workflows, contacts and reports. Live use depends on authorised provider setup and account permissions. We also offer free online tools and calculators.",
      "We may change our features, limits, service access and how our tools work as we develop the site. Some tools may rely on other service providers.",
    ],
  },
  {
    id: "pricing-and-third-party-costs",
    title: "Free Platform & Third-Party Costs",
    paragraphs: [
      "SurelySend does not charge a subscription, platform or campaign management fee for using its own software features and public tools. Where a connected third-party service requires payment, users are responsible for the actual applicable third-party service cost.",
      "When SurelySend collects a payment for a third-party service, the amount is limited to the actual applicable third-party charge, with no additional SurelySend markup. Third-party cost levels and availability depend on the relevant provider, service and usage. Some usage may be covered by a provider’s free allowance.",
      "Review applicable provider terms and charges before enabling live usage. A free SurelySend account does not imply unlimited free third-party messages, email delivery, AI processing or phone calls. Refer to the Pricing page for the distinction between platform and provider charges.",
    ],
  },
  {
    id: "accounts",
    title: "User Accounts & Security",
    paragraphs: [
      "You must give correct details when you sign up. Keep your login details safe and private. You must make sure that all use of your account is authorized.",
      "Tell us through our contact page if you think someone has used your account without your consent. We may limit access when reasonably necessary to protect our site, users or third parties.",
    ],
  },
  {
    id: "messaging",
    title: "Customer Communication & Consent",
    paragraphs: [
      "You must have the appropriate permission before sending messages or emails or placing calls. Follow applicable privacy, marketing, anti-spam and commercial communication requirements.",
      "You must follow the WhatsApp and Meta rules that apply to you. These cover message templates, opt-outs, allowed content and business messages. We cannot promise that messages will reach their target. We cannot promise template approval or continued access to third-party messaging services.",
    ],
  },
  {
    id: "email-and-voice",
    title: "Email Marketing and AI Voice Campaigns",
    paragraphs: [
      "Use authorised senders and recipient lists, accurate sender identification and appropriate opt-out handling. Do not send unsolicited promotional communications or bypass provider restrictions.",
      "For automated calls, use a clear purpose and accurate business identity. Follow applicable permissions, calling restrictions and recording or transcription disclosure requirements. Do not use voice agents to impersonate real people, mislead recipients or request confidential credentials.",
      "AI-generated responses and conversation summaries may contain errors. Review agent instructions and test with authorised participants before enabling live calls. Use human review when important decisions depend on an AI output.",
    ],
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    paragraphs: [
      "Do not use SurelySend to break the law, mislead people, commit fraud, abuse others or act without permission. Do not send unsolicited messages without the required consent. Do not pose as someone else, harass people or try to harm the security of our site or services.",
      "Do not misuse APIs or try to gain access without permission. Do not disrupt other users or upload content that violates their rights or the rights of others. We may look into suspected misuse. We may take action that is proportionate to the issue, such as limiting access.",
    ],
  },
  {
    id: "campaigns",
    title: "Campaigns, Contacts & User Content",
    paragraphs: [
      "You are responsible for the data you share with us. This includes contact lists, campaign content and message templates. You must make sure the data is correct and that you have the right to submit and use it under the law.",
      "You must have the rights and permissions needed to use your data. You must respect requests to opt out. Keep contact records in line with the rules that apply.",
    ],
  },
  {
    id: "tools",
    title: "Free Online Tools",
    paragraphs: [
      "Our free tools and calculators offer general information and help with daily tasks. Results may depend on the data you enter, the assumptions used and how each tool works.",
      "You should check key results yourself. These tools do not replace expert advice on money, tax, law or other matters.",
      "Only process files you are authorised to use. Keep the originals and inspect exports for missing pages, altered dimensions, unreadable text, incorrect values or damaged barcodes before relying on them. The public tools are independent utilities and do not imply endorsement by third-party platforms.",
    ],
  },
  {
    id: "third-party",
    title: "Third-Party Services",
    paragraphs: [
      "Some of our features may rely on other platforms, APIs or technical systems. Their own terms and rules may also apply when you use them.",
      "We are not responsible for decisions made by independent third parties. This includes their rule changes, service outages, account limits and message delivery outcomes.",
    ],
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    paragraphs: [
      "Intellectual property laws protect our website, software, brand, designs and original content. Unless expressly allowed, you must not copy, share or use protected materials for business purposes without permission.",
      "You remain responsible for the content and data you lawfully share with us. These terms do not give SurelySend ownership of your original content.",
    ],
  },
  {
    id: "availability",
    title: "Service Availability & Changes",
    paragraphs: [
      "We try to keep our services working well. We cannot promise that they will always work without faults or breaks. Site upkeep, safety checks, technical faults or issues with other providers may affect access for short periods.",
      "We may change, pause or stop features when reasonably necessary to run or protect our services, meet legal duties or address business needs.",
    ],
  },
  {
    id: "liability",
    title: "Disclaimers & Limitation of Liability",
    paragraphs: [
      "We offer our services and tools as available, subject to the law. We cannot promise business results, campaign success, message delivery or correct calculator results.",
      "Where the law allows, SurelySend is not liable for indirect or consequential losses caused by the use of our services, service outages or the acts of independent third parties. Nothing in these terms excludes liability that cannot lawfully be excluded.",
    ],
  },
  {
    id: "termination",
    title: "Suspension & Termination",
    paragraphs: [
      "We may pause or limit access when needed to deal with suspected rule breaches, safety risks, legal duties or misuse of our site.",
      "You may stop using our services at any time. Use our contact page to ask about your account data or request its removal. These requests are subject to the legal and operational requirements that apply.",
    ],
  },
  {
    id: "updates",
    title: "Changes to These Terms",
    paragraphs: [
      "We may update these terms when our services, business practices or the rules that apply to us change. We will post the new terms on this page.",
      "If the law requires it, we will give extra notice or get your consent before major changes take effect.",
    ],
  },
  {
    id: "contact",
    title: "Contact Us",
    paragraphs: [
      "Have a question about these terms or our services? Please get in touch through our contact page.",
    ],
  },
];

export default function TermsAndConditionsPage() {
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
              Terms & Conditions
            </span>
          </nav>

          {/* Heading */}
          <header className="max-w-3xl border-b border-slate-200 pb-10">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
              SurelySend / Legal
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Terms & Conditions
              <span className="text-emerald-600">.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
              Read these terms before using SurelySend’s WhatsApp, email marketing, AI voice or public online tools.
            </p>
          </header>

          {/* Sidebar + Content */}
          <div className="grid gap-10 pt-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                On this page
              </p>

              <nav aria-label="Terms and conditions sections">
                <ol className="space-y-3">
                  {sections.map((section, index) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="flex items-start gap-3 text-[13px] leading-5 text-slate-500 transition hover:text-emerald-700"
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

            <article className="min-w-0">
              <p className="mb-5 text-sm leading-8 text-slate-600">
                These terms set out your rights and duties. Read them with care before you access or use our site and services.
              </p>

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

              {/* Contact CTA */}
              <div className="mt-10 flex flex-col gap-5 border-l-[3px] border-emerald-500 bg-[#f6fbf8] px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    Have a question?
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Contact our team with questions about these terms.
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

              {/* Related policies */}
              <nav
                aria-label="Related legal policies"
                className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px]"
              >
                <span className="font-semibold text-slate-900">
                  Related policies
                </span>

                <Link href="/privacy-policy" className="text-slate-500 hover:text-emerald-700">
                  Privacy Policy
                </Link>

                <Link href="/cookie-policy" className="text-slate-500 hover:text-emerald-700">
                  Cookie Policy
                </Link>

                <Link href="/disclaimer" className="text-slate-500 hover:text-emerald-700">
                  Disclaimer
                </Link>
              </nav>
            </article>
          </div>
        </div>
      </main>

      <SurelySendFooter />
    </div>
  );
}

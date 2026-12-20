import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "Terms & Conditions | SurelySend",
  description:
    "Read SurelySend's Terms and Conditions for WhatsApp marketing, user accounts, campaigns, free online tools, acceptable use, and service limitations.",
  alternates: {
    canonical: "https://surelysend.com/terms-and-conditions",
  },
};

const sections = [
  {
    id: "acceptance",
    title: "Acceptance of Terms",
    paragraphs: [
      "By accessing or using surelysend.com and its related services, you agree to these Terms and Conditions. If you do not agree with these terms, you should not use the services.",
      "These terms apply to visitors, registered users, businesses, and organizations using SurelySend's website, messaging features, or free online tools.",
    ],
  },
  {
    id: "services",
    title: "Our Services",
    paragraphs: [
      "SurelySend provides software tools intended to help businesses manage WhatsApp messaging, contacts, campaigns, and related communication workflows. The website also offers free online calculators and utilities.",
      "Features, availability, limits, and functionality may change as the platform develops. Certain capabilities may depend on external service providers.",
    ],
  },
  {
    id: "accounts",
    title: "User Accounts & Security",
    paragraphs: [
      "You are responsible for providing accurate registration information, maintaining the confidentiality of your account credentials, and ensuring that activities performed through your account are authorized.",
      "You must notify SurelySend through the contact page if you suspect unauthorized account access. We may restrict access where reasonably necessary to protect the platform, its users, or third parties.",
    ],
  },
  {
    id: "messaging",
    title: "WhatsApp Messaging & Consent",
    paragraphs: [
      "Users are responsible for obtaining appropriate recipient consent before sending messages and for complying with applicable laws, including relevant privacy, marketing, and anti-spam requirements.",
      "You must follow applicable WhatsApp and Meta platform policies, including rules governing message templates, opt-outs, permitted content, and business messaging. SurelySend does not guarantee message delivery, template approval, or continued access to third-party messaging services.",
    ],
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    paragraphs: [
      "You must not use SurelySend for unlawful, deceptive, fraudulent, abusive, or unauthorized activities. Prohibited uses include unsolicited messaging without appropriate consent, impersonation, harassment, and attempts to compromise website or service security.",
      "You must not misuse APIs, attempt unauthorized access, interfere with other users, or upload content that infringes third-party rights. We may investigate suspected misuse and take proportionate action, including restricting access.",
    ],
  },
  {
    id: "campaigns",
    title: "Campaigns, Contacts & User Content",
    paragraphs: [
      "You are responsible for the accuracy, legality, and authorization of contact lists, campaign content, message templates, and other information you upload or submit through the platform.",
      "You must have appropriate rights and permissions to use submitted data. You remain responsible for honoring recipient opt-out requests and maintaining compliant contact records.",
    ],
  },
  {
    id: "tools",
    title: "Free Online Tools",
    paragraphs: [
      "SurelySend's free calculators and utilities are provided for convenience and general informational purposes. Results may depend on assumptions, calculation methods, and information supplied by users.",
      "You should independently verify important results. These tools do not replace professional financial, tax, legal, or other specialist advice.",
    ],
  },
  {
    id: "third-party",
    title: "Third-Party Services",
    paragraphs: [
      "Certain SurelySend features may rely on third-party platforms, APIs, or infrastructure. Your use of those services may also be governed by their separate terms and policies.",
      "We are not responsible for independent third-party decisions, policy changes, service interruptions, account restrictions, or messaging delivery outcomes.",
    ],
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    paragraphs: [
      "The SurelySend website, software, branding, designs, and original content are protected by applicable intellectual property laws. Except where expressly permitted, you may not reproduce, redistribute, or commercially exploit protected materials without authorization.",
      "You retain responsibility for content and data that you lawfully submit to the platform. These terms do not transfer ownership of your original content to SurelySend.",
    ],
  },
  {
    id: "availability",
    title: "Service Availability & Changes",
    paragraphs: [
      "We aim to maintain reliable services but do not guarantee uninterrupted or error-free operation. Maintenance, security measures, technical failures, or third-party issues may temporarily affect availability.",
      "We may modify, suspend, or discontinue features when reasonably necessary for operational, security, legal, or business reasons.",
    ],
  },
  {
    id: "liability",
    title: "Disclaimers & Limitation of Liability",
    paragraphs: [
      "Services and informational tools are provided on an as-available basis, subject to applicable law. We do not guarantee particular business outcomes, campaign performance, message delivery, or calculator accuracy.",
      "To the extent permitted by applicable law, SurelySend disclaims liability for indirect or consequential losses arising from use of the services, service interruptions, or independent third-party actions. Nothing in these terms excludes liability that cannot lawfully be excluded.",
    ],
  },
  {
    id: "termination",
    title: "Suspension & Termination",
    paragraphs: [
      "We may suspend or restrict access where necessary to address suspected violations, security risks, legal obligations, or misuse of the platform.",
      "Users may stop using the service at any time. Requests concerning account information or deletion can be submitted through the contact page, subject to applicable legal and operational requirements.",
    ],
  },
  {
    id: "updates",
    title: "Changes to These Terms",
    paragraphs: [
      "We may revise these Terms and Conditions to reflect changes in our services, business practices, or applicable requirements. Updated terms will be published on this page.",
      "Where required by applicable law, we will provide additional notice or obtain consent before material changes take effect.",
    ],
  },
  {
    id: "contact",
    title: "Contact Us",
    paragraphs: [
      "If you have questions about these Terms and Conditions or your use of SurelySend, please contact our team using the contact page.",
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
              Please review the terms governing access to SurelySend,
              our WhatsApp marketing platform, and free online tools.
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
                These Terms and Conditions describe the rights and
                responsibilities associated with using SurelySend.
                Please read them carefully before accessing or using
                the website and its services.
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
                    Need clarification?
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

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
      "By accessing or using surelysend.com and its related services, you agree to these Terms and Conditions. If you do not agree, you should not use our services.",
      "These terms apply to visitors, registered users, businesses and organizations that use our website, messaging features or free online tools.",
    ],
  },
  {
    id: "services",
    title: "Our Services",
    paragraphs: [
      "SurelySend offers software to help businesses manage WhatsApp messages, contacts, campaigns and related tasks. We also offer free online calculators and tools.",
      "Our features, limits, availability and how the tools work may change as we develop the platform. Some features may depend on other service providers.",
    ],
  },
  {
    id: "accounts",
    title: "User Accounts & Security",
    paragraphs: [
      "You must provide correct details when you sign up. You are responsible for keeping your account login details private. You must also make sure that all activity through your account is authorized.",
      "If you suspect unauthorized access to your account, you must notify us through our contact page. We may limit access when reasonably necessary to protect the platform, its users or third parties.",
    ],
  },
  {
    id: "messaging",
    title: "WhatsApp Messaging & Consent",
    paragraphs: [
      "You must get the required consent from recipients before sending messages. You must follow applicable laws, including privacy, marketing and anti-spam rules.",
      "You must follow applicable WhatsApp and Meta policies. These include rules for message templates, opt-outs, permitted content and business messaging. SurelySend does not guarantee message delivery, template approval or continued access to third-party messaging services.",
    ],
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    paragraphs: [
      "You must not use SurelySend for illegal, misleading, fraudulent, abusive or unauthorized activities. This includes sending unwanted messages without proper consent, pretending to be someone else, harassment and attempts to harm website or service security.",
      "You must not misuse APIs, try to gain unauthorized access or interfere with other users. You must not upload content that violates the rights of others. We may investigate suspected misuse and take proportionate action, including limiting access.",
    ],
  },
  {
    id: "campaigns",
    title: "Campaigns, Contacts & User Content",
    paragraphs: [
      "You are responsible for the accuracy and lawful use of contact lists, campaign content, message templates and other data you upload or submit. You must also have authorization to submit this information.",
      "You must have the proper rights and permissions to use the data you submit. You remain responsible for honoring opt-out requests and keeping contact records that comply with applicable rules.",
    ],
  },
  {
    id: "tools",
    title: "Free Online Tools",
    paragraphs: [
      "SurelySend offers free calculators and tools for general information and everyday use. Results may depend on the assumptions used, how the tools work out the results and the details you enter.",
      "You should check important results independently. These tools do not replace professional financial, tax, legal or other specialist advice.",
    ],
  },
  {
    id: "third-party",
    title: "Third-Party Services",
    paragraphs: [
      "Some SurelySend features may depend on other platforms, APIs or technical systems. Your use of those services may also be subject to their own terms and policies.",
      "We are not responsible for independent third-party decisions, policy changes, service interruptions, account restrictions or message delivery outcomes.",
    ],
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    paragraphs: [
      "Applicable intellectual property laws protect the SurelySend website, software, branding, designs and original content. Unless expressly permitted, you must not copy, distribute or use protected materials for commercial purposes without authorization.",
      "You remain responsible for the content and data you lawfully submit to our platform. These terms do not transfer ownership of your original content to SurelySend.",
    ],
  },
  {
    id: "availability",
    title: "Service Availability & Changes",
    paragraphs: [
      "We aim to keep our services reliable. However, we do not guarantee that they will always work without errors or interruptions. Maintenance, security measures, technical failures or third-party issues may affect access for short periods.",
      "We may change, suspend or stop features when reasonably necessary for operational, security, legal or business reasons.",
    ],
  },
  {
    id: "liability",
    title: "Disclaimers & Limitation of Liability",
    paragraphs: [
      "We provide our services and information tools on an as-available basis, subject to applicable law. We do not guarantee specific business results, campaign performance, message delivery or calculator accuracy.",
      "To the extent permitted by applicable law, SurelySend disclaims liability for indirect or consequential losses arising from use of our services, service interruptions or independent third-party actions. Nothing in these terms excludes liability that cannot lawfully be excluded.",
    ],
  },
  {
    id: "termination",
    title: "Suspension & Termination",
    paragraphs: [
      "We may suspend or limit access when necessary to address suspected rule violations, security risks, legal obligations or misuse of our platform.",
      "You may stop using our services at any time. You can use our contact page to submit requests about account information or deletion. These requests are subject to applicable legal and operational requirements.",
    ],
  },
  {
    id: "updates",
    title: "Changes to These Terms",
    paragraphs: [
      "We may update these Terms and Conditions when our services, business practices or applicable requirements change. We will post the updated terms on this page.",
      "Where applicable law requires it, we will provide extra notice or obtain consent before material changes take effect.",
    ],
  },
  {
    id: "contact",
    title: "Contact Us",
    paragraphs: [
      "Have questions about these Terms and Conditions or your use of SurelySend? Please contact our team through our contact page.",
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
              Please read these terms before using SurelySend, our WhatsApp marketing platform or our free online tools.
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
                These Terms and Conditions explain your rights and duties when using SurelySend. Please read them carefully before you access or use our website and services.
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

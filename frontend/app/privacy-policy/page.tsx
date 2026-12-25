import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Protection | SurelySend",
  description:
    "Learn how SurelySend handles personal information, WhatsApp messaging data, contacts, campaigns, cookies, analytics, and privacy rights.",
  alternates: {
    canonical: "https://surelysend.com/privacy-policy",
  },
};

const sections = [
  {
    id: "introduction",
    title: "Introduction",
    paragraphs: [
      "SurelySend respects the privacy of individuals who visit our website or use our services. This Privacy Policy explains the categories of information that may be collected, how that information may be used, and the choices available to users.",
      "This policy applies to surelysend.com, its business messaging features, campaign management tools, and free online utilities, unless a separate privacy notice applies.",
    ],
  },
  {
    id: "information-collected",
    title: "Information We Collect",
    paragraphs: [
      "Depending on the services you use, information may include account registration details, business or organization information, contact details, and information submitted through forms or support requests.",
      "When businesses use messaging or campaign features, the platform may process contact lists, recipient identifiers, message templates, campaign records, message content, delivery statuses, and related operational data.",
      "Technical information may include IP addresses, browser characteristics, device information, usage events, and diagnostic records where collected by the website or its service providers.",
    ],
  },
  {
    id: "how-we-use-information",
    title: "How We Use Information",
    paragraphs: [
      "Information may be used to provide and maintain services, authenticate users, manage business messaging workflows, process campaign activity, provide customer support, and protect the security of the platform.",
      "We may also use relevant information to investigate errors, improve performance, prevent misuse, meet legal obligations, and understand website usage where analytics technologies are enabled.",
    ],
  },
  {
    id: "whatsapp-data",
    title: "WhatsApp Messaging & Contact Data",
    paragraphs: [
      "SurelySend provides tools intended to support business messaging through WhatsApp-related integrations. Businesses using these tools are responsible for ensuring they have appropriate authorization and recipient consent before uploading contact information or sending messages.",
      "Messaging data may be processed to support message delivery, conversation history, campaign reporting, opt-out handling, and related functions. Applicable WhatsApp and Meta policies may also govern the use of these integrations.",
      "Businesses should avoid uploading sensitive personal information unless necessary, authorized, and supported by appropriate safeguards.",
    ],
  },
  {
    id: "cookies",
    title: "Cookies & Similar Technologies",
    paragraphs: [
      "SurelySend may use cookies and similar technologies for essential website functionality, authentication, security, preferences, analytics, and advertising where applicable.",
      "Some technologies may be operated by third-party providers. For more details about cookie categories and available browser controls, please review our Cookie Policy.",
    ],
  },
  {
    id: "analytics-advertising",
    title: "Analytics & Advertising",
    paragraphs: [
      "Where enabled, analytics services may help us understand how visitors use the website and identify opportunities to improve content and performance.",
      "SurelySend may display advertisements through providers such as Google AdSense. Advertising technologies may use cookies or similar identifiers for ad delivery, measurement, and personalization, subject to applicable consent requirements and provider settings.",
      "Third-party advertising providers may process information under their own privacy policies.",
    ],
  },
  {
    id: "sharing",
    title: "Information Sharing",
    paragraphs: [
      "Information may be shared with service providers when reasonably necessary to operate the platform, such as hosting providers, messaging integrations, infrastructure services, analytics providers, and support tools.",
      "Information may also be disclosed where required by applicable law, lawful requests, or where reasonably necessary to protect rights, security, and service integrity.",
      "We do not describe business contact information as publicly available merely because it has been uploaded to the platform.",
    ],
  },
  {
    id: "security",
    title: "Data Security",
    paragraphs: [
      "We aim to apply reasonable technical and organizational safeguards appropriate to the nature of the information processed. Such measures may include access restrictions, authentication controls, and secure communication methods.",
      "No online service can guarantee absolute security. Users should maintain strong account credentials and promptly report suspected unauthorized access.",
    ],
  },
  {
    id: "retention",
    title: "Data Retention",
    paragraphs: [
      "Information may be retained for as long as reasonably necessary to provide services, support legitimate operational requirements, resolve disputes, prevent misuse, or comply with applicable legal obligations.",
      "Retention periods may differ depending on the type of information, the services used, and relevant legal or contractual requirements.",
    ],
  },
  {
    id: "rights",
    title: "Your Privacy Rights",
    paragraphs: [
      "Depending on applicable law, you may have rights to request access to, correction of, or deletion of certain personal information, or to raise concerns about its processing.",
      "Requests may be submitted through our contact page. We may need to verify identity and assess applicable legal or operational requirements before fulfilling a request.",
    ],
  },
  {
    id: "international-processing",
    title: "International Data Processing",
    paragraphs: [
      "Some service providers or technical infrastructure used by SurelySend may operate in different jurisdictions. Where personal information is processed across borders, applicable legal requirements and relevant safeguards should be considered.",
    ],
  },
  {
    id: "children",
    title: "Children's Privacy",
    paragraphs: [
      "SurelySend is intended primarily for business and general utility use and is not designed to knowingly collect personal information directly from children through business account registration.",
      "If you believe a child has provided personal information inappropriately, please contact us so the matter can be reviewed.",
    ],
  },
  {
    id: "updates",
    title: "Changes to This Policy",
    paragraphs: [
      "We may update this Privacy Policy to reflect changes in our services, technologies, business practices, or legal requirements. Updated versions will be published on this page.",
      "Where applicable law requires additional notice or consent for material changes, we will take appropriate steps.",
    ],
  },
  {
    id: "contact",
    title: "Contact Us",
    paragraphs: [
      "If you have questions about this Privacy Policy, the handling of personal information, or privacy-related requests, please contact SurelySend using our contact page.",
    ],
  },
];

export default function PrivacyPolicyPage() {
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
              Privacy Policy
            </span>
          </nav>

          {/* Page heading */}
          <header className="max-w-3xl border-b border-slate-200 pb-10">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
              SurelySend / Legal
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Privacy Policy
              <span className="text-emerald-600">.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
              Understand how SurelySend handles information,
              supports business messaging, and approaches
              privacy across our platform and free online tools.
            </p>
          </header>

          {/* Sidebar and policy content */}
          <div className="grid gap-10 pt-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                On this page
              </p>

              <nav aria-label="Privacy policy sections">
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
                This Privacy Policy describes how personal and
                operational information may be handled when
                individuals and businesses use SurelySend.
                Please review it alongside our Cookie Policy
                and Terms & Conditions.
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

                      {section.id === "cookies" && (
                        <Link
                          href="/cookie-policy"
                          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                        >
                          Read Cookie Policy
                          <ArrowRight size={15} />
                        </Link>
                      )}
                    </div>
                  </div>
                </section>
              ))}

              {/* Contact CTA */}
              <div className="mt-10 flex flex-col gap-5 border-l-[3px] border-emerald-500 bg-[#f6fbf8] px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    Questions about your privacy?
                  </h2>

                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Contact our team about privacy requests
                    or information handling.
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

                <Link
                  href="/terms-and-conditions"
                  className="text-slate-500 hover:text-emerald-700"
                >
                  Terms & Conditions
                </Link>

                <Link
                  href="/cookie-policy"
                  className="text-slate-500 hover:text-emerald-700"
                >
                  Cookie Policy
                </Link>

                <Link
                  href="/disclaimer"
                  className="text-slate-500 hover:text-emerald-700"
                >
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

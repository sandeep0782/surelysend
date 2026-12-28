import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Protection | SurelySend",
  description:
    "Learn how SurelySend approaches contact, WhatsApp, email and AI voice campaign data, public tools, cookies and privacy requests.",
  alternates: {
    canonical: "https://surelysend.com/privacy-policy",
  },
  openGraph: {
    title: "Privacy Policy & Data Protection | SurelySend",
    description: "Learn how SurelySend approaches contact, WhatsApp, email and AI voice campaign data, public tools, cookies and privacy requests.",
    url: "https://surelysend.com/privacy-policy",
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
    title: "Privacy Policy & Data Protection | SurelySend",
    description: "Learn how SurelySend approaches contact, WhatsApp, email and AI voice campaign data, public tools, cookies and privacy requests.",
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
    id: "introduction",
    title: "Introduction",
    paragraphs: [
      "SurelySend respects your privacy when you visit our website or use our services. This policy explains what information we may collect, how we may use it and what choices you have.",
      "This policy covers surelysend.com, our WhatsApp, email and AI voice campaign features and free online tools, unless a separate privacy notice applies.",
    ],
  },
  {
    id: "information-collected",
    title: "Information We Collect",
    paragraphs: [
      "The information we may collect depends on the services you use. It may include account sign-up details, business or organization details, contact details and information you share through forms or support requests.",
      "When businesses use our messaging or campaign tools, we may process contact lists, recipient IDs, message templates and campaign records. We may also process message content, delivery status and related service data.",
      "Our website or service providers may collect technical data. This may include IP addresses, browser and device details, usage records and records that help diagnose problems.",
    ],
  },
  {
    id: "how-we-use-information",
    title: "How We Use Information",
    paragraphs: [
      "We may use information to provide and maintain our services, verify users and keep the platform safe. We may also use it to manage messages, email campaigns, voice calls, conversation analysis, reports and customer support.",
      "We may use relevant information to find and fix errors, improve performance, prevent misuse and meet legal duties. When analytics tools are enabled, we may also use it to understand how people use our website.",
    ],
  },
  {
    id: "public-tools",
    title: "Public Calculators and File Utilities",
    paragraphs: [
      "Many public tools perform calculations or process selected PDF and image files in your browser. This does not prevent ordinary website requests or technical data collection by the site or enabled services.",
      "The contact form prepares an email in your email application instead of automatically submitting a support ticket. If you send that email, its content and reply address are used to respond. Avoid sending passwords, private documents or other people's personal information in an initial support request.",
    ],
  },
  {
    id: "whatsapp-data",
    title: "WhatsApp Messaging & Contact Data",
    paragraphs: [
      "SurelySend offers tools that support business messaging through WhatsApp integrations. Businesses must have the right authorization and recipient consent before they upload contacts or send messages.",
      "We may process messaging data to support message delivery, chat history, campaign reports, opt-out requests and related features. Applicable WhatsApp and Meta policies may also govern the use of these tools.",
      "Businesses should avoid uploading sensitive personal information unless it is needed, authorized and protected by suitable safeguards.",
    ],
  },
  {
    id: "email-campaigns",
    title: "Email Campaign Data",
    paragraphs: [
      "When an organisation configures and uses email marketing, information may include sender details, recipient addresses, templates, campaign content, run records and delivery or engagement events returned by connected email services. Reports may reflect opens, clicks, replies or bounces where supported.",
      "Organisations must ensure they have appropriate authority to use recipient information and honour applicable opt-out requests. Avoid including sensitive information in email templates or campaign lists unless necessary and properly authorised.",
    ],
  },
  {
    id: "voice-campaigns",
    title: "AI Voice and Telephone Campaign Data",
    paragraphs: [
      "When voice features are used, information may include phone numbers, agent configuration, call status, time and duration, conversation content, speech or audio processed by a connected provider, transcripts, and generated summaries or outcomes where enabled.",
      "Depending on configuration, connected AI and telephony services may process conversation information to deliver the call or analyse it. Users should disclose the automated nature of calls and any applicable recording or transcription practices, obtain necessary permissions and avoid collecting unnecessary sensitive information.",
      "AI-generated summaries and outcomes can be incomplete or inaccurate. Review them against authorised source records before making decisions about a person. Planned Instagram integration is not described as an active data-processing channel; relevant notices should be updated before it is introduced.",
    ],
  },
  {
    id: "cookies",
    title: "Cookies & Similar Technologies",
    paragraphs: [
      "SurelySend may use cookies and similar technologies to help the website work, verify users and keep the site safe. They may also support user choices, analytics and ads where applicable.",
      "Other service providers may operate some of these technologies. Read our Cookie Policy to learn about cookie types and available browser controls.",
    ],
  },
  {
    id: "analytics-advertising",
    title: "Analytics & Advertising",
    paragraphs: [
      "When enabled, analytics tools may help us see how people use our website. They may also help us find ways to improve our content and site performance.",
      "SurelySend may show ads through providers such as Google AdSense. These services may use cookies or similar identifiers to show ads, measure results and tailor ads to users. Their use depends on applicable consent rules and provider settings.",
      "If Google advertising is enabled, Google and other advertising partners may use cookies, web beacons, IP addresses and other identifiers to serve and measure ads. Google may use advertising cookies to personalise ads based on visits to this and other sites, subject to consent and applicable settings.",
      "You can manage personalised advertising through Google's ad settings. Where required, an appropriate consent mechanism must be used before relevant advertising storage or processing. Third-party providers handle information under their own policies.",
    ],
  },
  {
    id: "sharing",
    title: "Information Sharing",
    paragraphs: [
      "We may share information with service providers when reasonably necessary to run our platform. These may include web hosting, messaging, email delivery, telephony, AI processing, technical services, analytics and support providers.",
      "We may also share information when required by applicable law or lawful requests. We may share it when reasonably necessary to protect rights, security and the proper operation of our services.",
      "We do not treat business contact details as publicly available simply because someone uploads them to our platform.",
    ],
  },
  {
    id: "security",
    title: "Data Security",
    paragraphs: [
      "We aim to use reasonable technical and organizational safeguards suited to the information we process. These may include limits on access, login controls and secure ways to share data.",
      "No online service can guarantee complete security. Users should keep their account login details strong and report suspected unauthorized access promptly.",
    ],
  },
  {
    id: "retention",
    title: "Data Retention",
    paragraphs: [
      "We may keep information for as long as reasonably necessary to provide our services and meet legitimate business needs. We may also keep it to settle disputes, prevent misuse or meet applicable legal duties.",
      "How long we keep information may depend on the type of data, the services used and relevant legal or contract requirements.",
    ],
  },
  {
    id: "rights",
    title: "Your Privacy Rights",
    paragraphs: [
      "Depending on applicable law, you may have the right to ask for access to certain personal information. You may also have the right to ask us to correct or delete it, or raise concerns about how it is used.",
      "You can send requests through our contact page. Before we act on a request, we may need to check your identity and review applicable legal or operational requirements.",
    ],
  },
  {
    id: "international-processing",
    title: "International Data Processing",
    paragraphs: [
      "Some service providers or technical systems we use may operate in different legal jurisdictions. When personal information is processed across borders, applicable legal rules and relevant safeguards should be considered.",
    ],
  },
  {
    id: "children",
    title: "Children's Privacy",
    paragraphs: [
      "SurelySend is mainly designed for businesses and general online tool use. It is not designed to knowingly collect personal information directly from children through business account sign-up.",
      "If you believe a child has shared personal information in an inappropriate way, please contact us so we can review the matter.",
    ],
  },
  {
    id: "updates",
    title: "Changes to This Policy",
    paragraphs: [
      "We may update this Privacy Policy when our services, technology, business practices or legal requirements change. We will post updated versions on this page.",
      "If applicable law requires extra notice or consent for important changes, we will take the appropriate steps.",
    ],
  },
  {
    id: "contact",
    title: "Contact Us",
    paragraphs: [
      "Have questions about this Privacy Policy or how we handle personal information? Please use our contact page to ask questions or submit privacy requests.",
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
              Learn how SurelySend handles your information and supports business messaging. Find out how we approach privacy across our platform and free online tools.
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
                This Privacy Policy explains how we may handle personal and business service information when people and businesses use SurelySend. Please also read our Cookie Policy and Terms & Conditions.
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

                      {section.id === "analytics-advertising" && (
                        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-600">
                          <li><a className="font-medium text-emerald-700 underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses information from sites or apps that use its services</a></li>
                          <li><a className="font-medium text-emerald-700 underline" href="https://myadcenter.google.com/" target="_blank" rel="noopener noreferrer">Google personalised advertising settings</a></li>
                        </ul>
                      )}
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
                    Contact our team with privacy requests or questions about how we handle your information.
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

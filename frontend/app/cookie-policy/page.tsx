import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

export const metadata: Metadata = {
  title: "Cookie Policy & Cookie Usage | SurelySend",
  description:
    "Learn how SurelySend uses cookies and similar technologies for website functionality, analytics, advertising, and user preferences.",
  alternates: {
    canonical: "https://surelysend.com/cookie-policy",
  },
  openGraph: {
    title: "Cookie Policy & Cookie Usage | SurelySend",
    description: "Learn how SurelySend uses cookies and similar technologies for website functionality, analytics, advertising, and user preferences.",
    url: "https://surelysend.com/cookie-policy",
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
    title: "Cookie Policy & Cookie Usage | SurelySend",
    description: "Learn how SurelySend uses cookies and similar technologies for website functionality, analytics, advertising, and user preferences.",
    images: [
      {
        url: "https://surelysend.com/surelysend-social.png",
        alt: "SurelySend logo",
      },
    ],
  },
};

const sections = [
  { id: "overview", title: "Overview" },
  { id: "what-are-cookies", title: "What Are Cookies?" },
  { id: "cookie-categories", title: "Types of Cookies" },
  { id: "third-party-cookies", title: "Third-Party Cookies" },
  { id: "cookie-choices", title: "Managing Your Choices" },
  { id: "updates", title: "Policy Updates" },
  { id: "contact", title: "Contact Us" },
];

const cookieCategories = [
  {
    category: "Essential",
    purpose:
      "Help you log in, stay signed in and use the website safely.",
    examples: "Login and session cookies",
  },
  {
    category: "Preferences",
    purpose:
      "Remember your choices and settings when this feature is enabled.",
    examples: "Language or display preferences",
  },
  {
    category: "Analytics",
    purpose:
      "Help us see how people use our website and how well its pages work.",
    examples: "Google Analytics, where enabled",
  },
  {
    category: "Advertising",
    purpose:
      "May help show ads, measure their results and tailor them to users. This depends on the relevant settings and consent.",
    examples: "Google advertising technologies, where active",
  },
];

export default function CookiePolicyPage() {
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
              Cookie Policy
            </span>
          </nav>

          {/* Page heading */}
          <header className="max-w-3xl border-b border-slate-200 pb-10">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.17em] text-emerald-700">
              SurelySend / Legal
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Cookie Policy<span className="text-emerald-600">.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">
              Learn how SurelySend may use cookies and similar tools. Find out how to manage your choices.
            </p>
          </header>

          <div className="grid gap-10 pt-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
            {/* Sticky navigation */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                On this page
              </p>

              <nav aria-label="Cookie policy sections">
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

            {/* Main policy content */}
            <article className="min-w-0">
              <section
                id="overview"
                className="scroll-mt-28 border-b border-slate-200 pb-8"
              >
                <SectionTitle number="01" title="Overview" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  SurelySend may use cookies and similar tools to help the website work and stay safe. They may also help us understand how people use the site and support ads where applicable.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  This policy explains why these tools may be used. The cookies we use may depend on the services you access and which third-party services are active.
                </p>
              </section>

              <section
                id="what-are-cookies"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="02" title="What Are Cookies?" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Cookies are small pieces of data that websites may save in your browser. They can help recognize your session and remember your choices. They can also help keep the site safe or measure how people use it.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Other tools, such as local storage and tracking pixels, may do similar jobs. SurelySend runs some of these tools. Other service providers run the rest.
                </p>
              </section>

              <section
                id="cookie-categories"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="03" title="Types of Cookies" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  The table below shows the types of tools that may be used on our site. Not every type is active for every visitor.
                </p>

                <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                    <thead className="bg-[#f4faf6] text-slate-900">
                      <tr>
                        <th scope="col" className="px-5 py-4 font-semibold">
                          Category
                        </th>
                        <th scope="col" className="px-5 py-4 font-semibold">
                          Purpose
                        </th>
                        <th scope="col" className="px-5 py-4 font-semibold">
                          Examples
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {cookieCategories.map((item) => (
                        <tr
                          key={item.category}
                          className="border-t border-slate-200"
                        >
                          <th
                            scope="row"
                            className="px-5 py-4 align-top font-semibold text-emerald-700"
                          >
                            {item.category}
                          </th>
                          <td className="px-5 py-4 align-top leading-6 text-slate-600">
                            {item.purpose}
                          </td>
                          <td className="px-5 py-4 align-top leading-6 text-slate-500">
                            {item.examples}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section
                id="third-party-cookies"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="04" title="Third-Party Cookies" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Some features may use services from other companies. When enabled, tools such as Google Analytics may help measure visits and how people use the site.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  If advertising is enabled, Google AdSense and its advertising partners may use cookies, web beacons, IP addresses or similar identifiers to deliver and measure ads and, where permitted, personalise them. Third-party providers have their own privacy and cookie policies.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  For more information, review{" "}
                  <a
                    href="https://policies.google.com/technologies/cookies"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900"
                  >
                    Google&apos;s cookie information
                  </a> and{" "}<a href="https://myadcenter.google.com/" target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline">My Ad Center</a>.
                </p>
              </section>

              <section
                id="cookie-choices"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="05" title="Managing Your Choices" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Most browsers let you view, block or delete cookies in their privacy settings. You can also change some ad choices in the relevant ad provider&apos;s settings.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Blocking essential cookies may affect your login or other site features. Browser settings may not stop all forms of data collection. If an advertising consent interface is available for your visit, use it to review or change applicable consent choices. You can also manage Google ad preferences in My Ad Center.
                </p>
              </section>

              <section
                id="updates"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="06" title="Policy Updates" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  We may update this Cookie Policy when our website, tools, legal rules or third-party services change. We will post the latest version on this page.
                </p>
              </section>

              <section
                id="contact"
                className="scroll-mt-28 py-8"
              >
                <SectionTitle number="07" title="Contact Us" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Have questions about cookies or privacy on SurelySend? Please use our contact page to get in touch.
                </p>

                <Link
                  href="/contact"
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                >
                  Contact SurelySend
                  <ArrowRight size={16} />
                </Link>
              </section>

              {/* Related policies */}
              <nav
                aria-label="Related legal policies"
                className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-200 pt-6 text-[13px]"
              >
                <span className="font-semibold text-slate-900">
                  Related policies
                </span>

                <Link
                  href="/privacy-policy"
                  className="text-slate-500 hover:text-emerald-700"
                >
                  Privacy Policy
                </Link>

                <Link
                  href="/terms-and-conditions"
                  className="text-slate-500 hover:text-emerald-700"
                >
                  Terms & Conditions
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

function SectionTitle({
  number,
  title,
}: {
  number: string;
  title: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <span className="pt-1 text-xs font-bold tracking-widest text-emerald-600">
        {number}
      </span>

      <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-[22px]">
        {title}
      </h2>
    </div>
  );
}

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
      "Support core website functions such as authentication, security, and session management.",
    examples: "Login and session cookies",
  },
  {
    category: "Preferences",
    purpose:
      "Remember settings and choices where preference-saving features are enabled.",
    examples: "Language or display preferences",
  },
  {
    category: "Analytics",
    purpose:
      "Help understand website usage, page performance, and visitor interactions.",
    examples: "Google Analytics, where enabled",
  },
  {
    category: "Advertising",
    purpose:
      "May support advertising delivery, measurement, and personalization, depending on applicable settings and consent.",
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
              Understand how cookies and similar technologies may be
              used on SurelySend, and how you can manage your choices.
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
                  SurelySend may use cookies and similar technologies
                  to support website functionality, maintain security,
                  understand website usage, and support advertising
                  where applicable.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  This policy explains the general purposes of these
                  technologies. The cookies actually used may vary
                  depending on the services you access and the
                  third-party integrations that are active.
                </p>
              </section>

              <section
                id="what-are-cookies"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="02" title="What Are Cookies?" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Cookies are small pieces of data that websites may
                  store in your browser. They can help recognize a
                  session, remember preferences, support security,
                  or measure how a website is used.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Similar technologies, such as local storage and
                  tracking pixels, may perform related functions.
                  Some are operated by SurelySend and others by
                  third-party providers.
                </p>
              </section>

              <section
                id="cookie-categories"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="03" title="Types of Cookies" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  The following categories describe technologies
                  that may be relevant to the website. They do
                  not necessarily indicate that every category
                  is active for every visitor.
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
                  Some features may rely on external providers.
                  If enabled, analytics services such as Google
                  Analytics may use technologies to help measure
                  website traffic and usage.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Advertising services such as Google AdSense may
                  also use cookies or similar technologies,
                  subject to their configurations and applicable
                  consent requirements. Third-party providers
                  maintain their own privacy and cookie policies.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  For more information, review{" "}
                  <a
                    href="https://policies.google.com/technologies/cookies"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900"
                  >
                    Google's cookie information
                  </a>.
                </p>
              </section>

              <section
                id="cookie-choices"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="05" title="Managing Your Choices" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Most browsers allow you to view, block, or delete
                  cookies through their privacy settings. You can
                  also control certain advertising preferences
                  through the relevant provider's settings.
                </p>

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  Blocking essential cookies may affect login
                  sessions or other website functionality.
                  Browser controls do not necessarily prevent
                  all forms of data collection.
                </p>
              </section>

              <section
                id="updates"
                className="scroll-mt-28 border-b border-slate-200 py-8"
              >
                <SectionTitle number="06" title="Policy Updates" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  We may update this Cookie Policy to reflect
                  changes in website functionality, technologies,
                  legal requirements, or third-party services.
                  The latest version will be published on this page.
                </p>
              </section>

              <section
                id="contact"
                className="scroll-mt-28 py-8"
              >
                <SectionTitle number="07" title="Contact Us" />

                <p className="mt-4 text-sm leading-8 text-slate-600">
                  If you have questions about cookies or privacy
                  practices on SurelySend, please contact us
                  through our contact page.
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

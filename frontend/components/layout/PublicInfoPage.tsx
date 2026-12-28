import Link from "next/link";
import type { ReactNode } from "react";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";

type Section = {
  heading: string;
  body: string;
};

type Props = {
  eyebrow: string;
  title: string;
  description: string;
  intro: string;
  sections: Section[];
  children?: ReactNode;
};

export default function PublicInfoPage({
  eyebrow,
  title,
  description,
  intro,
  sections,
  children,
}: Props) {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased">
      <SurelySendHeader />

      <main>
        <section className="relative overflow-hidden border-b border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50">
          <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-emerald-200/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-36 -left-24 h-80 w-80 rounded-full bg-teal-200/40 blur-3xl" />

          <div className="relative mx-auto max-w-5xl px-5 py-20 text-center sm:px-8 sm:py-28">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
            >
              <span aria-hidden="true">←</span> Back to Home
            </Link>

            <div className="mt-9">
              <span className="inline-flex rounded-full border border-emerald-200 bg-white px-5 py-2 text-xs font-bold tracking-[0.16em] text-emerald-700 shadow-sm">
                {eyebrow}
              </span>
            </div>

            <h1 className="mx-auto mt-7 max-w-4xl text-4xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              {title}
            </h1>

            <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
              {description}
            </p>
          </div>
        </section>

        <section className="bg-white px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-5xl">
            <div className="mb-12 rounded-3xl border border-emerald-100 bg-emerald-50/60 p-7 sm:p-10">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-xl font-bold text-white">
                S
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Welcome to SurelySend
              </h2>
              <p className="mt-4 max-w-3xl text-base leading-8 text-slate-600">
                {intro}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {sections.map((section, index) => (
                <article
                  key={section.heading}
                  className="group rounded-3xl border border-slate-200 bg-white p-7 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-lg sm:p-9"
                >
                  <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-sm font-extrabold text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    {String(index + 1).padStart(2, "0")}
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {section.heading}
                  </h2>
                  <p className="mt-4 text-sm leading-8 text-slate-600 sm:text-base">
                    {section.body}
                  </p>
                </article>
              ))}
            </div>

            {children}
          </div>
        </section>

        <section className="bg-slate-950 px-5 py-16 text-white sm:px-8">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                EXPLORE MORE
              </p>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                Discover what SurelySend offers
              </h2>
              <p className="mt-3 max-w-xl leading-7 text-slate-400">
                Explore our WhatsApp, email and AI voice platform and collection of free online tools.
              </p>
            </div>
            <Link
              href="/tools"
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-500 px-8 py-4 text-sm font-bold text-white transition hover:bg-emerald-600"
            >
              Explore Free Tools <span className="ml-3">→</span>
            </Link>
          </div>
        </section>
      </main>

      <SurelySendFooter />
    </div>
  );
}

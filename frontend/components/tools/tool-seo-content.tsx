import Link from "next/link";

export type ToolContentSection = {
  heading: string;
  paragraphs?: string[];
  steps?: string[];
  formulas?: string[];
};

export type ToolSeoContentData = {
  sections: ToolContentSection[];
  faqs?: {
    question: string;
    answer: string;
  }[];
  relatedTools?: {
    name: string;
    href: string;
    description: string;
  }[];
};

export default function ToolSeoContent({
  data,
  pageName,
}: {
  data: ToolSeoContentData;
  pageName: string;
}) {
  return (
    <article className="mx-auto mt-8 max-w-5xl space-y-6 text-slate-700">
      {data.sections.map((section) => (
        <section
          key={section.heading}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <h2 className="mb-4 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {section.heading}
          </h2>

          {section.paragraphs?.map((paragraph, index) => (
            <p
              key={index}
              className="mb-3 text-sm leading-7 last:mb-0 sm:text-base"
            >
              {paragraph}
            </p>
          ))}

          {section.steps && (
            <ol className="my-4 list-decimal space-y-3 pl-5 text-sm leading-7 sm:text-base">
              {section.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          )}

          {section.formulas && (
            <div className="mt-4 space-y-2 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              {section.formulas.map((formula, index) => (
                <p
                  key={index}
                  className="break-words text-sm font-semibold leading-6 text-emerald-900"
                >
                  {formula}
                </p>
              ))}
            </div>
          )}
        </section>
      ))}

      {!!data.faqs?.length && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="mb-5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {pageName} FAQs
          </h2>

          <div className="divide-y divide-slate-200">
            {data.faqs.map((faq) => (
              <details key={faq.question} className="group py-4">
                <summary className="cursor-pointer font-semibold text-slate-900">
                  {faq.question}
                </summary>
                <p className="mt-3 text-sm leading-7 text-slate-600 sm:text-base">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {!!data.relatedTools?.length && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="mb-5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {pageName === "SurelySend Support" ? "Related SurelySend Resources" : `Tools Related to ${pageName}`}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {data.relatedTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="rounded-xl border border-slate-200 p-4 transition hover:border-emerald-400 hover:bg-emerald-50"
              >
                <h3 className="font-semibold text-emerald-700">
                  {tool.name}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {tool.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

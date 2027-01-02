"use client";

import { useEffect, useState } from "react";
import {
  Plus, Search, Eye, ArrowRight, LayoutTemplate,
} from "lucide-react";
import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  emailRequest,
  type EmailDesignBlock,
} from "@/lib/email-campaign-api";
import { buildLibraryPreview } from "./email-library-preview";

export interface LibraryTemplate {
  _id: string;
  key: string;
  name: string;
  subject: string;
  category: string;
  description: string;
  templateType: "custom" | "dynamic";
  layout: string;
  accentColor: string;
  designBlocks: EmailDesignBlock[];
  isActive: boolean;
}

const secondary =
  "inline-flex items-center justify-center gap-2 rounded-md border bg-white px-3 py-2 text-xs font-medium hover:bg-gray-50";

const primary =
  "inline-flex items-center justify-center gap-2 rounded-md bg-[#00A878] px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700";

export function EmailTemplateGallery({
  open,
  onClose,
  organizationId,
  onBlank,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  onBlank: () => void;
  onSelect: (template: LibraryTemplate) => void;
}) {
  const [templates, setTemplates] =
    useState<LibraryTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [preview, setPreview] =
    useState<LibraryTemplate | null>(null);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [open, organizationId];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (!open) setPreview(null); else { setLoading(true); setError(""); setTemplates([]); }
  }
  useEffect(() => {
    if (!open) {

      return;
    }

    const controller = new AbortController();

    emailRequest<{ templates: LibraryTemplate[] }>(
      organizationId,
      "/template-library",
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) {
        setTemplates(result.templates || []);
      }
    }).catch(err => {
      if (!controller.signal.aborted) {
        setError(err instanceof Error
          ? err.message
          : "Unable to load templates.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    });

    return () => controller.abort();
  }, [open, organizationId]);

  const categories = Array.from(
    new Set(templates.map(item => item.category))
  ).sort();

  const filtered = templates.filter(item => {
    const query = search.trim().toLowerCase();

    return (
      (type === "all" || item.templateType === type) &&
      (category === "all" || item.category === category) &&
      (!query || [
        item.name,
        item.description,
        item.subject,
        item.category,
      ].join(" ").toLowerCase().includes(query))
    );
  });

  function previewHtml(template: LibraryTemplate) {
    return buildLibraryPreview(template.designBlocks);
  }

  function choose(template: LibraryTemplate) {
    setPreview(null);
    onSelect(template);
  }

  return (
    <Dialog open={open} onOpenChange={value => {
      if (!value) onClose();
    }}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-6xl">
        <DialogTitle>
          {preview ? preview.name : "Choose a Template"}
        </DialogTitle>

        <DialogDescription>
          {preview
            ? preview.subject
            : "Start with a ready-made design and make it your own."}
        </DialogDescription>

        {preview ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                className={secondary}
                onClick={() => setPreview(null)}
              >
                Back to Templates
              </button>

              <button
                type="button"
                className={primary}
                onClick={() => choose(preview)}
              >
                Use Template <ArrowRight size={14} />
              </button>
            </div>

            <div className="rounded-lg border bg-gray-100 p-3">
              <iframe
                title={preview.name + " preview"}
                sandbox=""
                referrerPolicy="no-referrer"
                srcDoc={previewHtml(preview)}
                className="mx-auto block h-[65vh] w-full max-w-[650px] border bg-white"
              />
            </div>

            <p className="text-xs text-gray-500">
              Replace the sample photographs, personalize the branding and add your website links.
              Dynamic products require a product collection.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "All Templates"],
                ["custom", "Custom"],
                ["dynamic", "Dynamic"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={type === value ? primary : secondary}
                  onClick={() => setType(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="relative min-w-[180px] flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-2.5 text-gray-400"
                />
                <input
                  className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
                  placeholder="Search templates..."
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                />
              </div>

              <select
                className="rounded-lg border bg-white px-3 py-2 text-sm"
                value={category}
                onChange={event => setCategory(event.target.value)}
              >
                <option value="all">All Categories</option>
                {categories.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            {loading && (
              <p className="py-6 text-center text-sm text-gray-500">
                Loading template library...
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={onBlank}
                className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed bg-gray-50 p-5 hover:border-emerald-500 hover:bg-emerald-50"
              >
                <Plus size={36} className="text-emerald-600" />
                <span className="font-semibold">
                  Start from Blank
                </span>
                <span className="text-center text-xs text-gray-500">
                  Create your own email design
                </span>
              </button>

              {filtered.map(template => (
                <article
                  key={template._id}
                  className="overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-md"
                >
                  <div
                    className="relative h-[340px] overflow-hidden bg-[#F2F2EF]"
                    style={{
                      borderTop: `4px solid ${template.accentColor}`,
                    }}
                  >
                    <iframe
                      title={template.name + " thumbnail"}
                      sandbox=""
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      srcDoc={previewHtml(template)}
                      className="pointer-events-none absolute left-1/2 top-3 h-[900px] w-[600px] origin-top border-0 bg-white"
                      style={{
                        transform: "translateX(-50%) scale(0.40)",
                      }}
                    />

                    <button
                      type="button"
                      aria-label={"Preview " + template.name}
                      className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition hover:bg-black/20 hover:opacity-100 focus-visible:opacity-100"
                      onClick={() => setPreview(template)}
                    >
                      <span className={secondary}>
                        <Eye size={15} /> Preview
                      </span>
                    </button>
                  </div>

                  <div className="space-y-2 p-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-gray-500">
                        {template.category}
                      </span>

                      <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] capitalize">
                        {template.templateType}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold">
                      {template.name}
                    </h3>

                    <p className="line-clamp-2 min-h-8 text-xs text-gray-500">
                      {template.description}
                    </p>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        className={secondary}
                        title="Preview template"
                        aria-label={"Preview " + template.name}
                        onClick={() => setPreview(template)}
                      >
                        <Eye size={14} />
                      </button>

                      <button
                        type="button"
                        className={primary + " flex-1"}
                        onClick={() => choose(template)}
                      >
                        Use Template
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {!loading && !filtered.length && !error && (
              <div className="flex flex-col items-center gap-2 py-6 text-sm text-gray-500">
                <LayoutTemplate size={24} />
                No matching templates.
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

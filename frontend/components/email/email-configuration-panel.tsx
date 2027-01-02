"use client";
import { useWorkspaceUser } from "@/components/organization/workspace-context";

import { useEffect, useState, type FormEvent } from "react";
import {
  EmailTemplateBuilder,
  buildMarketingHtml,
  buildMarketingText,
} from "./email-template-builder";
import {
  EmailTemplateGallery,
  type LibraryTemplate,
} from "./email-template-gallery";

import type { EmailDesignBlock } from "@/lib/email-campaign-api";
import { Plus, Pencil, Eye, Monitor, Smartphone, Send as EmailTestIcon } from "lucide-react";

import {
  Dialog, DialogContent, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

import {
  emailRequest,
  emailMutation,
  type EmailTemplate,
  type EmailSender,
  type PageData,
} from "@/lib/email-campaign-api";

const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50";

const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50";

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Email request failed.";
}

function escapeHtml(value: string) {
  const replacements: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return value.replace(/[&<>"']/g, char => replacements[char]);
}

function Pager({ page, total, size, onChange }: {
  page: number;
  total: number;
  size: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <div className="flex items-center justify-between gap-3 border-t py-3 text-xs text-gray-500">
      <span>Page {page} of {pages} · {total} records</span>

      <div className="flex gap-2">
        <button
          type="button"
          className={secondary}
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </button>

        <button
          type="button"
          className={secondary}
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export const emailConfigInput =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-gray-50";

function generatedEmailHtml(text: string) {
  return "<p>" + escapeHtml(text).replace(/\n/g, "<br>") + "</p>";
}

export function editableEmailHtml(html: string, text: string) {
  return html === generatedEmailHtml(text) ? "" : html;
}

import { EmailQuickCustomize } from "./email-quick-customize";

export function EmailConfigurationPanel({
  organizationId,
  kind,
}: {
  organizationId: string;
  kind: "templates" | "senders";
}) {
  const tenant = useWorkspaceUser();
  const canWrite = !tenant || (tenant.role !== "viewer" && kind === "templates");
  const isTemplate = kind === "templates";

  const initialForm = {
    templateType: "custom" as "custom" | "dynamic",
    designBlocks: [] as EmailDesignBlock[],
    name: "",
    subject: "",
    html: "",
    text: "",
    fromName: "",
    fromEmail: "",
    provider: "smtp" as "smtp" | "api",
    isActive: true,
  };

  const [form, setForm] = useState(initialForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [preview, setPreview] = useState<EmailTemplate | null>(null);
  const [previewDevice, setPreviewDevice] =
    useState<"desktop" | "mobile">("desktop");
  const [open, setOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [advancedEditor, setAdvancedEditor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const [data, setData] = useState<
    (PageData & {
      templates?: EmailTemplate[];
      senders?: EmailSender[];
    }) | null
  >(null);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [organizationId, kind, page, version];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    emailRequest<PageData & {
      templates?: EmailTemplate[];
      senders?: EmailSender[];
    }>(
      organizationId,
      "/" + kind + "?page=" + page,
      { signal: controller.signal }
    ).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(errorText(err));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    return () => controller.abort();
  }, [organizationId, kind, page, version]);

  function change<K extends keyof typeof initialForm>(
    key: K,
    value: (typeof initialForm)[K]
  ) {
    setForm(current => ({ ...current, [key]: value }));
  }

  function selectLibraryTemplate(template: LibraryTemplate) {
    setAdvancedEditor(false);
    setGalleryOpen(false);
    setEditing(null);
    setError("");

    setForm({
      ...initialForm,
      name: template.name,
      subject: template.subject,
      templateType: template.templateType,
      designBlocks: JSON.parse(
        JSON.stringify(template.designBlocks)
      ) as EmailDesignBlock[],
    });

    setOpen(true);
  }

  function create() {
    setAdvancedEditor(true);
    setGalleryOpen(false);
    setEditing(null);
    setForm(initialForm);
    setError("");
    setOpen(true);
  }

  async function openPreview(row: EmailTemplate) {
    setBusy(true);
    setError("");

    try {
      const item = await emailRequest<EmailTemplate>(
        organizationId,
        "/templates/" + row._id
      );

      setPreviewDevice("desktop");
      setPreview(item);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function edit(row: EmailTemplate | EmailSender) {
    setBusy(true);
    setError("");

    try {
      if ("subject" in row) {
        const item = await emailRequest<EmailTemplate>(
          organizationId,
          "/templates/" + row._id
        );

        setAdvancedEditor(!item.designBlocks?.length);

        setForm({
          ...initialForm,
          name: item.name,
          subject: item.subject,
          templateType: item.templateType || "custom",
          designBlocks: item.designBlocks || [],
          html: editableEmailHtml(item.html || "", item.text || ""),
          text: item.text || "",
          isActive: item.isActive,
        });
      } else {
        setForm({
          ...initialForm,
          name: row.name,
          fromName: row.fromName,
          fromEmail: row.fromEmail,
          provider: row.provider,
        });
      }

      setEditing(row._id);
      setOpen(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function sendTestEmail(sender: EmailSender) {
    if (busy || sender.provider !== "smtp") return;

    if (!window.confirm(
      "Send one test email from " + sender.fromEmail +
      " to the same mailbox?"
    )) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        "/api/proxy/settings/organizations/" +
        encodeURIComponent(organizationId) +
        "/email/test",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            senderId: sender._id,
            confirmed: true,
          }),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message ||
          "Test email submission was not confirmed."
        );
      }

      setNotice(
        "SMTP accepted the test email for " + result.data.recipient +
        ". Check the inbox or spam folder." +
        (result.data.senderVerified
          ? " Sender verification saved."
          : " Sender verification was not saved because settings changed or a database update failed.")
      );

      setVersion(value => value + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function saveConfig(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    if (isTemplate) {
      const missingCollection = form.designBlocks.findIndex(
        block =>
          block.type === "dynamic_collection" &&
          !/^[a-fA-F0-9]{24}$/.test(
            block.dynamicCollection?.collectionId || ""
          )
      );

      if (missingCollection !== -1) {
        setError(
          "Please select a product collection for dynamic block " +
          (missingCollection + 1) +
          " before saving the template."
        );
        return;
      }
    }

    if (isTemplate && !form.designBlocks.length &&
        !form.text.trim() && !form.html.trim()) {
      setError("Enter email message content.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const payload = isTemplate
        ? {
            name: form.name,
            subject: form.subject,
            templateType: form.templateType,
            designBlocks: form.designBlocks,
            text: form.designBlocks.length
              ? buildMarketingText(form.designBlocks)
              : form.text,
            html: form.designBlocks.length
              ? buildMarketingHtml(form.designBlocks)
              : form.html.trim() || generatedEmailHtml(form.text),
            isActive: form.isActive,
          }
        : {
            name: form.name,
            fromName: form.fromName,
            fromEmail: form.fromEmail,
            provider: form.provider,
          };

      await emailRequest(
        organizationId,
        "/" + kind + (editing ? "/" + editing : ""),
        emailMutation(editing ? "PATCH" : "POST", payload)
      );

      setOpen(false);
      setVersion(value => value + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const editor = (
          <form onSubmit={saveConfig} className="space-y-4">
            <fieldset disabled={busy} className="space-y-4">
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Name</span>
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  className={emailConfigInput}
                  value={form.name}
                  onChange={event => change("name", event.target.value)}
                />
              </label>

              {isTemplate ? (
                <>
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>Subject</span>
                    <input
                      required
                      maxLength={250}
                      className={emailConfigInput}
                      value={form.subject}
                      onChange={event => change("subject", event.target.value)}
                    />
                  </label>

                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>Template Type</span>
                    <select
                      className={emailConfigInput}
                      value={form.templateType}
                      onChange={event => change(
                        "templateType",
                        event.target.value as "custom" | "dynamic"
                      )}
                    >
                      <option value="custom">Custom Marketing</option>
                      <option value="dynamic">Dynamic Marketing</option>
                    </select>
                  </label>

                  {form.designBlocks.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-gray-50 p-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className={!advancedEditor ? primary : secondary}
                          onClick={() => setAdvancedEditor(false)}
                        >
                          Quick Customize
                        </button>
                        <button
                          type="button"
                          className={advancedEditor ? primary : secondary}
                          onClick={() => setAdvancedEditor(true)}
                        >
                          Advanced Editor
                        </button>
                      </div>
                      <span className="text-xs text-gray-500">
                        Switch anytime without losing changes
                      </span>
                    </div>
                  )}

                  {!advancedEditor && form.designBlocks.length > 0 ? (
                    <EmailQuickCustomize
                      organizationId={organizationId}
                      blocks={form.designBlocks}
                      onChange={blocks => setForm(current => ({
                        ...current,
                        designBlocks: blocks,
                        html: blocks.length ? "" : current.html,
                        text: blocks.length ? "" : current.text,
                      }))}
                    />
                  ) : (
                    <EmailTemplateBuilder
                    organizationId={organizationId}
                    blocks={form.designBlocks}
                    dynamic={form.templateType === "dynamic"}
                    onChange={blocks => {
                      if (!form.designBlocks.length &&
                          blocks.length &&
                          (form.html.trim() || form.text.trim()) &&
                          !window.confirm(
                            "Use visual blocks instead of the existing message? The visual design will become the saved email content."
                          )) return;
                      setForm(current => ({
                        ...current,
                        designBlocks: blocks,
                        html: blocks.length ? "" : current.html,
                        text: blocks.length ? "" : current.text,
                      }));
                    }}
                  />
                  )}

                  {!form.designBlocks.length && (
                  <>
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>Message</span>
                    <textarea
                      rows={8}
                      maxLength={50000}
                      className={emailConfigInput}
                      value={form.text}
                      onChange={event => change("text", event.target.value)}
                    />
                  </label>

                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>Custom HTML (optional)</span>
                    <textarea
                      rows={4}
                      maxLength={250000}
                      className={emailConfigInput + " font-mono"}
                      value={form.html}
                      onChange={event => change("html", event.target.value)}
                    />
                  </label>

                  </>
                  )}

                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={event => change("isActive", event.target.checked)}
                    />
                    Active template
                  </label>
                </>
              ) : (
                <>
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>From Name</span>
                    <input
                      maxLength={150}
                      className={emailConfigInput}
                      value={form.fromName}
                      onChange={event => change("fromName", event.target.value)}
                    />
                  </label>

                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>From Email</span>
                    <input
                      required
                      type="email"
                      maxLength={254}
                      className={emailConfigInput}
                      value={form.fromEmail}
                      onChange={event => change("fromEmail", event.target.value)}
                    />
                  </label>

                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>Provider Type</span>
                    <select
                      className={emailConfigInput}
                      value={form.provider}
                      onChange={event => change(
                        "provider",
                        event.target.value as "smtp" | "api"
                      )}
                    >
                      <option value="smtp">SMTP</option>
                      <option value="api">Email API</option>
                    </select>
                  </label>

                  <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    Sender verification is pending. No emails can be sent from this configuration yet.
                  </p>
                </>
              )}
            </fieldset>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={secondary}
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={primary}
                disabled={busy}
              >
                {busy ? "Saving..." : isTemplate ? "Save Template" : "Save"}
              </button>
            </div>
          </form>
  );

  const rows: (EmailTemplate | EmailSender)[] = isTemplate
    ? data?.templates || []
    : data?.senders || [];

  return (
    <section className="space-y-4">
      {isTemplate && (
        <EmailTemplateGallery
          open={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          organizationId={organizationId}
          onBlank={create}
          onSelect={selectLibraryTemplate}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">
          {isTemplate ? "Email Templates" : "Email Senders"}
        </h2>

        <button
          type="button"
          className={primary}
          disabled={!canWrite || busy}
          onClick={() => {
            if (isTemplate) setGalleryOpen(true);
            else create();
          }}
        >
          <Plus size={16} />
          {isTemplate ? "Create Template" : "Add Sender"}
        </button>
      </div>

      {notice && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      {error && !open && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {!isTemplate && open && (
        <section className="rounded-xl border border-emerald-200 bg-white p-5 space-y-4">
          <h3 className="font-semibold">
            {editing ? "Edit Sender" : "Add Sender"}
          </h3>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {editor}
        </section>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50">
              <tr>
                {(
                  isTemplate
                    ? ["Template", "Type", "Subject", "Status", "Action"]
                    : ["Sender", "From Email", "Provider", "Verification", "Action"]
                ).map(label => (
                  <th key={label} className="whitespace-nowrap px-3 py-2">{label}</th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y">
              {rows.map(row => (
                <tr key={row._id}>
                  <td className="px-3 py-1.5 font-medium">{row.name}</td>

                  {"subject" in row ? (
                    <>
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <span className="inline-flex rounded-md border bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-700">
                          {row.templateType === "dynamic"
                            ? "Dynamic"
                            : "Custom"}
                        </span>
                      </td>
                      <td className="px-3 py-1.5">{row.subject}</td>
                      <td className="px-3 py-1.5">
                        {row.isActive ? "Active" : "Inactive"}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-3 py-1.5">{row.fromEmail}</td>
                      <td className="px-3 py-1.5 uppercase">{row.provider}</td>
                      <td className="px-3 py-1.5 capitalize">{row.verificationStatus}</td>
                    </>
                  )}

                  <td className="px-3 py-1.5 whitespace-nowrap">
                    {"subject" in row && (
                      <button
                        type="button"
                        className="mr-1 inline-flex items-center justify-center rounded-md border bg-white p-1.5 hover:bg-gray-50 disabled:opacity-50"
                        title="Preview template"
                        aria-label={"Preview " + row.name}
                        disabled={busy}
                        onClick={() => void openPreview(row)}
                      >
                        <Eye size={14} />
                      </button>
                    )}

                    <button
                      type="button"
                      className="inline-flex items-center justify-center rounded-md border bg-white p-1.5 hover:bg-gray-50 disabled:opacity-50"
                      title="Edit"
                      aria-label={"Edit " + row.name}
                      disabled={!canWrite || busy}
                      onClick={() => void edit(row)}
                    >
                      <Pencil size={14} />
                    </button>

                    {"fromEmail" in row && row.provider === "smtp" && (
                      <button
                        type="button"
                        className={secondary + " ml-2"}
                        disabled={!canWrite || busy}
                        title="Send test email"
                        aria-label={"Send test email for " + row.fromEmail}
                        onClick={() => void sendTestEmail(row)}
                      >
                        <EmailTestIcon size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(loading || !rows.length) && (
          <p className="p-8 text-center text-sm text-gray-500">
            {loading
              ? "Loading..."
              : isTemplate
                ? "No email templates yet."
                : "No email senders yet."}
          </p>
        )}

        <div className="px-4">
          <Pager
            page={page}
            total={data?.total || 0}
            size={data?.pageSize || 25}
            onChange={setPage}
          />
        </div>
      </div>

      {isTemplate && (
        <Dialog
          open={Boolean(preview)}
          onOpenChange={value => {
            if (!value) setPreview(null);
          }}
        >
          <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-5xl">
            <DialogTitle>
              {preview?.name || "Template Preview"}
            </DialogTitle>

            <DialogDescription>
              Read-only email template preview
            </DialogDescription>

            {preview && (
              <div className="space-y-4">
                <div className="rounded-lg border bg-gray-50 p-4">
                  <p className="text-xs font-medium text-gray-500">
                    Email Subject
                  </p>
                  <p className="mt-1 font-semibold">
                    {preview.subject}
                  </p>
                  <p className="mt-2 text-xs text-gray-500">
                    {preview.templateType === "dynamic"
                      ? "Dynamic Template"
                      : "Custom Template"}
                    {" · "}
                    {preview.isActive ? "Active" : "Inactive"}
                  </p>
                </div>

                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    className={previewDevice === "desktop"
                      ? primary : secondary}
                    onClick={() => setPreviewDevice("desktop")}
                  >
                    <Monitor size={16} /> Desktop
                  </button>

                  <button
                    type="button"
                    className={previewDevice === "mobile"
                      ? primary : secondary}
                    onClick={() => setPreviewDevice("mobile")}
                  >
                    <Smartphone size={16} /> Mobile
                  </button>
                </div>

                {preview.designBlocks?.some(
                  block => block.type === "dynamic_collection"
                ) && (
                  <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    Dynamic product collections are populated during
                    campaign rendering. This preview shows the saved
                    template layout.
                  </p>
                )}

                <div className="overflow-hidden rounded-xl border bg-gray-100 p-3">
                  <iframe
                    title="Email template preview"
                    sandbox=""
                    referrerPolicy="no-referrer"
                    className="mx-auto block h-[60vh] w-full rounded-lg border bg-white"
                    style={{
                      maxWidth: previewDevice === "mobile"
                        ? 390 : 760
                    }}
                    srcDoc={
                      preview.html ||
                      (preview.designBlocks?.length
                        ? buildMarketingHtml(preview.designBlocks)
                        : generatedEmailHtml(preview.text || ""))
                    }
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => setPreview(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {isTemplate && (
      <Dialog open={open} onOpenChange={value => {
        if (!busy) setOpen(value);
      }}>
        <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-6xl">
          <DialogTitle>
            {editing ? "Edit " : "Create "}
            {isTemplate ? "Email Template" : "Email Sender"}
          </DialogTitle>

          <DialogDescription>
            {isTemplate
              ? "Save a reusable email message."
              : "Configure the sender identity. Delivery requires provider verification."}
          </DialogDescription>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {editor}
        </DialogContent>
      </Dialog>
      )}
    </section>
  );
}


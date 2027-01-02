"use client";

import { useEffect, useState } from "react";
import {
  getApprovedWhatsAppTemplates,
  type ApprovedWhatsAppTemplate,
} from "@/lib/whatsapp-account-api";
import { sendInboxTemplate } from "@/lib/organization-inbox-api";

interface Props {
  accountId: string;
  contact: string;
  onSent: () => void | Promise<void>;
}

function countVariables(text = "") {
  const matches = [...text.matchAll(/\{\{(\d+)\}\}/g)];
  return Math.max(0, ...matches.map((match) => Number(match[1])));
}

export default function TemplateComposer({
  accountId,
  contact,
  onSent,
}: Props) {
  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [bodyValues, setBodyValues] = useState<string[]>([]);
  const [headerValues, setHeaderValues] = useState<string[]>([]);
  const [headerImageUrl, setHeaderImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [accountId];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setTemplates([]); setSelectedId(""); setError(""); if (accountId) setLoading(true);
  }
  useEffect(() => {
    let active = true;

    if (!accountId) return;

    getApprovedWhatsAppTemplates(accountId)
      .then((data) => {
        if (active) setTemplates(data.templates || []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load templates");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [accountId]);

  const selected = templates.find(
    (template) => `${template.name}:${template.language}` === selectedId
  );

  const body = selected?.components.find((item) => item.type === "BODY");
  const header = selected?.components.find((item) => item.type === "HEADER");
  const headerFormat = header?.format?.toUpperCase();

  const bodyCount = countVariables(body?.text);
  const headerCount = headerFormat === "TEXT"
    ? countVariables(header?.text)
    : 0;

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [selectedId, bodyCount, headerCount];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setBodyValues(Array(bodyCount).fill(""));
    setHeaderValues(Array(headerCount).fill(""));
    setHeaderImageUrl("");
  }

  const preview = (() => {
    let result = body?.text || "";
    bodyValues.forEach((value, index) => {
      result = result.replaceAll(`{{${index + 1}}}`, value || `{{${index + 1}}}`);
    });
    return result;
  })();

  async function handleSend() {
    if (!selected || !accountId || !contact || sending) return;

    if (
      bodyValues.some((value) => !value.trim()) ||
      headerValues.some((value) => !value.trim()) ||
      (headerFormat === "IMAGE" && !/^https:\/\/\S+$/i.test(headerImageUrl))
    ) {
      setError("Complete all template variables and required image URL.");
      return;
    }

    setSending(true);
    setError("");

    try {
      await sendInboxTemplate(accountId, contact, {
        templateName: selected.name,
        languageCode: selected.language,
        templateVariables: bodyValues,
        headerTextVariables: headerValues,
        headerImageUrl,
      });
      await onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Template sending failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border bg-background p-4">
      <h3 className="text-sm font-semibold">Send Approved Template</h3>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <select
        className="w-full rounded-md border bg-background p-2 text-sm"
        value={selectedId}
        onChange={(event) => setSelectedId(event.target.value)}
        disabled={loading || sending}
      >
        <option value="">
          {loading ? "Loading templates..." : "Select approved template"}
        </option>
        {templates.map((template) => (
          <option
            key={`${template.name}:${template.language}`}
            value={`${template.name}:${template.language}`}
          >
            {template.name} ({template.language})
          </option>
        ))}
      </select>

      {selected && (
        <>
          {Array.from({ length: headerCount }, (_, index) => (
            <input
              key={`header-${index}`}
              className="w-full rounded-md border bg-background p-2 text-sm"
              placeholder={`Header variable ${index + 1}`}
              value={headerValues[index] || ""}
              onChange={(event) =>
                setHeaderValues((values) =>
                  values.map((value, i) => i === index ? event.target.value : value)
                )
              }
            />
          ))}

          {headerFormat === "IMAGE" && (
            <input
              className="w-full rounded-md border bg-background p-2 text-sm"
              placeholder="Public HTTPS image URL"
              value={headerImageUrl}
              onChange={(event) => setHeaderImageUrl(event.target.value)}
            />
          )}

          {Array.from({ length: bodyCount }, (_, index) => (
            <input
              key={`body-${index}`}
              className="w-full rounded-md border bg-background p-2 text-sm"
              placeholder={`Body variable ${index + 1}`}
              value={bodyValues[index] || ""}
              onChange={(event) =>
                setBodyValues((values) =>
                  values.map((value, i) => i === index ? event.target.value : value)
                )
              }
            />
          ))}

          <div className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
            {preview || "No body preview available."}
          </div>

          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={sending}
            className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {sending ? "Sending..." : "Send Template"}
          </button>
        </>
      )}
    </div>
  );
}

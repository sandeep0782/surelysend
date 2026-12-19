"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getApprovedWhatsAppTemplates,
  type ApprovedWhatsAppTemplate,
} from "@/lib/whatsapp-account-api";
import { sendInboxTemplate } from "@/lib/whatsapp-inbox-api";

interface Props {
  open: boolean;
  accountId: string;
  contact: string;
  onClose: () => void;
  onSent: () => void | Promise<void>;
}

function countVariables(text = "") {
  const matches = [...text.matchAll(/\{\{(\d+)\}\}/g)];
  return Math.max(0, ...matches.map((match) => Number(match[1])));
}

export default function SendTemplateDialog({
  open,
  accountId,
  contact,
  onClose,
  onSent,
}: Props) {
  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [bodyValues, setBodyValues] = useState<string[]>([]);
  const [headerValues, setHeaderValues] = useState<string[]>([]);
  const [headerImageUrl, setHeaderImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !accountId) return;

    let active = true;

    setLoading(true);
    setError("");
    setTemplates([]);
    setSelectedKey("");
    setBodyValues([]);
    setHeaderValues([]);
    setHeaderImageUrl("");

    getApprovedWhatsAppTemplates(accountId)
      .then((result) => {
        if (active) setTemplates(result.templates || []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load templates.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, accountId]);

  const selected = useMemo(
    () =>
      templates.find(
        (template) =>
          `${template.name}::${template.language}` === selectedKey,
      ),
    [templates, selectedKey],
  );

  const header = selected?.components.find(
    (component) => component.type.toUpperCase() === "HEADER",
  );
  const body = selected?.components.find(
    (component) => component.type.toUpperCase() === "BODY",
  );

  const headerFormat = header?.format?.toUpperCase() || "";
  const bodyCount = countVariables(body?.text);
  const headerCount =
    headerFormat === "TEXT" ? countVariables(header?.text) : 0;

  const supportedHeader =
    !header || ["TEXT", "IMAGE"].includes(headerFormat);

  const dynamicButtons = selected?.components.some(
    (component) =>
      component.type.toUpperCase() === "BUTTONS" &&
      component.buttons?.some(
        (button) =>
          button.type.toUpperCase() === "URL" &&
          /\{\{\d+\}\}/.test(button.url || ""),
      ),
  );

  const canSend =
    !!selected &&
    supportedHeader &&
    !dynamicButtons &&
    !sending &&
    bodyValues.slice(0, bodyCount).length === bodyCount &&
    headerValues.slice(0, headerCount).length === headerCount &&
    Array.from({ length: bodyCount }, (_, i) => bodyValues[i])
      .every((value) => typeof value === "string" && !!value.trim()) &&
    Array.from({ length: headerCount }, (_, i) => headerValues[i])
      .every((value) => typeof value === "string" && !!value.trim()) &&
    (headerFormat !== "IMAGE" ||
      /^https:\/\/\S+$/i.test(headerImageUrl.trim()));

  async function handleSend() {
    if (!canSend || !selected) return;

    setSending(true);
    setError("");

    try {
      await sendInboxTemplate(accountId, contact, {
        templateName: selected.name,
        languageCode: selected.language,
        templateVariables: Array.from(
          { length: bodyCount },
          (_, i) => bodyValues[i].trim(),
        ),
        headerTextVariables: Array.from(
          { length: headerCount },
          (_, i) => headerValues[i].trim(),
        ),
        headerImageUrl:
          headerFormat === "IMAGE" ? headerImageUrl.trim() : "",
      });

      onClose();
      await onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send template.");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Send WhatsApp Template"
        className="w-full max-w-lg space-y-4 rounded-xl bg-background p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Send WhatsApp Template</h2>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="rounded-lg border px-3 py-1 text-sm"
          >
            Close
          </button>
        </div>

        <p className="text-sm text-muted-foreground">
          Send to +{contact}
        </p>

        {loading ? (
          <p className="text-sm">Loading approved templates...</p>
        ) : (
          <>
            <select
              value={selectedKey}
              onChange={(event) => {
                setSelectedKey(event.target.value);
                setBodyValues([]);
                setHeaderValues([]);
                setHeaderImageUrl("");
                setError("");
              }}
              className="w-full rounded-lg border bg-background p-3 text-sm"
            >
              <option value="">Select approved template</option>
              {templates.map((template) => (
                <option
                  key={`${template.name}::${template.language}`}
                  value={`${template.name}::${template.language}`}
                >
                  {template.name} ({template.language})
                </option>
              ))}
            </select>

            {selected && (
              <div className="max-h-[50vh] space-y-3 overflow-y-auto">
                {body?.text && (
                  <div className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">
                    {body.text}
                  </div>
                )}

                {!supportedHeader && (
                  <p className="text-sm text-red-600">
                    This template header type is not yet supported.
                  </p>
                )}

                {dynamicButtons && (
                  <p className="text-sm text-red-600">
                    Dynamic URL buttons are not yet supported.
                  </p>
                )}

                {Array.from({ length: headerCount }, (_, index) => (
                  <input
                    key={`header-${index}`}
                    value={headerValues[index] || ""}
                    placeholder={`Header variable ${index + 1}`}
                    onChange={(event) => {
                      setHeaderValues((previous) => {
                        const next = [...previous];
                        next[index] = event.target.value;
                        return next;
                      });
                    }}
                    className="w-full rounded-lg border bg-background p-3 text-sm"
                  />
                ))}

                {headerFormat === "IMAGE" && (
                  <input
                    type="url"
                    value={headerImageUrl}
                    placeholder="Public HTTPS image URL"
                    onChange={(event) => setHeaderImageUrl(event.target.value)}
                    className="w-full rounded-lg border bg-background p-3 text-sm"
                  />
                )}

                {Array.from({ length: bodyCount }, (_, index) => (
                  <input
                    key={`body-${index}`}
                    value={bodyValues[index] || ""}
                    placeholder={`Body variable ${index + 1}`}
                    onChange={(event) => {
                      setBodyValues((previous) => {
                        const next = [...previous];
                        next[index] = event.target.value;
                        return next;
                      });
                    }}
                    className="w-full rounded-lg border bg-background p-3 text-sm"
                  />
                ))}
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!canSend}
              className="w-full rounded-lg bg-green-600 px-4 py-3 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send Template"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

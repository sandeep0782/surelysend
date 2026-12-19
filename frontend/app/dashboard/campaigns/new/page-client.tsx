"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { whatsAppQrApi, type QrConnection } from "@/lib/whatsapp-qr-api";
import { getApprovedWhatsAppTemplates, type ApprovedWhatsAppTemplate } from "@/lib/whatsapp-account-api";
import TemplatePreview from "@/components/campaigns/TemplatePreview";

type Account = {
  _id: string;
  name: string;
  displayPhoneNumber: string;
  status: string;
};

export default function CreateOrganizationCampaign() {
  const router = useRouter();
  const [senderType, setSenderType] = useState<"cloud-api" | "qr-session">("cloud-api");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [qrConnections, setQrConnections] = useState<QrConnection[]>([]);
  const [senderId, setSenderId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [languageCode, setLanguageCode] = useState("en_US");
  const [templateVariables, setTemplateVariables] = useState<string[]>([]);
  const [headerTextVariables, setHeaderTextVariables] = useState<string[]>([]);
  const [headerImageUrl, setHeaderImageUrl] = useState("");
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/proxy/organization-inbox/accounts", { credentials: "include" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Unable to load accounts");
        setAccounts(data.accounts.filter((a: Account) => a.status === "connected"));
      })
      .catch((err) => setError(err.message));

    whatsAppQrApi.list()
      .then((data) => setQrConnections(
        data.connections.filter((c) => c.status === "connected")
      ))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    setTemplates([]);
    setTemplateError("");
    setTemplatesLoading(false);
    setTemplateName("");
    setLanguageCode("en_US");
    setTemplateVariables([]);
    setHeaderTextVariables([]);
    setHeaderImageUrl("");

    if (senderType !== "cloud-api" || !senderId) return;

    let active = true;
    setTemplatesLoading(true);

    getApprovedWhatsAppTemplates(senderId)
      .then((data) => {
        if (active) setTemplates(data.templates ?? []);
      })
      .catch((err) => {
        if (active) setTemplateError(err.message);
      })
      .finally(() => {
        if (active) setTemplatesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [senderId, senderType]);

  async function saveDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload = {
        senderType,
        name,
        description,
        ...(senderType === "cloud-api"
          ? {
              whatsAppAccount: senderId,
              templateName,
              languageCode,
              templateVariables,
              headerTextVariables,
              headerImageUrl,
            }
          : {
              whatsAppQrConnection: senderId,
              messageText,
            }),
      };

      const response = await fetch("/api/proxy/organization-campaigns", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save campaign");
      }

      router.push("/dashboard/campaigns");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save campaign");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Create Campaign</h1>
        <p className="text-sm text-gray-500">
          Create a draft. No WhatsApp messages will be sent.
        </p>
      </div>

      {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <form onSubmit={saveDraft} className="space-y-4 rounded-xl border bg-white p-5">
        <label className="block text-sm font-medium">Sender Type</label>
        <select
          className="w-full rounded border p-3"
          value={senderType}
          onChange={(e) => {
            setSenderType(e.target.value as "cloud-api" | "qr-session");
            setSenderId("");
          }}
        >
          <option value="cloud-api">Meta Cloud API</option>
          <option value="qr-session">WhatsApp QR</option>
        </select>

        <label className="block text-sm font-medium">WhatsApp Sender</label>
        <select
          className="w-full rounded border p-3"
          value={senderId}
          onChange={(e) => setSenderId(e.target.value)}
          required
        >
          <option value="">Select connected sender</option>
          {senderType === "cloud-api"
            ? accounts.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} ({a.displayPhoneNumber})
                </option>
              ))
            : qrConnections.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.displayPhoneNumber || "QR Connected"})
                </option>
              ))}
        </select>

        <label className="block text-sm font-medium">Campaign Name</label>
        <input
          className="w-full rounded border p-3"
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          maxLength={150}
          required
        />

        <label className="block text-sm font-medium">Description (optional)</label>
        <textarea
          className="w-full rounded border p-3"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />

        {senderType === "cloud-api" ? (
          <>
            <label className="block text-sm font-medium">Approved Template</label>
            <select
              className="w-full rounded border p-3"
              value={`${templateName}|${languageCode}`}
              onChange={(e) => {
                const t = templates.find(
                  (item) => `${item.name}|${item.language}` === e.target.value
                );
                if (t) {
                  setTemplateName(t.name);
                  setLanguageCode(t.language);
                }
              }}
              required
            >
              <option value="|en_US">
                {templatesLoading
                  ? "Loading approved templates..."
                  : templates.length === 0
                    ? "No approved templates available"
                    : "Select template"}
              </option>
              {templates.map((t) => (
                <option key={t.id} value={`${t.name}|${t.language}`}>
                  {t.name} ({t.language})
                </option>
              ))}
            </select>
            {templateError && (
              <p className="text-sm text-red-600">
                Template API error: {templateError}
              </p>
            )}
            {!templatesLoading && !templateError && senderId && templates.length === 0 && (
              <p className="text-sm text-amber-700">
                Meta returned no approved templates for this WhatsApp account.
              </p>
            )}
            <TemplatePreview
              template={templates.find(
                (t) => t.name === templateName && t.language === languageCode
              )}
              variables={templateVariables}
              onChange={setTemplateVariables}
              headerTextVariables={headerTextVariables}
              onHeaderTextVariablesChange={setHeaderTextVariables}
              headerImageUrl={headerImageUrl}
              onHeaderImageUrlChange={setHeaderImageUrl}
            />
          </>
        ) : (
          <>
            <label className="block text-sm font-medium">Message</label>
            <textarea
              className="w-full rounded border p-3"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              maxLength={4096}
              rows={6}
              required
            />
          </>
        )}

        <button
          type="submit"
          disabled={loading || !senderId}
          className="rounded-lg bg-[#00BF83] px-5 py-2.5 font-medium text-white disabled:opacity-50"
        >
          {loading ? "Saving..." : "Save Draft"}
        </button>
      </form>
    </div>
  );
}

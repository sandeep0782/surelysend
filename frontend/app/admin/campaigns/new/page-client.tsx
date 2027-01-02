"use client"
import { organizationCampaignApi } from "@/lib/organization-campaign-api";
;

import TemplatePreview from "@/components/campaigns/TemplatePreview";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { campaignApi } from "@/lib/campaign-api";
import { organizationApi, type Organization } from "@/lib/organization-api";
import {
  whatsAppAccountApi,
  type WhatsAppAccount,
  getApprovedWhatsAppTemplates,
  type ApprovedWhatsAppTemplate,
} from "@/lib/whatsapp-account-api";
import { Button } from "@/components/ui/button";
import { whatsAppQrApi, type QrConnection } from "@/lib/whatsapp-qr-api";

export default function NewCampaignPage({
  organizationMode = false,
}: {
  organizationMode?: boolean;
} = {}) {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [qrConnections, setQrConnections] = useState<QrConnection[]>([]);
  const [senderType, setSenderType] = useState<"cloud-api" | "qr-session">("cloud-api");
  const [whatsAppQrConnection, setWhatsAppQrConnection] = useState("");

  const [organization, setOrganization] = useState("");
  const [whatsAppAccount, setWhatsAppAccount] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templateVariables, setTemplateVariables] = useState<string[]>([]);
  const [headerImageUrl, setHeaderImageUrl] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [messageText, setMessageText] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [languageCode, setLanguageCode] = useState("en_US");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [headerTextVariables, setHeaderTextVariables] = useState<string[]>([]);

  useEffect(() => {
    if (organizationMode) return;

    organizationApi
      .list()
      .then((items) => {
        setOrganizations(items.filter((o) => o.status === "active"));
      })
      .catch((err) => setError(err.message));
  }, [organizationMode]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [organizationMode];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    if (organizationMode) {
    setAccounts([]);
    setQrConnections([]);
    setWhatsAppAccount("");
    setWhatsAppQrConnection("");
    }
  }
  useEffect(() => {
    if (!organizationMode) return;

    let active = true;

    fetch("/api/proxy/organization-inbox/accounts", {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Unable to load WhatsApp accounts");
        }
        if (active) {
          setAccounts(
            (result.accounts || []).filter(
              (account: WhatsAppAccount) =>
                account.status === "connected" && account.isActive,
            ),
          );
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    whatsAppQrApi.list()
      .then((result) => {
        if (active) {
          setQrConnections(
            result.connections.filter(
              (connection) => connection.status === "connected",
            ),
          );
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [organizationMode]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [organization, organizationMode];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    if (!organizationMode) {
    setAccounts([]);
    setQrConnections([]);
    setWhatsAppAccount("");
    setWhatsAppQrConnection("");
    }
  }
  useEffect(() => {
    if (organizationMode) return;

    if (!organization) return;

    let active = true;

    whatsAppQrApi.list(organization)
      .then((result) => {
        if (active) {
          setQrConnections(
            result.connections.filter((connection) => connection.status === "connected"),
          );
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    whatsAppAccountApi
      .list(organization)
      .then((result) => {
        if (active) {
          setAccounts(
            result.accounts.filter(
              (a) => a.status === "connected" && a.isActive,
            ),
          );
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [organization, organizationMode]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs4 = [whatsAppAccount];
  const [previousResetInputs4, setPreviousResetInputs4] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs4 === null || resetInputs4.some((value, index) => !Object.is(value, previousResetInputs4[index]))) {
    setPreviousResetInputs4(resetInputs4);
    setTemplates([]); setTemplateName(""); setLanguageCode("en_US"); if (whatsAppAccount) { setTemplatesLoading(true); setError(""); }
  }
  useEffect(() => {

    if (!whatsAppAccount) return;

    let active = true;

    getApprovedWhatsAppTemplates(whatsAppAccount)
      .then((result) => {
        if (active) setTemplates(result.templates);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setTemplatesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [whatsAppAccount]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload = {
        senderType,
        ...(senderType === "cloud-api"
          ? { whatsAppAccount }
          : { whatsAppQrConnection }),
        name,
        description,
        templateName: senderType === "cloud-api" ? templateName : undefined,
        messageText: senderType === "qr-session" ? messageText : undefined,
        languageCode,
        templateVariables,
        headerTextVariables,
        headerImageUrl,
        productUrl: senderType === "qr-session" ? productUrl.trim() : undefined,
      };

      if (organizationMode) {
        const created = await organizationCampaignApi.create(payload);
        const campaignId = (created as { campaign?: { _id?: string }; _id?: string }).campaign?._id || (created as { _id?: string })._id;
        router.push(campaignId ? `/dashboard/campaigns/${campaignId}/contacts` : "/dashboard/campaigns");
      } else {
        await campaignApi.create({ organization, ...payload });
        router.push("/admin/campaigns");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-none space-y-6 p-6">
      <h1 className="text-2xl font-bold">Create Campaign</h1>
      <p className="text-sm text-muted-foreground">
        Create a WhatsApp campaign draft. No messages will be sent.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        {!organizationMode && (
          <select
            className="w-full rounded-md border bg-background p-3"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            required
          >
            <option value="">Select Organization</option>
            {organizations.map((o) => (
              <option key={o._id} value={o._id}>
                {o.name}
              </option>
            ))}
          </select>
        )}

        <select
          className="w-full rounded-md border bg-background p-3"
          value={senderType}
          onChange={(e) => {
            setSenderType(e.target.value as "cloud-api" | "qr-session");
            setWhatsAppAccount("");
            setWhatsAppQrConnection("");
          }}
          disabled={!organizationMode && !organization}
        >
          <option value="cloud-api">Meta Cloud API</option>
          <option value="qr-session">WhatsApp QR (Draft Only)</option>
        </select>

        {senderType === "cloud-api" ? (
        <select
          className="w-full rounded-md border bg-background p-3"
          value={whatsAppAccount}
          onChange={(e) => setWhatsAppAccount(e.target.value)}
          required
          disabled={!organizationMode && !organization}
        >
          <option value="">Select Connected WhatsApp Account</option>
          {accounts.map((a) => (
            <option key={a._id} value={a._id}>
              {a.name} ({a.displayPhoneNumber})
            </option>
          ))}
        </select>

        ) : (
          <select
            className="w-full rounded-md border bg-background p-3"
            value={whatsAppQrConnection}
            onChange={(e) => setWhatsAppQrConnection(e.target.value)}
            required
          >
            <option value="">Select Connected WhatsApp QR</option>
            {qrConnections.map((connection) => (
              <option key={connection._id} value={connection._id}>
                {connection.name} ({connection.displayPhoneNumber || "QR Connected"})
              </option>
            ))}
          </select>
        )}

        {senderType === "qr-session" && (
          <p className="text-sm text-muted-foreground">
            QR campaigns can be saved as drafts only. Bulk sending is unavailable.
          </p>
        )}

        <input
          className="w-full rounded-md border bg-background p-3"
          placeholder="Campaign Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          maxLength={150}
          required
        />

        <textarea
          className="w-full rounded-md border bg-background p-3"
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />

        {senderType === "cloud-api" ? (
          <>
        <select
          className="w-full rounded-md border bg-background p-3"
          value={templateName + "|" + languageCode}
          onChange={(e) => {
            const selected = templates.find(
              (t) => `${t.name}|${t.language}` === e.target.value,
            );
            if (selected) {
              setTemplateName(selected.name);
              setLanguageCode(selected.language);
            }
          }}
          disabled={!whatsAppAccount || templatesLoading}
          required
        >
          <option value="|en_US">
            {templatesLoading
              ? "Loading Approved Templates..."
              : "Select Approved WhatsApp Template"}
          </option>
          {templates.map((t) => (
            <option key={t.id} value={`${t.name}|${t.language}`}>
              {t.name} ({t.language}) - {t.category}
            </option>
          ))}
        </select>

        <TemplatePreview
          template={templates.find(
            (t) => t.name === templateName && t.language === languageCode,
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
          <div className="space-y-2">
            <label className="text-sm font-medium">
              WhatsApp Message
            </label>
            <textarea
              className="w-full min-h-36 rounded-md border bg-background p-3"
              placeholder="Enter your QR campaign draft message..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              maxLength={4096}
              required
            />
            <p className="text-xs text-muted-foreground">
              Draft only. Sending is not available for QR campaigns.
            </p>
          </div>
        )}

        {senderType === "qr-session" && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Image URL (optional)</label>
            <input
              type="url"
              className="w-full rounded-md border bg-background p-3"
              placeholder="https://example.com/image.jpg"
              value={headerImageUrl}
              onChange={(e) => setHeaderImageUrl(e.target.value)}
              maxLength={2000}
              pattern="https://.*"
            />
            <p className="text-xs text-muted-foreground">
              Use a public HTTPS JPEG or PNG image URL.
            </p>
          </div>
        )}

        {senderType === "qr-session" && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Product URL (optional)</label>
            <input type="url" className="w-full rounded-md border bg-background p-3"
              placeholder="https://mysmme.com/sarees/product-slug"
              value={productUrl} onChange={(e) => setProductUrl(e.target.value)}
              maxLength={2048} pattern="https?://.*" />
            <p className="text-xs text-muted-foreground">
              Added as a Shop Now link in the WhatsApp caption.
            </p>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button
          type="submit"
          disabled={
            loading ||
            (!organizationMode && !organization) ||
            !(senderType === "cloud-api" ? whatsAppAccount : whatsAppQrConnection) ||
            !(senderType === "cloud-api" ? templateName : messageText.trim()) ||
            (senderType === "cloud-api" && templatesLoading)
          }
        >
          {loading ? "Creating..." : "Create Draft"}
        </Button>
      </form>
    </div>
  );
}

"use client";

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

export default function NewCampaignPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [organization, setOrganization] = useState("");
  const [whatsAppAccount, setWhatsAppAccount] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templateVariables, setTemplateVariables] = useState<string[]>([]);
  const [headerImageUrl, setHeaderImageUrl] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [languageCode, setLanguageCode] = useState("en_US");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [headerTextVariables, setHeaderTextVariables] = useState<string[]>([]);

  useEffect(() => {
    organizationApi
      .list()
      .then((items) => {
        setOrganizations(items.filter((o) => o.status === "active"));
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    setAccounts([]);
    setWhatsAppAccount("");
    if (!organization) return;

    let active = true;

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
  }, [organization]);

  useEffect(() => {
    setTemplates([]);
    setTemplateName("");
    setLanguageCode("en_US");

    if (!whatsAppAccount) return;

    let active = true;
    setTemplatesLoading(true);
    setError("");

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
      await campaignApi.create({
        organization,
        whatsAppAccount,
        name,
        description,
        templateName,
        languageCode,
        templateVariables,
        headerTextVariables,
        headerImageUrl,
      });

      router.push("/admin/campaigns");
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

        <select
          className="w-full rounded-md border bg-background p-3"
          value={whatsAppAccount}
          onChange={(e) => setWhatsAppAccount(e.target.value)}
          required
          disabled={!organization}
        >
          <option value="">Select Connected WhatsApp Account</option>
          {accounts.map((a) => (
            <option key={a._id} value={a._id}>
              {a.name} ({a.displayPhoneNumber})
            </option>
          ))}
        </select>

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

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button
          type="submit"
          disabled={
            loading ||
            !organization ||
            !whatsAppAccount ||
            !templateName ||
            templatesLoading
          }
        >
          {loading ? "Creating..." : "Create Draft"}
        </Button>
      </form>
    </div>
  );
}

"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { campaignApi } from "@/lib/campaign-api";
import {
  whatsAppAccountApi,
  type WhatsAppAccount,
  getApprovedWhatsAppTemplates,
  type ApprovedWhatsAppTemplate,
} from "@/lib/whatsapp-account-api";
import { Button } from "@/components/ui/button";
import TemplatePreview from "@/components/campaigns/TemplatePreview";

function EditCampaignContent() {
  const params = useParams();
  const router = useRouter();
  const campaignId = String(params.campaignId);

  const [organization, setOrganization] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
  const [whatsAppAccount, setWhatsAppAccount] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [templates, setTemplates] = useState<ApprovedWhatsAppTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState("");

  const [templateVariables, setTemplateVariables] = useState<string[]>([]);
  const [headerTextVariables, setHeaderTextVariables] = useState<string[]>([]);
  const [headerImageUrl, setHeaderImageUrl] = useState("");

  const [templateName, setTemplateName] = useState("");
  const [languageCode, setLanguageCode] = useState("en_US");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCampaign() {
      try {
        const result = await campaignApi.getCampaign(campaignId);
        const campaign = result.campaign;

        if (!active) return;

        if (!["draft", "completed", "failed"].includes(campaign.status)) {
          setError("Only draft, completed, or failed campaigns can be edited.");
          return;
        }

        const orgId = campaign.organization._id;

        setOrganization(orgId);
        setOrganizationName(campaign.organization.name);
        setName(campaign.name);
        setDescription(campaign.description || "");

        setTemplateVariables(campaign.templateVariables ?? []);
        setHeaderTextVariables(campaign.headerTextVariables ?? []);
        setHeaderImageUrl(campaign.headerImageUrl ?? "");

        setTemplateName(campaign.templateName);
        setLanguageCode(campaign.languageCode);
        setWhatsAppAccount(campaign.whatsAppAccount._id);

        const accountResult = await whatsAppAccountApi.list(orgId);

        if (active) {
          setAccounts(
            accountResult.accounts.filter(
              (account) => account.status === "connected" && account.isActive,
            ),
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load campaign",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadCampaign();

    return () => {
      active = false;
    };
  }, [campaignId]);

  useEffect(() => {
    setTemplates([]);
    setTemplatesError("");

    if (!whatsAppAccount) {
      setTemplatesLoading(false);
      return;
    }

    let active = true;
    setTemplatesLoading(true);

    getApprovedWhatsAppTemplates(whatsAppAccount)
      .then((result) => {
        console.log(
          "[APPROVED WHATSAPP TEMPLATES]",
          result.templates.map((t) => ({
            name: t.name,
            language: t.language,
            status: t.status,
          }))
        );

        if (active) setTemplates(result.templates);
      })
      .catch((err) => {
        if (active) {
          setTemplatesError(
            err instanceof Error ? err.message : "Unable to load templates",
          );
        }
      })
      .finally(() => {
        if (active) setTemplatesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [whatsAppAccount]);

  function handleAccountChange(value: string) {
    if (value === whatsAppAccount) return;

    setWhatsAppAccount(value);
    setTemplateName("");
    setLanguageCode("en_US");
    setTemplateVariables([]);
    setHeaderTextVariables([]);
    setHeaderImageUrl("");
    setTemplates([]);
  }

  function handleTemplateChange(value: string) {
    const selected = templates.find((t) => `${t.name}|${t.language}` === value);

    if (!selected) return;

    if (selected.name !== templateName || selected.language !== languageCode) {
      setTemplateVariables([]);
      setHeaderTextVariables([]);
      setHeaderImageUrl("");
    }

    setTemplateName(selected.name);
    setLanguageCode(selected.language);
  }

  const selectedTemplate = templates.find(
    (t) => t.name === templateName && t.language === languageCode,
  );

  const header = selectedTemplate?.components.find((c) => c.type === "HEADER");

  const headerFormat = header?.format?.toUpperCase();

  const unsupportedHeader = Boolean(
    headerFormat && !["TEXT", "IMAGE"].includes(headerFormat),
  );

  const hasUnsupportedDynamicButtons = Boolean(
    selectedTemplate?.components
      .find((c) => c.type === "BUTTONS")
      ?.buttons?.some(
        (button) =>
          button.type?.toUpperCase() === "URL" &&
          /\{\{\d+\}\}/.test(button.url ?? ""),
      ),
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !selectedTemplate ||
      unsupportedHeader ||
      hasUnsupportedDynamicButtons
    ) {
      setError("Select a supported approved WhatsApp template.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await campaignApi.update(campaignId, {
        whatsAppAccount,
        name,
        description,
        templateName,
        languageCode,
        templateVariables,
        headerTextVariables,
        headerImageUrl: headerFormat === "IMAGE" ? headerImageUrl : "",
      });

      router.push("/admin/campaigns");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update campaign",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-6">Loading campaign...</div>;
  }

  return (
    <div className="w-full max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Edit Campaign</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your campaign configuration. No messages will be sent while
          editing.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <label className="text-sm font-medium">Organization</label>
          <input
            className="w-full rounded-md border bg-muted p-3"
            value={organizationName}
            disabled
            readOnly
          />
          <p className="text-xs text-muted-foreground">
            Organization cannot be changed after campaign creation.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">WhatsApp Account</label>
          <select
            className="w-full rounded-md border bg-background p-3"
            value={whatsAppAccount}
            onChange={(e) => handleAccountChange(e.target.value)}
            required
          >
            <option value="">Select WhatsApp Account</option>
            {accounts.map((account) => (
              <option key={account._id} value={account._id}>
                {account.name} ({account.displayPhoneNumber})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Campaign Name</label>
          <input
            className="w-full rounded-md border bg-background p-3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={150}
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Description</label>
          <textarea
            className="w-full rounded-md border bg-background p-3"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            rows={4}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">WhatsApp Template</label>
          <select
            className="w-full rounded-md border bg-background p-3"
            value={selectedTemplate ? `${templateName}|${languageCode}` : ""}
            onChange={(e) => handleTemplateChange(e.target.value)}
            disabled={!whatsAppAccount || templatesLoading}
            required
          >
            <option value="">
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
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Language Code</label>
          <input
            className="w-full rounded-md border bg-muted p-3"
            value={languageCode}
            readOnly
            required
          />
        </div>

        <TemplatePreview
          template={selectedTemplate}
          variables={templateVariables}
          onChange={setTemplateVariables}
          headerTextVariables={headerTextVariables}
          onHeaderTextVariablesChange={setHeaderTextVariables}
          headerImageUrl={headerImageUrl}
          onHeaderImageUrlChange={setHeaderImageUrl}
        />

        {unsupportedHeader && (
          <p className="text-sm text-red-600">
            This template uses an unsupported header format.
          </p>
        )}

        {hasUnsupportedDynamicButtons && (
          <p className="text-sm text-red-600">
            Dynamic URL button parameters are not supported yet.
          </p>
        )}

        {templatesError && (
          <p className="text-sm text-red-600">{templatesError}</p>
        )}

        {error && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <Button
            type="submit"
            disabled={
              saving ||
              !organization ||
              !whatsAppAccount ||
              templatesLoading ||
              !selectedTemplate ||
              unsupportedHeader ||
              hasUnsupportedDynamicButtons
            }
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/admin/campaigns")}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function EditCampaignPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading...</div>}>
      <EditCampaignContent />
    </Suspense>
  );
}

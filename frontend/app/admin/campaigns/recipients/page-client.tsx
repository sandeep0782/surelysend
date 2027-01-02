"use client";
import { useWorkspaceUser } from "@/components/organization/workspace-context";

import {
  CampaignAudienceTabs,
  CampaignAudiencePicker,
  type CampaignAudienceMode,
} from "@/components/contacts/campaign-audience-picker";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { campaignApi, type Campaign } from "@/lib/campaign-api";
import {
  campaignRecipientApi,
  organizationCampaignRecipientApi,
  type CampaignRecipient,
  type CampaignImportResult,
} from "@/lib/campaign-recipient-api";
import { Button } from "@/components/ui/button";
import { contactApi, type Contact } from "@/lib/contact-api";
import {
  hasUsableWhatsAppPermission,
  isWhatsAppUnsubscribed,
} from "@/components/contacts/whatsapp-subscription-status";

function CampaignRecipientsContent({
  organizationMode = false,
  fixedCampaignId,
}: {
  organizationMode?: boolean;
  fixedCampaignId?: string;
}) {
  const tenant = useWorkspaceUser();
  const [organizationCanWrite, setOrganizationCanWrite] = useState(false);

  useEffect(() => {
    if (!organizationMode) return;
    let active = true;

    fetch("/api/proxy/auth/me", {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Authentication required");
        return response.json();
      })
      .then((result) => {
        if (active) {
          setOrganizationCanWrite(
            ["organization-admin", "campaign-manager"].includes(result.user?.role)
          );
        }
      })
      .catch(() => {
        if (active) setOrganizationCanWrite(false);
      });

    return () => { active = false; };
  }, [organizationMode]);

  const recipientApi = organizationMode
    ? organizationCampaignRecipientApi
    : campaignRecipientApi;
  const searchParams = useSearchParams();
  const requestedCampaignId = fixedCampaignId || searchParams.get("campaignId");
  const [masterContacts, setMasterContacts] = useState<Contact[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [contactPage, setContactPage] = useState(1);
  const [contactPages, setContactPages] = useState(1);
  const [contactTotal, setContactTotal] = useState(0);
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [addingContacts, setAddingContacts] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactMessage, setContactMessage] = useState("");

  const [editingId, setEditingId] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignId, setCampaignId] = useState("");

  const [audienceMode, setAudienceMode] =
    useState<CampaignAudienceMode>("all");

  async function addAudienceSelection(
    selection: "all" | "groups",
    groupIds: string[]
  ) {
    if (
      (organizationMode && !organizationCanWrite) ||
      !campaignId ||
      addingContacts
    ) return;

    setAddingContacts(true);
    setContactError("");
    setContactMessage("");

    try {
      const response = await fetch(
        (organizationMode ? "/api/proxy/organization-campaigns/" : "/api/proxy/campaigns/") +
        encodeURIComponent(campaignId) +
        "/recipients/audience-selection",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            selection,
            groupIds,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to add recipients."
        );
      }

      setContactMessage(
        `${result.inserted} recipients added. ` +
        `${result.duplicates} already present. ` +
        `Total recipients: ${result.totalRecipients}.`
      );

      setSelectedContacts([]);

      await loadRecipients(campaignId, 1);
    } catch (error) {
      setContactError(
        error instanceof Error
          ? error.message
          : "Unable to add recipients."
      );
    } finally {
      setAddingContacts(false);
    }
  }

  const [recipients, setRecipients] = useState<CampaignRecipient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] =
    useState<CampaignImportResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [manualPhone, setManualPhone] = useState("");
  const [manualName, setManualName] = useState("");
  const [permissionSource, setPermissionSource] = useState("");
  const [permissionDate, setPermissionDate] = useState("");
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [addingManual, setAddingManual] = useState(false);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs2 = [requestedCampaignId, organizationMode];
  const [previousResetInputs2, setPreviousResetInputs2] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs2 === null || resetInputs2.some((value, index) => !Object.is(value, previousResetInputs2[index]))) {
    setPreviousResetInputs2(resetInputs2);
    setCampaignId(""); setCampaigns([]); setError(requestedCampaignId ? "" : "Open a campaign from the Campaigns table.");
  }
  useEffect(() => {
    let cancelled = false;

    if (!requestedCampaignId) {

      return;
    }

    const loadCampaigns = organizationMode
      ? fetch("/api/proxy/organization-campaigns/" + encodeURIComponent(requestedCampaignId), {
          credentials: "include", cache: "no-store",
        }).then(async response => {
          const result = await response.json();
          if (!response.ok || !result.campaign) throw new Error(result.message || "Unable to load campaign");
          return { campaigns: [result.campaign as Campaign] };
        })
      : campaignApi.list();

    loadCampaigns.then(async result => {
      let campaign = result.campaigns.find(
        item => item._id === requestedCampaignId
      );

      if (!campaign && !organizationMode) {
        const detail = await campaignApi.getCampaign(requestedCampaignId);

        function findCampaign(value: unknown): Campaign | undefined {
          if (!value || typeof value !== "object") return undefined;

          const item = value as Record<string, unknown>;

          if (item._id === requestedCampaignId) {
            return item as unknown as Campaign;
          }

          return findCampaign(item.campaign) ||
            findCampaign(item.data);
        }

        campaign = findCampaign(detail);
      }

      if (cancelled) return;

      if (!campaign) {
        setError("The selected campaign is unavailable.");
        return;
      }

      setCampaigns([campaign]);
      setCampaignId(campaign._id);

    }).catch(err => {
      if (!cancelled) {
        setError(err.message || "Unable to load campaign.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [requestedCampaignId, organizationMode]);

  async function loadRecipients(id: string, pageNumber = 1) {
    setLoading(true);
    try {
      const result = await recipientApi.list(id, pageNumber);
      setRecipients(result.recipients);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
      setPage(result.pagination.page);
    } finally {
      setLoading(false);
    }
  }
  const [recipientScope, setRecipientScope] = useState("");
  const currentRecipientScope = String(organizationMode) + ":" + campaignId;
  if (recipientScope !== currentRecipientScope) {
    setRecipientScope(currentRecipientScope);
    setRecipients([]);
    setEditingId("");
    setTotal(0);
    setPage(1);
    setTotalPages(0);
    setLoading(Boolean(campaignId));
  }
  useEffect(() => {
    if (!campaignId) return;
    let active = true;
    recipientApi.list(campaignId, 1).then((result: Awaited<ReturnType<typeof recipientApi.list>>) => {
      if (!active) return;
      setRecipients(result.recipients);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
      setPage(result.pagination.page);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : "Unable to load recipients");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [campaignId, recipientApi]);

  const selectedCampaign = campaigns.find(
    c => c._id === campaignId &&
         c._id === requestedCampaignId
  );
  const canManageRecipients = !organizationMode ||
    (organizationCanWrite && selectedCampaign?.status === "draft");

  const contactsOrganizationId = selectedCampaign?.organization?._id;
  const contactsScope = [contactsOrganizationId, contactPage, contactSearch, organizationMode];
  const [previousContactsScope, setPreviousContactsScope] = useState<readonly unknown[] | null>(null);
  if (previousContactsScope === null || contactsScope.some((value,index) => !Object.is(value, previousContactsScope[index]))) {
    setPreviousContactsScope(contactsScope);
    setMasterContacts([]);
    setLoadingContacts(Boolean(organizationMode || contactsOrganizationId));
    setContactError("");
  }

  useEffect(() => {
    const organizationId = contactsOrganizationId;
    if (!organizationMode && !organizationId) return;
    let cancelled = false;

    contactApi.list({
      ...(organizationMode ? {} : { organizationId }),
      page: contactPage,
      limit: 20,
      search: contactSearch,
    }).then((result) => {
      if (cancelled) return;
      setMasterContacts(result.contacts);
      setContactTotal(result.pagination.total);
      setContactPages(result.pagination.totalPages);
    }).catch((err) => {
      if (!cancelled) setContactError(err.message);
    }).finally(() => {
      if (!cancelled) setLoadingContacts(false);
    });

    return () => { cancelled = true; };
  }, [contactsOrganizationId, contactPage, contactSearch, organizationMode]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs5 = [campaignId];
  const [previousResetInputs5, setPreviousResetInputs5] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs5 === null || resetInputs5.some((value, index) => !Object.is(value, previousResetInputs5[index]))) {
    setPreviousResetInputs5(resetInputs5);
    setSelectedContacts([]);
    setContactPage(1);
    setContactMessage("");
  }

  const eligibleContacts = masterContacts.filter(hasUsableWhatsAppPermission);

  const allPageSelected = eligibleContacts.length > 0 &&
    eligibleContacts.every((c) => selectedContacts.includes(c._id));

  async function selectAllMasterContacts() {
    if (!campaignId || !canManageRecipients || loadingContacts ||
        addingContacts) return;

    const organizationId = selectedCampaign?.organization?._id;

    if (!organizationMode && !organizationId) {
      setContactError("Select a campaign organization first");
      return;
    }

    setLoadingContacts(true);
    setContactError("");
    setContactMessage("");

    try {
      const ids: string[] = [];
      let pageNumber = 1;
      let totalPages = 1;

      do {
        const result = await contactApi.list({
          ...(organizationMode ? {} : { organizationId }),
          page: pageNumber,
          limit: 100,
          search: contactSearch,
        });

        ids.push(
          ...result.contacts
            .filter(hasUsableWhatsAppPermission)
            .map((contact) => contact._id)
        );

        totalPages = result.pagination.totalPages;
        pageNumber++;
      } while (pageNumber <= totalPages);

      setSelectedContacts([...new Set(ids)]);
      setContactMessage(
        `${new Set(ids).size} eligible contacts selected. Click Add Selected to Campaign.`
      );
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : "Unable to select contacts"
      );
    } finally {
      setLoadingContacts(false);
    }
  }

  async function addSelectedMasterContacts() {
    if (!campaignId || selectedContacts.length === 0 || addingContacts) return;

    setAddingContacts(true);
    setContactError("");
    setContactMessage("");

    let inserted = 0;
    let duplicates = 0;
    let eligible = 0;

    try {
      for (let i = 0; i < selectedContacts.length; i += 500) {
        const batch = selectedContacts.slice(i, i + 500);

        const result = await recipientApi.fromContacts(campaignId, batch);

        inserted += result.inserted;
        duplicates += result.duplicates;
        eligible += result.eligible;

        setContactMessage(
          `Processing ${Math.min(i + 500, selectedContacts.length)} / ${selectedContacts.length}`
        );
      }

      setContactMessage(
        `Completed. Added: ${inserted}, Duplicates: ${duplicates}, Eligible: ${eligible}`
      );

      setSelectedContacts([]);
      await loadRecipients(campaignId, 1);
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : "Unable to add contacts"
      );
    } finally {
      setAddingContacts(false);
    }
  }

  function startEdit(recipient: CampaignRecipient) {
    setEditingId(recipient._id);
    setEditName(recipient.name || "");
    setEditPhone(recipient.phoneNumber);
    setError("");
    setMessage("");
  }

  async function saveEdit() {
    if (!campaignId || !editingId || savingEdit) return;

    setSavingEdit(true);
    setError("");
    setMessage("");

    try {
      await recipientApi.update(campaignId, editingId, {
        name: editName.trim(),
        phoneNumber: editPhone.trim(),
      });

      setEditingId("");
      setMessage("Recipient updated successfully.");
      await loadRecipients(campaignId, page);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update recipient."
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteRecipient(recipient: CampaignRecipient) {
    if (!campaignId || deletingId) return;

    const confirmed = window.confirm(
      `Remove ${recipient.name || recipient.phoneNumber} from this campaign?\n\nThe Master Contact and historical reports will remain unchanged.`
    );

    if (!confirmed) return;

    setDeletingId(recipient._id);
    setError("");
    setMessage("");

    try {
      const result = await recipientApi.delete(
        campaignId,
        recipient._id
      );

      setMessage(result.message);

      const nextPage =
        recipients.length === 1 && page > 1 ? page - 1 : page;

      await loadRecipients(campaignId, nextPage);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete recipient."
      );
    } finally {
      setDeletingId("");
    }
  }

  async function addManualRecipient(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!campaignId || !canManageRecipients || addingManual ||
        !["draft", "completed", "failed"].includes(selectedCampaign?.status || "")) return;

    const phoneNumber = manualPhone.trim().replace(/[+\\s()-]/g, "");

    setError("");
    setMessage("");

    if (!/^[1-9][0-9]{7,14}$/.test(phoneNumber)) {
      setError("Enter a valid phone number including country code.");
      return;
    }

    const recordedAt = new Date(permissionDate);

    if (!permissionConfirmed || !permissionSource.trim() ||
        !Number.isFinite(recordedAt.getTime()) ||
        recordedAt.getTime() > Date.now()) {
      setError("Enter valid existing WhatsApp permission details.");
      return;
    }

    setAddingManual(true);

    try {
      const result = await recipientApi.add(campaignId, [{
        phoneNumber,
        name: manualName.trim(),
        optedIn: true,
        optInSource: permissionSource.trim(),
        optedInAt: recordedAt.toISOString(),
      }]);

      if (!result.success) {
        throw new Error(result.message || "Unable to add recipient.");
      }

      await loadRecipients(campaignId, 1);
      setMessage(result.message || "Recipient request processed.");
      setManualPhone("");
      setManualName("");
      setPermissionSource("");
      setPermissionDate("");
      setPermissionConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add recipient.");
    } finally {
      setAddingManual(false);
    }
  }

  function downloadTemplate() {
    const headers = [
      "phoneNumber",
      "name",
      "optedIn",
      "optInSource",
      "optedInAt",
    ];

    const csv = headers.join(",") + "\n";
    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "surelysend_recipient_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!campaignId || !importFile) return;

    setImporting(true);
    setError("");
    setMessage("");
    setImportResult(null);

    try {
      const result = await recipientApi.importFile(
        campaignId,
        importFile
      );

      setImportResult(result);
      setImportFile(null);
      await loadRecipients(campaignId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  if (!selectedCampaign) {
    return (
      <div className="w-full space-y-4 p-6">
        <h1 className="text-2xl font-bold">Campaign Recipients</h1>

        <div className="rounded-lg border p-6 text-sm">
          {error || "Loading selected campaign..."}
        </div>

        <a
          href={organizationMode ? "/dashboard/campaigns" : "/admin/campaigns"}
          className="text-sm font-medium text-indigo-600"
        >
          ← Back to Campaigns
        </a>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Campaign Recipients</h1>

        {campaignId && (
          <div className="flex justify-end">
            <a
              href={
                organizationMode
                  ? `/dashboard/campaigns/${campaignId}`
                  : `/admin/campaigns/${campaignId}`
              }
              className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Next →
            </a>
          </div>
        )}
      </div>

      {(!organizationMode || organizationCanWrite) &&
        (tenant?.organization._id || selectedCampaign?.organization?._id) && selectedCampaign && (
        <div className="space-y-4">
          <CampaignAudienceTabs
            mode={audienceMode}
            disabled={addingContacts}
            onChange={mode => {
              setAudienceMode(mode);
              setSelectedContacts([]);
              setContactMessage("");
              setContactError("");
            }}
          />

          {audienceMode !== "individual" && (
            <>
              <CampaignAudiencePicker
                key={campaignId}
                organizationId={
                  tenant?.organization._id || selectedCampaign.organization?._id || ""
                }
                mode={audienceMode}
                channel="whatsapp"
                disabled={
                  addingContacts ||
                  !canManageRecipients ||
                  !["draft", "completed", "failed"].includes(
                    selectedCampaign.status
                  )
                }
                onAdd={addAudienceSelection}
              />

              {contactMessage && (
                <p role="status"
                  className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">
                  {contactMessage}
                </p>
              )}

              {contactError && (
                <p role="alert"
                  className="rounded-md bg-red-50 p-3 text-sm text-red-700">
                  {contactError}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {canManageRecipients &&
        ["draft", "completed", "failed"].includes(selectedCampaign.status) && (
        <form
          onSubmit={addManualRecipient}
          className="space-y-4 rounded-lg border p-5"
        >
          <h2 className="text-lg font-semibold">Add Phone Number</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span>Phone number with country code</span>
              <input
                type="tel"
                required
                value={manualPhone}
                onChange={e => setManualPhone(e.target.value)}
                placeholder="+91XXXXXXXXXX"
                className="w-full rounded-md border bg-background p-3"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span>Contact name (optional)</span>
              <input
                value={manualName}
                maxLength={150}
                onChange={e => setManualName(e.target.value)}
                placeholder="Contact name"
                className="w-full rounded-md border bg-background p-3"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span>Recorded permission source</span>
              <input
                required
                value={permissionSource}
                onChange={e => setPermissionSource(e.target.value)}
                placeholder="Actual permission source"
                className="w-full rounded-md border bg-background p-3"
              />
            </label>

            <label className="space-y-1 text-sm">
              <span>Permission date and time</span>
              <input
                type="datetime-local"
                required
                value={permissionDate}
                onChange={e => setPermissionDate(e.target.value)}
                className="w-full rounded-md border bg-background p-3"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={permissionConfirmed}
              onChange={e => setPermissionConfirmed(e.target.checked)}
              required
            />
            I confirm this recipient has granted WhatsApp messaging permission.
          </label>

          <Button
            type="submit"
            disabled={addingManual || !permissionConfirmed}
          >
            {addingManual ? "Adding..." : "Add Recipient"}
          </Button>
        </form>
      )}

      {/* Master Contacts Selection */}
      <section className={
        ((!organizationMode || organizationCanWrite) &&
          (tenant?.organization._id || selectedCampaign?.organization?._id) &&
          audienceMode !== "individual"
            ? "hidden " : "") +
        "space-y-4 rounded-lg border p-5"
      }>
        <h2 className="text-lg font-semibold">
          Select from Master Contacts
        </h2>

        <input
          className="w-full rounded-md border bg-background p-3"
          placeholder="Search contacts by name or phone"
          value={contactSearch}
          onChange={(e) => {
            setContactSearch(e.target.value);
            setContactPage(1);
            setSelectedContacts([]);
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Total contacts: {contactTotal} | Selected: {selectedContacts.length}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={!canManageRecipients || loadingContacts || addingContacts}
            onClick={() => void selectAllMasterContacts()}
          >
            Select All Eligible Contacts
          </Button>
          <Button
            type="button"
            disabled={!canManageRecipients || addingContacts || selectedContacts.length === 0}
            onClick={() => void addSelectedMasterContacts()}
          >
            {addingContacts
              ? "Adding..."
              : `Add Selected (${selectedContacts.length}) to Campaign`}
          </Button>
        </div>

        {contactError && <p className="text-sm text-red-600">{contactError}</p>}
        {contactMessage && <p className="text-sm text-green-600">{contactMessage}</p>}

        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">
                  <input
                    type="checkbox"
                    aria-label="Select all eligible contacts on this page"
                    checked={allPageSelected}
                    onChange={(e) => {
                      const ids = eligibleContacts.map((c) => c._id);
                      setSelectedContacts((previous) =>
                        e.target.checked
                          ? [...new Set([...previous, ...ids])]
                          : previous.filter((id) => !ids.includes(id))
                      );
                    }}
                  />
                </th>
                <th className="p-3">Name</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Messaging status</th>
              </tr>
            </thead>
            <tbody>
              {masterContacts.map((contact) => {
                const eligible = eligibleContacts.some(
                  (c) => c._id === contact._id
                );
                return (
                  <tr key={contact._id} className="border-t">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        disabled={!canManageRecipients || !eligible}
                        checked={selectedContacts.includes(contact._id)}
                        onChange={(e) =>
                          setSelectedContacts((previous) =>
                            e.target.checked
                              ? [...new Set([...previous, contact._id])]
                              : previous.filter((id) => id !== contact._id)
                          )
                        }
                      />
                    </td>
                    <td className="p-3">{contact.name || "—"}</td>
                    <td className="p-3">{contact.phoneNumber}</td>
                    <td className="p-3">
                      {isWhatsAppUnsubscribed(contact)
                        ? "Unsubscribed"
                        : eligible
                          ? "Permission recorded"
                          : "Not eligible"}
                    </td>
                  </tr>
                );
              })}
              {!loadingContacts && masterContacts.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-5 text-center">
                    No Master Contacts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {loadingContacts && <p>Loading contacts...</p>}

        <div className="flex items-center justify-between">
          <span className="text-sm">
            Page {contactPage} of {Math.max(contactPages, 1)}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={contactPage <= 1}
              onClick={() => setContactPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={contactPage >= contactPages}
              onClick={() => setContactPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>

      {canManageRecipients && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-5">
          <div>
            <h2 className="text-lg font-semibold">Add contacts</h2>
            <p className="text-sm text-muted-foreground">
              Manage your contact directory, then select contacts for this campaign.
            </p>
          </div>
          <a
            href={organizationMode ? "/dashboard/contacts" : "/admin/contacts"}
            className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Manage Contacts
          </a>
        </section>
      )}

      {canManageRecipients && <form
        onSubmit={handleImport}
        className="space-y-4 rounded-lg border p-5"
      >
        <h2 className="text-lg font-semibold">
          Import Recipients (CSV / Excel)
        </h2>

        <p className="text-sm text-muted-foreground">
          Use a file containing existing, genuine WhatsApp permission records.
        </p>

        <Button
          type="button"
          variant="outline"
          onClick={downloadTemplate}
        >
          Download CSV Template
        </Button>

        <input
          type="file"
          accept=".csv,.xlsx"
          className="w-full rounded-md border p-3"
          onChange={(e) => {
            setImportFile(e.target.files?.[0] || null);
            setImportResult(null);
          }}
        />

        <Button
          type="submit"
          disabled={!campaignId || !importFile || importing}
        >
          {importing ? "Importing..." : "Upload Recipients"}
        </Button>

        {importResult && (
          <div className="grid gap-3 rounded-md border p-4 md:grid-cols-3">
            <p>Total Rows: {importResult.totalRows}</p>
            <p>Inserted: {importResult.inserted}</p>
            <p>Duplicates: {importResult.duplicates}</p>
            <p>Invalid: {importResult.invalid}</p>
            <p>Valid Unique: {importResult.validUnique}</p>
            <p>Total Recipients: {importResult.totalRecipients}</p>
          </div>
        )}
      </form>}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-green-600">{message}</p>}

      <div className="overflow-x-auto rounded-lg border">
        <div className="border-b p-4 font-semibold">
          Recipients ({total})
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/50">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Status</th>
              <th className="p-3">Added</th>
              {canManageRecipients && <th className="p-3">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {recipients.map((recipient) => (
              <tr key={recipient._id} className="border-b">
                <td className="p-3">
                  {editingId === recipient._id ? (
                    <input
                      className="w-full rounded-md border bg-background p-2"
                      value={editName}
                      maxLength={150}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  ) : recipient.name || "—"}
                </td>
                <td className="p-3">
                  {editingId === recipient._id ? (
                    <input
                      className="w-full rounded-md border bg-background p-2"
                      value={editPhone}
                      pattern="[1-9][0-9]{7,14}"
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                  ) : recipient.phoneNumber}
                </td>
                <td className="p-3">{recipient.status}</td>
                <td className="p-3">
                  {new Date(recipient.createdAt).toLocaleDateString()}
                </td>
                {canManageRecipients && <td className="p-3">
                  {editingId === recipient._id ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={
                          savingEdit ||
                          !/^[1-9]\d{7,14}$/.test(editPhone.trim())
                        }
                        onClick={() => void saveEdit()}
                      >
                        {savingEdit ? "Saving..." : "Save"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={savingEdit}
                        onClick={() => setEditingId("")}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEdit(recipient)}
                        disabled={!!deletingId}
                      >
                        Edit
                      </Button>

                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={!!deletingId}
                        onClick={() => void deleteRecipient(recipient)}
                      >
                        {deletingId === recipient._id ? "Deleting..." : "Delete"}
                      </Button>
                    </div>
                  )}
                </td>}
              </tr>
            ))}
            {recipients.length === 0 && (
              <tr>
                <td colSpan={canManageRecipients ? 5 : 4} className="p-5 text-center text-muted-foreground">
                  No recipients found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Page {page} of {Math.max(totalPages, 1)}
        </p>

        <div className="flex gap-3">
          <Button
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => void loadRecipients(campaignId, page - 1)}
          >
            Previous
          </Button>

          <Button
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => void loadRecipients(campaignId, page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function CampaignRecipientsPage({
  organizationMode = false,
  fixedCampaignId,
}: {
  organizationMode?: boolean;
  fixedCampaignId?: string;
}) {
  return (
    <Suspense fallback={<div className="p-6">Loading recipients...</div>}>
      <CampaignRecipientsContent organizationMode={organizationMode} fixedCampaignId={fixedCampaignId} />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Search,
  X,
  Plus,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  listVoiceCampaignContacts,
  listVoiceCampaignRecipients,
  addVoiceCampaignRecipients,
  removeVoiceCampaignRecipient,
  type VoiceCampaignContact,
  type VoiceCampaignRecipient,
  type VoiceCampaign,
} from "@/lib/voice-campaign-api";

type Props = {
  campaign: VoiceCampaign;
  organizationId?: string;
  canManage: boolean;
  onClose: () => void;
};

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50";

const primaryClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50";

export default function VoiceCampaignContacts({
  campaign,
  organizationId,
  canManage,
  onClose,
}: Props) {
  const editable = canManage &&
    ["draft", "completed", "failed", "cancelled"].includes(campaign.status);

  const [tab, setTab] = useState<"recipients" | "contacts">("recipients");
  const [contacts, setContacts] = useState<VoiceCampaignContact[]>([]);
  const [recipients, setRecipients] = useState<VoiceCampaignRecipient[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [recipientTotal, setRecipientTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [campaign._id, organizationId, tab, page, query, refresh];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setLoading(true);
    setError("");
  }
  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        if (tab === "contacts") {
          const result = await listVoiceCampaignContacts(
            page,
            query,
            organizationId,
            controller.signal,
          );

          if (controller.signal.aborted) return;

          setContacts(result.contacts);
          setTotal(result.total);
          setPageSize(result.pageSize);
        } else {
          const result = await listVoiceCampaignRecipients(
            campaign._id,
            page,
            organizationId,
            controller.signal,
          );

          if (controller.signal.aborted) return;

          setRecipients(result.recipients);
          setTotal(result.total);
          setRecipientTotal(result.total);
          setPageSize(result.pageSize);
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setContacts([]);
          setRecipients([]);
          setTotal(0);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load contacts."
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();

    return () => controller.abort();
  }, [campaign._id, organizationId, tab, page, query, refresh]);

  function switchTab(value: "recipients" | "contacts") {
    setTab(value);
    setPage(1);
    setSelected([]);
    setNotice("");
  }

  function toggle(id: string) {
    setSelected(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : previous.length < 1000
          ? [...previous, id]
          : previous
    );
  }

  const allSelected =
    contacts.length > 0 &&
    contacts.every(contact => selected.includes(contact._id));

  function toggleAll() {
    const ids = contacts.map(contact => contact._id);

    setSelected(previous =>
      allSelected
        ? previous.filter(id => !ids.includes(id))
        : [...new Set([...previous, ...ids])].slice(0, 1000)
    );
  }

  async function addContacts() {
    if (!editable || saving || selected.length === 0) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await addVoiceCampaignRecipients(
        campaign._id,
        selected,
        organizationId,
      );

      setRecipientTotal(result.totalRecipients);
      setSelected([]);
      setTab("recipients");
      setPage(1);

      setNotice(
        result.inserted + " contacts added. " +
        result.duplicates + " duplicates skipped."
      );

      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to add contacts."
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeContact(recipient: VoiceCampaignRecipient) {
    if (!editable || saving) return;

    if (!window.confirm("Remove this recipient from the campaign?")) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await removeVoiceCampaignRecipient(
        campaign._id,
        recipient._id,
        organizationId,
      );

      setNotice("Recipient removed.");

      if (recipients.length === 1 && page > 1) {
        setPage(value => value - 1);
      }

      setRefresh(value => value + 1);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove recipient."
      );
    } finally {
      setSaving(false);
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Users size={20} className="text-[#00A878]" />
            Campaign Contacts
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            {campaign.name}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className={buttonClass}
        >
          <X size={16} /> Close
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b p-4">
        <button
          type="button"
          disabled={saving}
          onClick={() => switchTab("recipients")}
          className={tab === "recipients" ? primaryClass : buttonClass}
        >
          Recipients {recipientTotal !== null && "(" + recipientTotal + ")"}
        </button>

        {editable && (
          <button
            type="button"
            disabled={saving}
            onClick={() => switchTab("contacts")}
            className={tab === "contacts" ? primaryClass : buttonClass}
          >
            <Plus size={16} /> Add Master Contacts
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="m-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      {tab === "contacts" && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={event => {
              event.preventDefault();
              setPage(1);
              setQuery(search.trim());
            }}
          >
            <input
              value={search}
              maxLength={100}
              disabled={saving}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search name, phone or city"
              className="rounded-lg border px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />

            <button type="submit" disabled={saving} className={buttonClass}>
              <Search size={16} /> Search
            </button>
          </form>

          <button
            type="button"
            disabled={saving || loading || selected.length === 0}
            onClick={() => void addContacts()}
            className={primaryClass}
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            Add Selected ({selected.length})
          </button>

          <p className="w-full text-xs text-gray-500">
            Select up to 1,000 contacts across pages. Duplicate recipients
            will be skipped.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center gap-2 p-10 text-sm text-gray-500">
          <Loader2 size={18} className="animate-spin" />
          Loading contacts...
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>
                {tab === "contacts" && (
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all contacts on this page"
                      checked={allSelected}
                      disabled={saving || contacts.length === 0}
                      onChange={toggleAll}
                      className="accent-emerald-600"
                    />
                  </th>
                )}

                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone Number</th>

                {tab === "contacts" ? (
                  <th className="px-4 py-3">Location</th>
                ) : (
                  <>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </>
                )}
              </tr>
            </thead>

            <tbody className="divide-y">
              {tab === "contacts" ? (
                contacts.map(contact => (
                  <tr key={contact._id}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
 aria-label={"Select " + (contact.name || contact.phoneNumber)}
                        checked={selected.includes(contact._id)}
                        disabled={saving}
                        onChange={() => toggle(contact._id)}
                        className="accent-emerald-600"
                      />
                    </td>

                    <td className="px-4 py-3">{contact.name || "Unnamed"}</td>
 <td className="px-4 py-3">+{contact.phoneNumber}</td>
                    <td className="px-4 py-3">
                      {[contact.city, contact.state].filter(Boolean).join(", ") || "-"}
                    </td>
                  </tr>
                ))
              ) : (
                recipients.map(recipient => (
                  <tr key={recipient._id}>
                    <td className="px-4 py-3">{recipient.name || "Unnamed"}</td>
 <td className="px-4 py-3">+{recipient.phoneNumber}</td>

                    <td className="px-4 py-3">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs capitalize">
                        {recipient.status}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      {editable && (
                        <button
                          type="button"
                          disabled={saving}
 aria-label={"Remove " + (recipient.name || recipient.phoneNumber)}
                          onClick={() => void removeContact(recipient)}
                          className={buttonClass}
                        >
                          <Trash2 size={15} className="text-red-500" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {total === 0 && !error && (
            <p className="p-10 text-center text-sm text-gray-500">
              {tab === "contacts"
                ? "No matching Master Contacts found."
                : "No recipients added to this campaign yet."}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
        <p className="text-xs text-gray-500">
          {total} records · Page {page} of {pageCount}
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading || saving}
            onClick={() => setPage(value => value - 1)}
            className={buttonClass}
          >
            <ChevronLeft size={16} /> Previous
          </button>

          <button
            type="button"
            disabled={page >= pageCount || loading || saving}
            onClick={() => setPage(value => value + 1)}
            className={buttonClass}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

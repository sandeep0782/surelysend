"use client";

import {
  WhatsAppSubscriptionStatus,
} from "@/components/contacts/whatsapp-subscription-status";


import { useEffect, useState } from "react";
import { contactApi, type Contact } from "@/lib/contact-api";
import {
  organizationApi,
  type Organization,
} from "@/lib/organization-api";
import { Search, RefreshCw, Users } from "lucide-react";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [filterOrganizationSearch, setFilterOrganizationSearch] = useState("");
  const [showFilterOptions, setShowFilterOptions] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [addName, setAddName] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addGender, setAddGender] = useState("");
  const [addCity, setAddCity] = useState("");
  const [addState, setAddState] = useState("");
  const [addOrganization, setAddOrganization] = useState("");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationSearch, setOrganizationSearch] = useState("");
  const [showOrganizationOptions, setShowOrganizationOptions] = useState(false);
  const [organizationError, setOrganizationError] = useState("");

  const [importing, setImporting] = useState(false);
  const [importOrganization, setImportOrganization] = useState("");
  const [importSearch, setImportSearch] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState("");
  const [bulkOptInBusy, setBulkOptInBusy] = useState(false);
  const [bulkOptInResult, setBulkOptInResult] = useState("");

  const [consentTarget, setConsentTarget] = useState<Contact | null>(null);
  const [consentSource, setConsentSource] = useState("");
  const [consentDate, setConsentDate] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState("");

  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editState, setEditState] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const data = await contactApi.list({
          organizationId: organizationId || undefined,
          search,
          page,
          limit: pageSize,
        });

        if (!cancelled) {
          setContacts(data.contacts);
          setTotal(data.pagination.total);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load contacts");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [organizationId, search, page, pageSize, refresh]);

  useEffect(() => {
    let cancelled = false;

    organizationApi.list()
      .then(data => {
        if (!cancelled) setOrganizations(data);
      })
      .catch(err => {
        if (!cancelled) {
          setOrganizationError(
            err instanceof Error ? err.message : "Unable to load organizations"
          );
        }
      });

    return () => { cancelled = true; };
  }, []);

  const filteredOrganizations = organizations.filter(org =>
    org.name.toLowerCase().includes(organizationSearch.toLowerCase())
  );

  async function uploadContacts() {
    if (!importOrganization || !importFile) {
      alert("Select an organization and an Excel/CSV file");
      return;
    }

    setImportBusy(true);
    setImportResult("");

    try {
      const result = await contactApi.import(
        importFile,
        importOrganization
      );

      const summary = result as typeof result & {
        totalRows: number;
        inserted: number;
        duplicates: number;
        invalid: number;
      };

      setImportResult(
        `Total Rows: ${summary.totalRows} | ` +
        `Inserted: ${summary.inserted} | ` +
        `Duplicates: ${summary.duplicates} | ` +
        `Invalid: ${summary.invalid}`
      );
      setRefresh(v => v + 1);
    } catch (err) {
      setImportResult(
        err instanceof Error ? err.message : "Import failed"
      );
    } finally {
      setImportBusy(false);
    }
  }

  async function saveNewContact() {
    if (!addOrganization.trim() || !addPhone.trim()) {
      alert("Organization ID and Phone Number are required");
      return;
    }

    setSaving(true);

    try {
      await contactApi.create({
        organizationId: addOrganization.trim(),
        name: addName.trim(),
        phoneNumber: addPhone.trim(),
        email: addEmail.trim().toLowerCase(),
        gender: addGender.trim(),
        city: addCity.trim(),
        state: addState.trim(),
      });

      setAdding(false);
      setAddName("");
      setAddPhone("");
      setAddEmail("");
      setAddGender("");
      setAddCity("");
      setAddState("");
      setRefresh(v => v + 1);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to add contact");
    } finally {
      setSaving(false);
    }
  }

  function openConsent(contact: Contact) {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);

    setConsentTarget(contact);
    setConsentSource("");
    setConsentDate(local.toISOString().slice(0, 16));
    setConsentConfirmed(false);
    setConsentError("");
  }

  async function saveConsent() {
    if (!consentTarget || !consentConfirmed) return;

    setConsentSaving(true);
    setConsentError("");

    try {
      const date = new Date(consentDate);

      if (
        consentSource.trim().length < 2 ||
        Number.isNaN(date.getTime()) ||
        date > new Date()
      ) {
        throw new Error("Enter a valid consent source and date");
      }

      await contactApi.update(consentTarget._id, {
        optedIn: true,
        optInSource: consentSource.trim(),
        optedInAt: date.toISOString(),
      });

      setConsentTarget(null);
      setRefresh(v => v + 1);
    } catch (err) {
      setConsentError(
        err instanceof Error ? err.message : "Consent update failed"
      );
    } finally {
      setConsentSaving(false);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    setSaving(true);
    try {
      await contactApi.update(editing._id, {
        name: editName,
        phoneNumber: editPhone,
        email: editEmail.trim().toLowerCase(),
        gender: editGender.trim(),
        city: editCity.trim(),
        state: editState.trim(),
      });
      setEditing(null);
      setRefresh(v => v + 1);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      await contactApi.delete(deleting._id);
      setDeleting(null);
      setRefresh(v => v + 1);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-gray-900">
            Master Contacts
          </h1>
          <button
            type="button"
            onClick={async () => {
              try {
                const base =
                  process.env.NEXT_PUBLIC_API_URL ||
                  "http://localhost:6001/api";

                const query = new URLSearchParams({
                  format: "csv",
                });

                if (organizationId) {
                  query.set("organizationId", organizationId);
                }

                const response = await fetch(
                  `${base}/contacts/export?${query.toString()}`,
                  { credentials: "include" }
                );

                if (!response.ok) {
                  const error = await response.json().catch(() => null);
                  throw new Error(
                    error?.message || "Export failed"
                  );
                }

                const blob = await response.blob();
                
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");

                link.href = url;
                link.download = "surelysend_contacts.csv";
                document.body.appendChild(link);
                link.click();
                link.remove();

                URL.revokeObjectURL(url);
              } catch (err) {
                alert(
                  err instanceof Error
                    ? err.message
                    : "Unable to export contacts"
                );
              }
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium"
          >
            Export CSV
          </button>

          <button
            type="button"
            onClick={async () => {
              try {
                const base =
                  process.env.NEXT_PUBLIC_API_URL ||
                  "http://localhost:6001/api";

                const query = new URLSearchParams({
                  format: "xlsx",
                });

                if (organizationId) {
                  query.set("organizationId", organizationId);
                }

                const response = await fetch(
                  `${base}/contacts/export?${query.toString()}`,
                  { credentials: "include" }
                );

                if (!response.ok) {
                  throw new Error("Excel export failed");
                }

                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");

                link.href = url;
                link.download = "surelysend_contacts.xlsx";

                document.body.appendChild(link);
                link.click();
                link.remove();

                URL.revokeObjectURL(url);
              } catch (err) {
                alert(
                  err instanceof Error
                    ? err.message
                    : "Unable to export Excel"
                );
              }
            }}
            className="rounded-lg border border-green-600 px-4 py-2 text-sm font-medium text-green-700"
          >
            Export Excel
          </button>

          <button
            type="button"
            disabled={bulkOptInBusy}
            title={
              "Update eligible contacts with existing consent records"
            }
            onClick={async () => {
              const org = organizations.find(
                o => o._id === organizationId
              );

              setBulkOptInBusy(true);
              setBulkOptInResult("");

              try {
                const response = await fetch(
                  "/api/proxy/contacts/bulk-opt-in",
                  {
                    method: "POST",
                    credentials: "include",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      organizationId,
                      confirm: true,
                    }),
                  }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                  throw new Error(
                    result.message || "Bulk opt-in failed"
                  );
                }

                setBulkOptInResult(
                  `Updated: ${result.updated ?? 0} | ` +
                  `Suppressed excluded: ${
                    result.excludedSuppressed ?? 0
                  }`
                );

                setRefresh(v => v + 1);
              } catch (err) {
                setBulkOptInResult(
                  err instanceof Error
                    ? err.message
                    : "Bulk opt-in failed"
                );
              } finally {
                setBulkOptInBusy(false);
              }
            }}
            className="rounded-lg border border-green-600 px-4 py-2 text-sm font-medium text-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkOptInBusy
              ? "Updating..."
              : "Mark Verified Pending as Opted In"}
          </button>

          <button
            type="button"
            onClick={() => {
              setImportOrganization(organizationId);
              setImportSearch(
                organizations.find(o => o._id === organizationId)?.name || ""
              );
              setImportFile(null);
              setImportResult("");
              setImporting(true);
            }}
            className="rounded-lg border border-indigo-600 px-4 py-2 text-sm font-medium text-indigo-600"
          >
            Import Contacts
          </button>
          <button
            onClick={() => {
              setAddOrganization(organizationId);
              setOrganizationSearch(
                organizations.find(org => org._id === organizationId)?.name || ""
              );
              setShowOrganizationOptions(false);
              setAdding(true);
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
          >
            + Add Contact
          </button>
        </div>
        <p className="mt-1 text-sm text-gray-500">
          Manage organization contacts and WhatsApp consent.
        </p>
        {bulkOptInResult && (
          <p role="status" className="mt-2 text-sm text-gray-700">
            {bulkOptInResult}
          </p>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name, phone, email, gender, city or state"
            className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm"
          />
        </div>

        <div className="relative">
          <input
            value={filterOrganizationSearch}
            onChange={e => {
              setFilterOrganizationSearch(e.target.value);
              setOrganizationId("");
              setPage(1);
              setShowFilterOptions(true);
            }}
            onFocus={() => setShowFilterOptions(true)}
            placeholder="Search organization (blank = all)"
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
          />

          {filterOrganizationSearch && (
            <button
              type="button"
              onClick={() => {
                setFilterOrganizationSearch("");
                setOrganizationId("");
                setShowFilterOptions(false);
                setPage(1);
              }}
              className="absolute right-3 top-2 text-gray-400"
            >
              ×
            </button>
          )}

          {showFilterOptions && (
            <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border bg-white shadow-lg">
              {organizations
                .filter(org =>
                  org.name.toLowerCase().includes(
                    filterOrganizationSearch.toLowerCase()
                  )
                )
                .map(org => (
                  <button
                    type="button"
                    key={org._id}
                    onClick={() => {
                      setOrganizationId(org._id);
                      setFilterOrganizationSearch(org.name);
                      setShowFilterOptions(false);
                      setPage(1);
                    }}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-indigo-50"
                  >
                    {org.name}
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Users className="size-4" />
            Contacts ({total})
          </div>
          {loading && <RefreshCw className="size-4 animate-spin text-gray-400" />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Gender</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Consent</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact._id} className="border-t">
                  <td className="px-4 py-3">{contact.name || "—"}
                    <WhatsAppSubscriptionStatus
                      contact={contact}
                    />
                  </td>
                  <td className="px-4 py-3">{contact.phoneNumber}</td>
                  <td className="px-4 py-3">{contact.email || "—"}</td>
                  <td className="px-4 py-3">{contact.gender || "—"}</td>
                  <td className="px-4 py-3">{contact.city || "—"}</td>
                  <td className="px-4 py-3">{contact.state || "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {organizations.find(
  org => org._id === contact.organization
)?.name || contact.organization}
                  </td>
                  <td className="px-4 py-3">
                    {contact.consentStatus === "opted_out" ? (
                      <span className="font-medium text-red-600">
                        Opted Out
                      </span>
                    ) : contact.optedIn ? (
                      <span className="font-medium text-green-700">
                        Opted In
                      </span>
                    ) : contact.isActive ? (
                      <button
                        type="button"
                        className="text-amber-700 underline hover:text-amber-900"
                        onClick={() => openConsent(contact)}
                      >
                        Pending Consent
                      </button>
                    ) : (
                      <span className="text-gray-500">
                        Pending Consent
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {contact.isActive ? "Active" : "Inactive"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditing(contact);
                          setEditName(contact.name || "");
                          setEditPhone(contact.phoneNumber);
                          setEditEmail(contact.email || "");
                          setEditGender(contact.gender || "");
                          setEditCity(contact.city || "");
                          setEditState(contact.state || "");
                        }}
                        className="rounded border px-3 py-1 text-xs hover:bg-gray-50"
                      >
                        Edit
                      </button>
                      {contact.isActive && (
                        <button
                          onClick={() => setDeleting(contact)}
                          className="rounded border border-red-200 px-3 py-1 text-xs text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && contacts.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-gray-500">
                    No contacts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t p-4 text-sm">
          <div className="flex items-center gap-3">
            <span>{total} total contacts</span>
            <label className="flex items-center gap-2 text-sm">
              Show
              <select
                value={pageSize}
                onChange={e => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded border border-gray-200 px-2 py-1"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 py-1.5">Page {page}</span>
            <button
              disabled={page * pageSize >= total || loading}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {consentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">
              Confirm WhatsApp Consent
            </h2>

            <p className="text-sm text-gray-600">
              {consentTarget.name || consentTarget.phoneNumber}
            </p>

            <label className="block text-sm">
              Consent Source
              <select
                className="mt-1 w-full rounded border p-2"
                value={consentSource}
                onChange={e => setConsentSource(e.target.value)}
              >
                <option value="">Select Consent Source</option>
                <option value="Website Signup">Website Signup</option>
                <option value="WhatsApp Chat">WhatsApp Chat</option>
                <option value="Customer Registration Form">Customer Registration Form</option>
                <option value="Checkout Opt-in">Checkout Opt-in</option>
                <option value="In-store Consent">In-store Consent</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label className="block text-sm">
              Consent Date & Time
              <input
                type="datetime-local"
                className="mt-1 w-full rounded border p-2"
                value={consentDate}
                onChange={e => setConsentDate(e.target.value)}
              />
            </label>

            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={consentConfirmed}
                onChange={e => setConsentConfirmed(e.target.checked)}
              />
              I confirm this customer has actually agreed to receive
              WhatsApp messages.
            </label>

            {consentError && (
              <p className="text-sm text-red-600">{consentError}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={consentSaving}
                onClick={() => setConsentTarget(null)}
                className="rounded border px-4 py-2"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  consentSaving ||
                  !consentConfirmed ||
                  consentSource.trim().length < 2 ||
                  !consentDate
                }
                onClick={() => void saveConsent()}
                className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50"
              >
                {consentSaving ? "Saving..." : "Save Opt-in"}
              </button>
            </div>
          </div>
        </div>
      )}

      {importing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">
              Import Contacts
            </h2>

            <label className="mb-1 block text-sm">
              Organization
            </label>

            <input
              list="import-organizations"
              value={importSearch}
              onChange={e => {
                const name = e.target.value;
                setImportSearch(name);
                setImportOrganization(
                  organizations.find(o => o.name === name)?._id || ""
                );
              }}
              placeholder="Search organization name"
              className="mb-3 w-full rounded border p-2"
            />

            <datalist id="import-organizations">
              {organizations.map(o => (
                <option key={o._id} value={o.name} />
              ))}
            </datalist>

            <button
              type="button"
              onClick={() => {
                const csv = [
                  "Phone Number,Name,Email,Gender,City,State"
                ].join(String.fromCharCode(13, 10)) + String.fromCharCode(13, 10);

                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "surelysend_contacts_template.csv";
                link.click();
                URL.revokeObjectURL(url);
              }}
              className="mb-4 text-sm font-medium text-indigo-600 underline"
            >
              Download Sample CSV Template
            </button>

            <label className="mb-1 block text-sm">
              Excel or CSV File
            </label>

            <input
              type="file"
              accept=".xlsx,.csv"
              onChange={e =>
                setImportFile(e.target.files?.[0] || null)
              }
              className="mb-3 w-full rounded border p-2 text-sm"
            />

            <p className="mb-3 text-xs text-gray-500">
              Required: phoneNumber. Optional: name, email, gender, city, state.
              Use international phone numbers without +.
              Imported contacts default to no marketing consent.
            </p>

            {importResult && (
              <p className="mb-4 break-words rounded bg-gray-100 p-3 text-sm">
                {importResult}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setImporting(false)}
                disabled={importBusy}
                className="rounded border px-4 py-2"
              >
                Close
              </button>

              <button
                onClick={uploadContacts}
                disabled={importBusy || !importOrganization || !importFile}
                className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50"
              >
                {importBusy ? "Importing..." : "Import"}
              </button>
            </div>
          </div>
        </div>
      )}

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Add Contact</h2>

            <label className="mb-1 block text-sm">
              Organization
            </label>

            <div className="relative mb-4">
              <input
                className="w-full rounded border p-2"
                value={organizationSearch}
                onFocus={() => setShowOrganizationOptions(true)}
                onChange={e => {
                  setOrganizationSearch(e.target.value);
                  setAddOrganization("");
                  setShowOrganizationOptions(true);
                }}
                placeholder="Search organization name..."
              />

              {showOrganizationOptions && (
                <div className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded border bg-white shadow-lg">
                  {filteredOrganizations.map(org => (
                    <button
                      type="button"
                      key={org._id}
                      onClick={() => {
                        setAddOrganization(org._id);
                        setOrganizationSearch(org.name);
                        setShowOrganizationOptions(false);
                      }}
                      className="block w-full px-3 py-2 text-left text-sm hover:bg-indigo-50"
                    >
                      {org.name}
                    </button>
                  ))}

                  {filteredOrganizations.length === 0 && (
                    <p className="p-3 text-sm text-gray-500">
                      No organizations found
                    </p>
                  )}
                </div>
              )}

              {organizationError && (
                <p className="mt-1 text-xs text-red-600">
                  {organizationError}
                </p>
              )}
            </div>

            <label className="mb-1 block text-sm">Name</label>
            <input
              className="mb-4 w-full rounded border p-2"
              value={addName}
              onChange={e => setAddName(e.target.value)}
              placeholder="Contact name"
            />

            <label className="mb-1 block text-sm">Phone Number</label>
            <input
              className="mb-2 w-full rounded border p-2"
              value={addPhone}
              onChange={e => setAddPhone(e.target.value)}
              placeholder="919876543210"
            />

            <label className="mb-1 block text-sm">Email (Optional)</label>
            <input
              type="email"
              className="mb-4 w-full rounded border p-2"
              value={addEmail}
              onChange={e => setAddEmail(e.target.value)}
              placeholder="customer@example.com"
            />

            <label className="mb-1 block text-sm">Gender (Optional)</label>
            <select
              className="mb-4 w-full rounded border p-2"
              value={addGender}
              onChange={e => setAddGender(e.target.value)}
            >
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>

            <label className="mb-1 block text-sm">City (Optional)</label>
            <input
              className="mb-4 w-full rounded border p-2"
              value={addCity}
              onChange={e => setAddCity(e.target.value)}
              placeholder="City"
            />

            <label className="mb-1 block text-sm">State (Optional)</label>
            <input
              className="mb-4 w-full rounded border p-2"
              value={addState}
              onChange={e => setAddState(e.target.value)}
              placeholder="State"
            />


            <p className="mb-5 text-xs text-gray-500">
              Contact will be created without WhatsApp marketing consent.
            </p>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAdding(false)}
                disabled={saving}
                className="rounded border px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={saveNewContact}
                disabled={saving}
                className="rounded bg-indigo-600 px-4 py-2 text-white"
              >
                {saving ? "Saving..." : "Add Contact"}
              </button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Edit Contact</h2>
            <label className="mb-1 block text-sm">Name</label>
            <input
              className="mb-4 w-full rounded border p-2"
              value={editName}
              onChange={e => setEditName(e.target.value)}
            />
            <label className="mb-1 block text-sm">Phone Number</label>
            <input
              className="mb-5 w-full rounded border p-2"
              value={editPhone}
              onChange={e => setEditPhone(e.target.value)}
            />
            <label className="mb-1 block text-sm">Email (Optional)</label>
            <input
              type="email"
              className="mb-5 w-full rounded border p-2"
              value={editEmail}
              onChange={e => setEditEmail(e.target.value)}
              placeholder="customer@example.com"
            />

            <label className="mb-1 block text-sm">Gender (Optional)</label>
            <select
              className="mb-4 w-full rounded border p-2"
              value={editGender}
              onChange={e => setEditGender(e.target.value)}
            >
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>

            <label className="mb-1 block text-sm">City (Optional)</label>
            <input
              className="mb-4 w-full rounded border p-2"
              value={editCity}
              onChange={e => setEditCity(e.target.value)}
              placeholder="City"
            />

            <label className="mb-1 block text-sm">State (Optional)</label>
            <input
              className="mb-4 w-full rounded border p-2"
              value={editState}
              onChange={e => setEditState(e.target.value)}
              placeholder="State"
            />

            <div className="flex justify-end gap-2">
              <button onClick={() => setEditing(null)} disabled={saving}
                className="rounded border px-4 py-2">Cancel</button>
              <button onClick={saveEdit} disabled={saving}
                className="rounded bg-indigo-600 px-4 py-2 text-white">
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Delete Contact?</h2>
            <p className="my-4 text-sm text-gray-600">
              {deleting.phoneNumber} will be deactivated and excluded
              from future campaigns. Campaign history will remain.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleting(null)} disabled={saving}
                className="rounded border px-4 py-2">Cancel</button>
              <button onClick={confirmDelete} disabled={saving}
                className="rounded bg-red-600 px-4 py-2 text-white">
                {saving ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

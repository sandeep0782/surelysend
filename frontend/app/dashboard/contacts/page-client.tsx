"use client";

import {
  WhatsAppSubscriptionStatus,
} from "@/components/contacts/whatsapp-subscription-status";


import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2, ChevronLeft, ChevronRight, Download, FileSpreadsheet,
  Loader2, Pencil, Plus, RefreshCw, Search, ShieldCheck,
  Trash2, Upload, Users, X,
} from "lucide-react";
import { contactApi, type Contact } from "@/lib/contact-api";

type Form = {
  name: string; phoneNumber: string; email: string;
  gender: string; city: string; state: string;
};
const emptyForm: Form = { name: "", phoneNumber: "", email: "", gender: "", city: "", state: "" };
const pageSizes = [20, 50, 100];
const consentSources = ["Website Signup", "WhatsApp Chat", "Customer Registration Form", "Checkout Opt-in", "In-store Consent", "Other"];
const inputClass = "mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#00BF83] focus:ring-2 focus:ring-[#00BF83]/15";
const secondaryButton = "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
const primaryButton = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#008F67] disabled:cursor-not-allowed disabled:opacity-50";

export default function ContactsClient() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [role, setRole] = useState("");
  const [form, setForm] = useState<Form>(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState("");
  const [consentContact, setConsentContact] = useState<Contact | null>(null);
  const [consentSource, setConsentSource] = useState("");
  const [consentDate, setConsentDate] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const canWrite = ["organization-admin", "campaign-manager"].includes(role);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/proxy/auth/me", { credentials: "include", cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Unable to verify permissions");
        return response.json();
      })
      .then(data => { if (!cancelled) setRole(data.user?.role || ""); })
      .catch(() => { if (!cancelled) setRole(""); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    contactApi.list({ search, page, limit: pageSize })
      .then(data => {
        if (!cancelled) {
          setContacts(data.contacts);
          setTotal(data.pagination.total);
        }
      })
      .catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load contacts"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [search, page, pageSize, refresh]);

  const reload = () => setRefresh(v => v + 1);
  const startAdd = () => { setError(""); setForm(emptyForm); setEditing(null); setShowForm(true); };
  const startEdit = (contact: Contact) => {
    setError("");
    setForm({ name: contact.name || "", phoneNumber: contact.phoneNumber, email: contact.email || "", gender: contact.gender || "", city: contact.city || "", state: contact.state || "" });
    setEditing(contact._id);
    setShowForm(true);
  };

  async function saveContact() {
    if (!canWrite) return;
    if (!/^[1-9]\d{7,14}$/.test(form.phoneNumber.trim())) {
      setError("Use an international phone number without + (8–15 digits).");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = { ...form, phoneNumber: form.phoneNumber.trim(), email: form.email.trim().toLowerCase() };
      if (editing) await contactApi.update(editing, payload);
      else await contactApi.create(payload);
      setShowForm(false);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save contact");
    } finally { setSaving(false); }
  }

  async function removeContact(contact: Contact) {
    if (!canWrite || !window.confirm(`Deactivate ${contact.name || contact.phoneNumber}?`)) return;
    setSaving(true);
    setError("");
    try { await contactApi.delete(contact._id); reload(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to deactivate contact"); }
    finally { setSaving(false); }
  }

  async function importContacts() {
    if (!canWrite || !file) return;
    setSaving(true);
    setImportResult("");
    try {
      const result = await contactApi.import(file);
      const summary = result as typeof result & { totalRows?: number; inserted?: number; duplicates?: number; invalid?: number };
      setImportResult(`Rows: ${summary.totalRows ?? "—"} | Imported: ${summary.inserted ?? "—"} | Duplicates: ${summary.duplicates ?? "—"} | Invalid: ${summary.invalid ?? "—"}`);
      setFile(null);
      reload();
    } catch (err) {
      setImportResult(err instanceof Error ? err.message : "Import failed");
    } finally { setSaving(false); }
  }

  function openConsent(contact: Contact) {
    setError("");
    setConsentContact(contact);
    setConsentSource("");
    const now = new Date();
    setConsentDate(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    setConsentConfirmed(false);
  }

  async function saveConsent() {
    if (!canWrite || !consentContact || !consentConfirmed || !consentSource.trim()) return;
    const date = new Date(consentDate);
    if (!consentDate || Number.isNaN(date.getTime()) || date > new Date()) {
      setError("Enter a valid consent date that is not in the future.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await contactApi.update(consentContact._id, { optedIn: true, optInSource: consentSource.trim(), optedInAt: date.toISOString() });
      setConsentContact(null);
      reload();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to record consent"); }
    finally { setSaving(false); }
  }

  const field = (key: keyof Form, label: string) => (
    <label className="block text-sm font-medium text-gray-700" key={key}>
      {label}
      <input className={inputClass} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} />
    </label>
  );

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00A878]">
            <Users className="size-4" /> Organization contacts
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Contacts</h1>
          <p className="mt-1 text-sm text-gray-500">Manage your contact directory and verified WhatsApp consent.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={reload} className={secondaryButton} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          {canWrite && <>
            <button type="button" onClick={() => { setShowImport(true); setImportResult(""); setFile(null); }} className={secondaryButton}>
              <Upload className="size-4" /> Import Contacts
            </button>
            <button type="button" onClick={startAdd} className={primaryButton}>
              <Plus className="size-4" /> Add Contact
            </button>
          </>}
        </div>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-500">Total contacts</span>
            <Users className="size-5 text-[#00A878]" />
          </div>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-gray-900">{total.toLocaleString()}</div>
          <p className="mt-1 text-xs text-gray-500">Matching the current search</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-500">WhatsApp consent</span>
            <ShieldCheck className="size-5 text-[#00A878]" />
          </div>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-gray-900">{contacts.filter(contact => contact.optedIn && contact.isActive).length}</div>
          <p className="mt-1 text-xs text-gray-500">Opted-in contacts on this page only</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Users className="size-4 text-[#00A878]" /> Contact directory</div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <input aria-label="Search contacts" placeholder="Search contacts..." value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#00BF83] focus:ring-2 focus:ring-[#00BF83]/15" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3.5">Name</th>
                <th className="px-4 py-3.5">Phone</th>
                <th className="px-4 py-3.5">Email</th>
                <th className="px-4 py-3.5">Location</th>
                <th className="px-4 py-3.5">Consent</th>
                <th className="px-4 py-3.5">Status</th>
                {canWrite && <th className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {contacts.map(contact => (
                <tr key={contact._id} className="transition hover:bg-gray-50/80">
                  <td className="px-5 py-4 font-medium text-gray-900">{contact.name || "—"}
                    <WhatsAppSubscriptionStatus
                      contact={contact}
                    />
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-gray-700">{contact.phoneNumber}</td>
                  <td className="px-4 py-4 text-gray-600">{contact.email || "—"}</td>
                  <td className="px-4 py-4 text-gray-600">{[contact.city, contact.state].filter(Boolean).join(", ") || "—"}</td>
                  <td className="px-4 py-4">
                    {contact.optedIn ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"><CheckCircle2 className="size-3.5" /> Opted in</span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">Not opted in</span>
                    )}
                  </td>
                  <td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${contact.isActive ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-500"}`}>{contact.isActive ? "Active" : "Inactive"}</span></td>
                  {canWrite && <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      {!contact.optedIn && contact.isActive && <button type="button" onClick={() => openConsent(contact)} className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50">Record consent</button>}
                      <button type="button" onClick={() => startEdit(contact)} aria-label={`Edit ${contact.phoneNumber}`} title="Edit" className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"><Pencil className="size-4" /></button>
                      {contact.isActive && <button type="button" onClick={() => void removeContact(contact)} aria-label={`Deactivate ${contact.phoneNumber}`} title="Deactivate" className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>}
                    </div>
                  </td>}
                </tr>
              ))}
              {!loading && contacts.length === 0 && <tr><td colSpan={canWrite ? 7 : 6} className="px-6 py-16 text-center text-sm text-gray-500">No contacts found. Try another search or add your first contact.</td></tr>}
              {loading && contacts.length === 0 && <tr><td colSpan={canWrite ? 7 : 6} className="px-6 py-16 text-center text-sm text-gray-500"><Loader2 className="mx-auto mb-2 size-5 animate-spin" /> Loading contacts...</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4 text-sm text-gray-600">
          <div className="flex flex-wrap items-center gap-3">
            <span>{total.toLocaleString()} total contacts</span>
            <label className="flex items-center gap-2">Show
              <select aria-label="Contacts per page" className="rounded-lg border border-gray-200 px-2 py-1.5" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}>
                {pageSizes.map(size => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)} className={secondaryButton}><ChevronLeft className="size-4" /> Previous</button>
            <span className="whitespace-nowrap px-1 text-xs">Page {page} of {pages}</span>
            <button type="button" disabled={page >= pages || loading} onClick={() => setPage(current => current + 1)} className={secondaryButton}>Next <ChevronRight className="size-4" /></button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 px-5 py-4">
        <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#00A878]" /><div><p className="text-sm font-semibold text-gray-900">Consent is required for WhatsApp marketing</p><p className="mt-1 text-xs text-gray-600">Imported and newly added contacts are not automatically opted in. Only record consent actually received from a customer.</p></div></div>
        <Link href="/dashboard/campaigns" className="whitespace-nowrap text-sm font-semibold text-[#008F67] hover:underline">View campaigns</Link>
      </div>

      {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={editing ? "Edit contact" : "Add contact"}>
        <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-gray-900">{editing ? "Edit contact" : "Add contact"}</h2><p className="mt-1 text-xs text-gray-500">Contacts belong to your organization.</p></div><button type="button" onClick={() => setShowForm(false)} aria-label="Close" className="rounded-lg p-2 hover:bg-gray-100"><X className="size-5" /></button></div>
          <div className="grid gap-4 sm:grid-cols-2">{field("name", "Name")}{field("phoneNumber", "Phone number (no +)")}{field("email", "Email")}{field("gender", "Gender")}{field("city", "City")}{field("state", "State")}</div>
          <div className="mt-6 flex justify-end gap-2"><button type="button" className={secondaryButton} onClick={() => setShowForm(false)}>Cancel</button><button type="button" className={primaryButton} disabled={saving} onClick={() => void saveContact()}>{saving ? "Saving..." : "Save contact"}</button></div>
        </div>
      </div>}

      {showImport && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Import contacts">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Import contacts</h2><button type="button" onClick={() => setShowImport(false)} aria-label="Close" className="rounded-lg p-2 hover:bg-gray-100"><X className="size-5" /></button></div>
          <p className="mb-4 text-sm text-gray-600">Upload an Excel or CSV file to your organization's contact directory.</p>
          <a className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-[#008F67] underline" href={"data:text/csv;charset=utf-8," + encodeURIComponent("Phone Number,Name,Email,Gender,City,State\n")} download="surelysend_contacts_template.csv"><Download className="size-4" /> Download sample CSV</a>
          <label className="block text-sm font-medium text-gray-700">Excel or CSV file<input type="file" accept=".csv,.xlsx" aria-label="Excel or CSV file" onChange={event => setFile(event.target.files?.[0] || null)} className={inputClass} /></label>
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-gray-50 p-3 text-xs text-gray-600"><FileSpreadsheet className="mt-0.5 size-4 shrink-0" /><span>Use international phone numbers without +. Imported contacts default to no marketing consent.</span></div>
          {importResult && <p className="mt-3 break-words rounded-lg bg-gray-50 p-3 text-sm text-gray-700" role="status">{importResult}</p>}
          <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setShowImport(false)} className={secondaryButton}>Close</button><button type="button" disabled={!file || saving} onClick={() => void importContacts()} className={primaryButton}>{saving ? "Importing..." : "Import contacts"}</button></div>
        </div>
      </div>}

      {consentContact && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Record WhatsApp consent">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Record WhatsApp consent</h2><button type="button" onClick={() => setConsentContact(null)} aria-label="Close" className="rounded-lg p-2 hover:bg-gray-100"><X className="size-5" /></button></div>
          <p className="mb-4 text-sm text-gray-600">{consentContact.name || consentContact.phoneNumber} · {consentContact.phoneNumber}</p>
          <label className="block text-sm font-medium text-gray-700">Consent source<select className={inputClass} value={consentSource} onChange={event => setConsentSource(event.target.value)}><option value="">Select source</option>{consentSources.map(source => <option key={source} value={source}>{source}</option>)}</select></label>
          <label className="mt-4 block text-sm font-medium text-gray-700">Consent date and time<input type="datetime-local" className={inputClass} value={consentDate} onChange={event => setConsentDate(event.target.value)} /></label>
          <label className="mt-4 flex items-start gap-2 text-sm text-gray-700"><input type="checkbox" className="mt-1 accent-[#00A878]" checked={consentConfirmed} onChange={event => setConsentConfirmed(event.target.checked)} /><span>I confirm this customer actually agreed to receive WhatsApp messages.</span></label>
          <div className="mt-6 flex justify-end gap-2"><button type="button" className={secondaryButton} onClick={() => setConsentContact(null)}>Cancel</button><button type="button" className={primaryButton} disabled={!consentConfirmed || !consentSource || !consentDate || saving} onClick={() => void saveConsent()}>{saving ? "Saving..." : "Save consent"}</button></div>
        </div>
      </div>}
    </div>
  );
}

"use client";

import { createPortal } from "react-dom";

import VoiceAgentTest from "./voice-agent-test";
import { organizationApi, type Organization } from "@/lib/organization-api";
import VoiceTelephoneTest from "./voice-telephone-test";
import VoiceTelephoneHistory from "./voice-telephone-history";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AudioLines, Bot, ChevronLeft, ChevronRight, Loader2, Plus, Pencil, Settings2, PhoneOff, PhoneCall } from "lucide-react";
import {
  createVoiceAgent, listVoiceAgents, listAllAdminVoiceAgents, updateVoiceAgent, voiceLanguages, voicePurposes,
  type VoiceAgent, type VoiceAgentInput, type VoiceAgentList,
} from "@/lib/voice-agent-api";

const initialAgent: VoiceAgentInput = {
  name: "",
  language: "hi-en",
  purpose: "cod-confirmation",
  openingMessage: "Namaste! Main aapki AI voice assistant bol rahi hoon. Kya abhi baat karna convenient hai?",
  instructions: "Identify yourself as an AI assistant. Speak politely in the customer's preferred language. Confirm the order without requesting sensitive information such as OTPs, passwords or payment credentials. Respect requests to end the conversation or opt out.",
};

const inputClass = "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-gray-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#00A878] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50";

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function VoiceAgentManager({
  organizationId,
  organizationName,
  globalAdmin = false,
  headerActions,
  onLockChange,
}: {
  organizationId?: string;
  organizationName?: string;
  globalAdmin?: boolean;
  headerActions?: HTMLDivElement | null;
  onLockChange?: (locked: boolean) => void;
}) {
  const [data, setData] = useState<VoiceAgentList | null>(null);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<VoiceAgentInput>(initialAgent);
  const lock = useRef(false);

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [formOrganizationId, setFormOrganizationId] = useState("");
  const [organizationsLoading, setOrganizationsLoading] = useState(false);
  const [organizationsError, setOrganizationsError] = useState("");

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [globalAdmin, refresh];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    if (globalAdmin) {
    setOrganizationsLoading(true);
    setOrganizationsError("");
    }
  }
  useEffect(() => {
    if (!globalAdmin) return;

    let ignore = false;

    organizationApi.list()
      .then(items => {
        if (!ignore) setOrganizations(items);
      })
      .catch(() => {
        if (!ignore) {
          setOrganizations([]);
          setOrganizationsError("Unable to load organizations.");
        }
      })
      .finally(() => {
        if (!ignore) setOrganizationsLoading(false);
      });

    return () => { ignore = true; };
  }, [globalAdmin, refresh]);

  function agentOrganization(agent: VoiceAgent) {
    return globalAdmin ? agent.organization || "" : organizationId;
  }

  function agentManageable(agent: VoiceAgent) {
    return canManage && (
      !globalAdmin || (
        agent.organizationStatus === "active" &&
        /^[a-f0-9]{24}$/i.test(agent.organization || "")
      )
    );
  }

  const [telephoneAgent, setTelephoneAgent] =
    useState<VoiceAgent | null>(null);

  const [historyAgent, setHistoryAgent] =
    useState<VoiceAgent | null>(null);

  useEffect(() => {
    onLockChange?.(formOpen || saving || !!telephoneAgent || !!historyAgent);
    return () => onLockChange?.(false);
  }, [formOpen, saving, telephoneAgent, historyAgent, onLockChange]);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs3 = [page, refresh, organizationId, globalAdmin];
  const [previousResetInputs3, setPreviousResetInputs3] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs3 === null || resetInputs3.some((value, index) => !Object.is(value, previousResetInputs3[index]))) {
    setPreviousResetInputs3(resetInputs3);
    setLoading(true);
  }
  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;

    (globalAdmin
      ? listAllAdminVoiceAgents(page, controller.signal)
      : listVoiceAgents(page, controller.signal, organizationId))
      .then((result) => {
        if (!ignore) {
          setData(result);
          setError("");
          if (!result.canManage) setFormOpen(false);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) { setData(null); setError(errorText(err)); }
      })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; controller.abort(); };
  }, [page, refresh, organizationId, globalAdmin]);

  const canManage = data?.canManage === true;
  function setField<K extends keyof VoiceAgentInput>(key: K, value: VoiceAgentInput[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }
  function openCreate() {
    setFormOrganizationId("");
    setError(""); setNotice(""); setEditing(null); setForm({ ...initialAgent }); setFormOpen(true);
  }
  function openEdit(agent: VoiceAgent) {
    if (!agentManageable(agent)) return;
    setFormOrganizationId(agentOrganization(agent) || "");
    setError(""); setNotice(""); setEditing(agent._id);
    setForm({ name: agent.name, language: agent.language, purpose: agent.purpose,
      openingMessage: agent.openingMessage, instructions: agent.instructions });
    setFormOpen(true);
  }
  function closeForm() {
    if (lock.current) return;
    setFormOpen(false); setEditing(null); setForm({ ...initialAgent });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || lock.current || loading) return;
    lock.current = true; setSaving(true); setError(""); setNotice("");
    const isEdit = editing !== null;
    try {
      const values = { ...form, name: form.name.trim(), openingMessage: form.openingMessage.trim(), instructions: form.instructions.trim() };
      if (values.name.length < 2 || !values.openingMessage || !values.instructions) {
        throw new Error("Complete the agent name, opening message and instructions.");
      }
      const targetOrganization = globalAdmin
        ? formOrganizationId
        : organizationId;

      if (globalAdmin && !organizations.some(
        item => item._id === targetOrganization && item.status === "active"
      )) {
        throw new Error("Select an active organization.");
      }

      if (editing) {
        await updateVoiceAgent(editing, values, targetOrganization);
      } else {
        await createVoiceAgent(values, targetOrganization);
        setPage(1);
      }
      setFormOpen(false); setEditing(null); setNotice(isEdit ? "Agent updated." : "Agent created as inactive.");
      setRefresh((n) => n + 1);
    } catch (err) { setError(errorText(err)); }
    finally { lock.current = false; setSaving(false); }
  }

  async function toggle(agent: VoiceAgent) {
    if (!agentManageable(agent) || lock.current || loading) return;
    lock.current = true; setSaving(true); setError(""); setNotice("");
    try {
      await updateVoiceAgent(agent._id, { isActive: !agent.isActive }, agentOrganization(agent));
      setNotice(agent.isActive ? "Agent configuration deactivated." : "Agent configuration activated. Calling is not enabled yet.");
      setRefresh((n) => n + 1);
    } catch (err) { setError(errorText(err)); }
    finally { lock.current = false; setSaving(false); }
  }

  const agents = data?.agents ?? [];
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-6 text-gray-900">
      {globalAdmin && headerActions && canManage && createPortal(
<button type="button" onClick={openCreate} disabled={saving || loading || formOpen} className="ss-campaign-create"><Plus size={16} /> Create Agent</button>, headerActions)}
{!globalAdmin && (
<header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#00A878]"><AudioLines size={18} /> Voice AI</div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Voice agents</h1>
          <p className="mt-1 text-sm text-gray-600">{globalAdmin ? "Configure AI voice assistants across all organizations." : organizationName ? `Configure AI assistants for ${organizationName}.` : "Configure AI assistants for your organization's customer conversations."}</p>
        </div>
        {canManage && <button type="button" onClick={openCreate} disabled={saving || loading || formOpen} className={primary}><Plus size={17} /> Create agent</button>}
      </header>
)}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <PhoneOff size={20} className="mt-0.5 shrink-0" />
        <div><p className="font-semibold">Telephone testing is restricted</p><p className="mt-0.5">Super Admin can use browser and telephone tests. Live calls are restricted to the configured test number when enabled.</p></div>
      </div>
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><p>{error}</p>{!loading && !saving && !formOpen && <button type="button" className={secondary} onClick={() => setRefresh(n => n + 1)}>Retry</button>}</div>}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {formOpen && canManage && (
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2"><Settings2 size={20} className="text-[#00A878]" /><h2 className="text-lg font-semibold">{editing ? "Edit agent" : "Create voice agent"}</h2></div>
          <form onSubmit={save} className="mt-5 space-y-5">
            <fieldset disabled={saving || loading} className="space-y-5">
              {globalAdmin && (
                <label className="block text-sm font-medium">
                  Organization
                  <select
                    required
                    disabled={!!editing || organizationsLoading}
                    className={inputClass}
                    value={formOrganizationId}
                    onChange={e => setFormOrganizationId(e.target.value)}
                  >
                    <option value="">
                      {organizationsLoading ? "Loading organizations..." : "Select organization"}
                    </option>
                    {organizations
                      .filter(item => item.status === "active")
                      .map(item => (
                        <option key={item._id} value={item._id}>
                          {item.name} ({item.slug})
                        </option>
                      ))}
                  </select>
                  {organizationsError && (
                    <span className="mt-2 block text-sm text-red-600">
                      {organizationsError}
                    </span>
                  )}
                </label>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium sm:col-span-2">Agent name
                  <input required minLength={2} maxLength={100} className={inputClass} value={form.name} onChange={e => setField("name", e.target.value)} placeholder="e.g. MYSMME Order Confirmation" />
                </label>
                <label className="block text-sm font-medium">Language
                  <select className={inputClass} value={form.language} onChange={e => setField("language", e.target.value as VoiceAgentInput["language"])}>
                    {Object.entries(voiceLanguages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium">Purpose
                  <select className={inputClass} value={form.purpose} onChange={e => setField("purpose", e.target.value as VoiceAgentInput["purpose"])}>
                    {Object.entries(voicePurposes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-sm font-medium">Opening message
                <textarea required maxLength={1000} rows={3} value={form.openingMessage} onChange={e => setField("openingMessage", e.target.value)} className={inputClass + " resize-y"} />
                <span className="mt-1 block text-right text-xs font-normal text-gray-500">{form.openingMessage.length}/1000</span>
              </label>
              <label className="block text-sm font-medium">Agent instructions
                <textarea required maxLength={6000} rows={6} value={form.instructions} onChange={e => setField("instructions", e.target.value)} className={inputClass + " resize-y"} />
                <span className="mt-1 block text-right text-xs font-normal text-gray-500">{form.instructions.length}/6000</span>
              </label>
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={
                saving || loading ||
                (globalAdmin && (
                  organizationsLoading ||
                  !organizations.some(item =>
                    item._id === formOrganizationId &&
                    item.status === "active"
                  )
                ))
              } className={primary}>{saving && <Loader2 size={16} className="animate-spin" />}{editing ? "Save changes" : "Create agent"}</button>
              <button type="button" disabled={saving} onClick={closeForm} className={secondary}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{globalAdmin ? "All voice agents" : organizationName ? "Organization agents" : "Your agents"} {data && <span className="ml-1 text-sm font-normal text-gray-500">({data.total})</span>}</h2>{data && !canManage && <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">View only</span>}</div>
        {loading && <div role="status" className="flex items-center gap-2 py-8 text-sm text-gray-500"><Loader2 className="animate-spin" size={18} /> Loading agents…</div>}
        {!loading && data && agents.length === 0 && <div className="rounded-xl border border-dashed border-gray-200 px-4 py-12 text-center"><Bot size={35} className="mx-auto mb-3 text-gray-400" /><p className="font-semibold">{data.total === 0 ? "No agents yet" : "No agents on this page"}</p><p className="mt-1 text-sm text-gray-500">{canManage ? "Create your first voice agent or choose another page." : "Your organization has no agents to display here."}</p>{!globalAdmin && canManage && data.total === 0 && <button type="button" className={primary + " mt-4"} disabled={saving || formOpen} onClick={openCreate}><Plus size={17} /> Create agent</button>}</div>}
        {!loading && agents.length > 0 && <div className="grid gap-3 lg:grid-cols-2">{agents.map(agent => (
          <article key={agent._id} className="flex min-w-0 flex-col rounded-xl border border-gray-200 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Bot size={22} /></div>
              <div className="min-w-0 flex-1"><h3 className="break-words font-semibold">{agent.name}</h3><p className="mt-0.5 text-sm text-gray-500">{voicePurposes[agent.purpose]} · {voiceLanguages[agent.language]}</p></div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${agent.isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>{agent.isActive ? "Active" : "Inactive"}</span>
            </div>
            {globalAdmin && (
              <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-sm">
                <span className="text-gray-500">Organization: </span>
                <span className="font-medium">
                  {agent.organizationName || "Unknown organization"}
                </span>
                {agent.organizationStatus !== "active" && (
                  <p className="mt-1 text-xs text-gray-500">
                    Organization inactive or unavailable. Actions restricted.
                  </p>
                )}
              </div>
            )}
            <p className="mt-3 break-words text-sm text-gray-600 line-clamp-3">{agent.openingMessage}</p>
            <details className="mt-3 text-sm text-gray-600"><summary className="cursor-pointer font-medium">Agent instructions</summary><p className="mt-2 whitespace-pre-wrap break-words">{agent.instructions}</p></details>
            {agentManageable(agent) && <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3"><button type="button" disabled={saving || formOpen} onClick={() => openEdit(agent)} className={secondary}><Pencil size={14} /> Edit</button><button type="button" disabled={saving || formOpen} onClick={() => void toggle(agent)} className={secondary}>{agent.isActive ? "Deactivate" : "Activate"}</button></div>}

            {agentOrganization(agent) && agentManageable(agent) && (
              <VoiceAgentTest
                agentId={agent._id}
                organizationId={agentOrganization(agent)!}
                language={agent.language}
                openingMessage={agent.openingMessage}
              />
            )}
            {agentOrganization(agent) && agentManageable(agent) && (
              <button
                type="button"
                disabled={
                  saving ||
                  formOpen ||
                  !agent.isActive ||
                  !!telephoneAgent || !!historyAgent
                }
                onClick={() => setTelephoneAgent(agent)}
                className={secondary + " mt-3 w-full"}
                title={
                  agent.isActive
                    ? "Open telephone test"
                    : "Activate this agent first"
                }
              >
                <PhoneCall size={16} />
                Test Telephone
              </button>
            )}
            {globalAdmin && agentOrganization(agent) && agentManageable(agent) && (
              <button
                type="button"
                disabled={saving || formOpen || !!telephoneAgent || !!historyAgent}
                onClick={() => setHistoryAgent(agent)}
                className={secondary + " mt-2 w-full"}
              >
                <PhoneCall size={16} />
                Telephone Call History
              </button>
            )}
          </article>
        ))}</div>}
        {data && pages > 1 && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4"><p className="text-sm text-gray-500">Page {page} of {pages}</p><div className="flex gap-2"><button type="button" className={secondary} disabled={page <= 1 || loading || saving || formOpen} onClick={() => setPage(n => n - 1)}><ChevronLeft size={16} /> Previous</button><button type="button" className={secondary} disabled={page >= pages || loading || saving || formOpen} onClick={() => setPage(n => n + 1)}>Next <ChevronRight size={16} /></button></div></div>}
      </section>

      {historyAgent && agentOrganization(historyAgent) && (
        <VoiceTelephoneHistory
          key={historyAgent._id}
          organizationId={agentOrganization(historyAgent)!}
          voiceAgentId={historyAgent._id}
          agentName={historyAgent.name}
          onClose={() => setHistoryAgent(null)}
        />
      )}

      {telephoneAgent && agentOrganization(telephoneAgent) && (
        <VoiceTelephoneTest
          key={`${agentOrganization(telephoneAgent)}-${telephoneAgent._id}`}
          organizationId={agentOrganization(telephoneAgent)!}
          voiceAgentId={telephoneAgent._id}
          agentName={telephoneAgent.name}
          onClose={() => setTelephoneAgent(null)}
        />
      )}
    </div>
  );
}

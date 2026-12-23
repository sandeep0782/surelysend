"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import WhatsAppSetupPage from "@/app/admin/whatsapp-setup/page-client";
import { whatsAppAccountApi, type WhatsAppAccount } from "@/lib/whatsapp-account-api";
import { useOrganizationDashboard } from "../organization-dashboard-shell";

type SavedAccount = WhatsAppAccount & { metaAppConnection?: string | null };

function OtherSavedAccounts({ organizationId }: { organizationId: string }) {
  const [accounts, setAccounts] = useState<SavedAccount[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    whatsAppAccountApi.list(organizationId).then(({ accounts }) => {
      if (!cancelled) setAccounts((accounts as SavedAccount[]).filter(a => !a.metaAppConnection || !a.isActive));
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [organizationId]);
  if (!accounts.length && !error) return null;
  return <section className="rounded-xl border bg-white p-5">
    <h2 className="mb-3 text-base font-semibold">Other saved accounts</h2>
    {error && <p role="alert" className="text-sm text-red-700">Unable to load legacy or inactive accounts.</p>}
    <div className="space-y-2">
      {accounts.map(a => <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
        <div><p className="text-sm font-medium">{a.name} · {a.displayPhoneNumber}</p><p className="text-xs text-slate-500">{!a.metaAppConnection ? "Legacy connection" : "Inactive account"} · {a.status}</p></div>
        <Link href={"/admin/accounts/" + a._id} className="rounded-lg border px-3 py-2 text-sm">Account details</Link>
      </div>)}
    </div>
  </section>;
}

export default function OrganizationWhatsAppPage() {
  const organization = useOrganizationDashboard();
  return <div key={organization._id} className="space-y-5">
    {organization.status === "active" ? <WhatsAppSetupPage key={organization._id} fixedOrganizationId={organization._id} /> :
      <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">Activate this organization before configuring an official WhatsApp connection.</p>}
    <OtherSavedAccounts organizationId={organization._id} />
  </div>;
}

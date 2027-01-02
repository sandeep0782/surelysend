"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { ArrowLeft, Building2, Users, MessageCircle, QrCode, Pencil } from "lucide-react";
import { organizationApi, type Organization } from "@/lib/organization-api";

const OrganizationContext = createContext<Organization | null>(null);

export function useOrganizationDashboard() {
  const organization = useContext(OrganizationContext);
  if (!organization) throw new Error("Organization dashboard is unavailable.");
  return organization;
}

export default function OrganizationDashboardShell({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const base = "/admin/organizations/" + encodeURIComponent(id);
  const [data, setData] = useState<{ id: string; organization: Organization } | null>(null);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);

  // Reset view state before committing a render for changed request inputs.
  const resetInputs1 = [id, pathname, retry];
  const [previousResetInputs1, setPreviousResetInputs1] = useState<readonly unknown[] | null>(null);
  if (previousResetInputs1 === null || resetInputs1.some((value, index) => !Object.is(value, previousResetInputs1[index]))) {
    setPreviousResetInputs1(resetInputs1);
    setFailure(null);
  }
  useEffect(() => {
    let cancelled = false;

    organizationApi.get(id).then(organization => {
      if (!cancelled) setData({ id, organization });
    }).catch(() => {
      if (!cancelled) {
        setData(null);
        setFailure({ id, message: "Unable to load this organization." });
      }
    });
    return () => { cancelled = true; };
  }, [id, pathname, retry]);

  const organization = data?.id === id ? data.organization : null;
  if (failure?.id === id) return (
    <div className="space-y-3 p-4">
      <p role="alert" className="text-sm text-red-700">{failure.message}</p>
      <button onClick={() => setRetry(n => n + 1)} className="rounded-lg border px-4 py-2 text-sm">Retry</button>
      <Link href="/admin/organizations" className="ml-3 text-sm underline">All organizations</Link>
    </div>
  );
  if (!organization) return <p className="p-4 text-sm text-slate-500">Loading organization…</p>;

  const tabs = [
    { name: "Overview", href: base, icon: Building2 },
    { name: "Users", href: base + "/users", icon: Users },
    { name: "WhatsApp API", href: base + "/whatsapp", icon: MessageCircle },
    { name: "QR Settings", href: base + "/campaign-settings", icon: QrCode },
  ];
  const status = organization.status;
  const statusLabel = status === "active" ? "Active" : status === "suspended" ? "Suspended" : "Inactive";
  return (
    <OrganizationContext.Provider value={organization}>
      <div className="mx-auto w-full max-w-7xl space-y-5">
        <Link href="/admin/organizations" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" /> Organizations
        </Link>
        <header className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5 md:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Building2 className="size-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="break-words text-xl font-semibold tracking-tight text-slate-900 md:text-2xl">{organization.name}</h1>
                  <span className={"rounded-full px-2.5 py-1 text-xs font-medium " + (status === "active" ? "bg-emerald-100 text-emerald-800" : status === "suspended" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600")}>{statusLabel}</span>
                </div>
                {organization.slug && <p className="mt-1 break-all text-sm text-slate-500">{organization.slug}</p>}
              </div>
            </div>
            <Link href={base + "/edit"} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50">
              <Pencil className="size-4" /> Edit organization
            </Link>
          </div>
          <nav aria-label="Organization sections" className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 md:px-5">
            {tabs.map(({ name, href, icon: Icon }) => {
              const active = href === base ? pathname === base || pathname === base + "/edit" : pathname === href || pathname.startsWith(href + "/");
              return <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={"flex shrink-0 items-center gap-2 border-b-2 px-3 py-3.5 text-sm font-medium transition-colors " + (active ? "border-emerald-600 text-emerald-700" : "border-transparent text-slate-500 hover:text-slate-900")}>
                <Icon className="size-4" /> {name}
              </Link>;
            })}
          </nav>
        </header>
        <div>{children}</div>
      </div>
    </OrganizationContext.Provider>
  );
}

"use client";

import { Building2, Mail, Phone, Globe, MapPin, CalendarDays } from "lucide-react";
import { useOrganizationDashboard } from "./organization-dashboard-shell";

export default function OrganizationDetailsPage() {
  const organization = useOrganizationDashboard();
  const fields = [
    { label: "Organization name", value: organization.name, icon: Building2 },
    { label: "Workspace slug", value: organization.slug, icon: Building2 },
    { label: "Business email", value: organization.email, icon: Mail },
    { label: "Phone number", value: organization.phone, icon: Phone },
    { label: "Website", value: organization.website, icon: Globe },
    { label: "Business address", value: organization.address, icon: MapPin },
    { label: "Created", value: organization.createdAt ? new Date(organization.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "", icon: CalendarDays },
  ];
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <h2 className="border-b border-slate-100 px-5 py-4 text-base font-semibold text-slate-900">Business information</h2>
      <dl className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2 md:p-6">
        {fields.map(({ label, value, icon: Icon }) => (
          <div key={label} className={label === "Business address" ? "sm:col-span-2" : ""}>
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500"><Icon className="size-4" />{label}</dt>
            <dd className="mt-2 break-words text-sm font-medium text-slate-900">{value || "Not set"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

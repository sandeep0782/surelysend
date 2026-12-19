"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Users,
  Pencil,
  Mail,
  Phone,
  Globe,
  MapPin,
  CalendarDays,
  Settings2,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

import { organizationApi, type Organization } from "@/lib/organization-api";
import OrganizationWhatsAppAccounts from "@/components/organizations/organization-whatsapp-accounts";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function OrganizationDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadOrganization() {
      try {
        setLoading(true);
        setError("");

        const data = await organizationApi.get(id);

        if (!cancelled) {
          setOrganization(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load organization",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadOrganization();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 text-sm text-[#858590]">Loading organization...</div>
    );
  }

  if (error || !organization) {
    return (
      <div className="space-y-4 p-6">
        <p role="alert" className="text-sm text-red-600">
          {error || "Organization not found"}
        </p>
        <Link href="/admin/organizations" className="text-sm underline">
          Back to organizations
        </Link>
      </div>
    );
  }

  const details = [
    { label: "Organization name", value: organization.name, icon: Building2 },
    {
      label: "Workspace slug",
      value: organization.slug || "Not set",
      icon: Building2,
    },
    {
      label: "Business email",
      value: organization.email || "Not set",
      icon: Mail,
    },
    {
      label: "Phone number",
      value: organization.phone || "Not set",
      icon: Phone,
    },
    { label: "Website", value: organization.website || "Not set", icon: Globe },
    {
      label: "Business address",
      value: organization.address || "Not set",
      icon: MapPin,
    },
    {
      label: "Created at",
      value: new Date(organization.createdAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      icon: CalendarDays,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <Link
        href="/admin/organizations"
        className="inline-flex items-center gap-2 text-sm text-[#858590] hover:text-[#303039]"
      >
        <ArrowLeft className="size-4" />
        Back to organizations
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#24242B]">
            {organization.name}
          </h1>
          <p className="mt-1 text-sm text-[#858590]">
            Organization details and settings
          </p>
        </div>

        <Link
          href={`/admin/organizations/${id}/edit`}
          className={cn(
            buttonVariants(),
            "bg-[#35343D] text-white hover:bg-[#24242B]",
          )}
        >
          <Pencil className="size-4" />
          Edit organization
        </Link>
      </div>

      <div className="rounded-lg border border-[#EAEAEE] bg-white">
        <div className="flex items-center justify-between border-b border-[#EAEAEE] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-[#F3F3F6]">
              <Building2 className="size-5 text-[#666674]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#303039]">
                General information
              </h2>
              <p className="text-xs text-[#92929D]">
                Business profile and contact details
              </p>
            </div>
          </div>

          <Badge variant="outline">
            {organization.status === "active" ? "Active" : "Suspended"}
          </Badge>
        </div>

        <div className="divide-y divide-[#F0F0F2] px-6">
          {details.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="grid gap-2 py-4 sm:grid-cols-[220px_1fr]"
            >
              <div className="flex items-center gap-2 text-sm text-[#858590]">
                <Icon className="size-4" />
                {label}
              </div>
              <div className="break-words text-sm font-medium text-[#303039]">
                {value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Organization users and roles */}
      <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3">
              <Users className="size-6 text-blue-700" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Users & Permissions</h2>
              <p className="text-sm text-gray-500">
                Manage this organization's team, roles and access.
              </p>
            </div>
          </div>
          <Link
            href={`/admin/organizations/${id}/users`}
            className={cn(buttonVariants(), "bg-blue-600 text-white hover:bg-blue-700")}
          >
            Manage Users <ArrowRight className="ml-2 size-4" />
          </Link>
        </div>
      </div>

      {/* Organization-specific QR campaign limits */}
      <div className="rounded-xl border border-emerald-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
              <Settings2 className="size-6 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#24242B]">
                Campaign Settings
              </h2>
              <p className="mt-1 max-w-xl text-sm text-[#858590]">
                Configure this organization's QR campaign plan,
                recipient limits, daily quota, and sending interval.
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs text-emerald-700">
                <ShieldCheck className="size-4" />
                Super Admin controlled settings
              </div>
            </div>
          </div>

          <Link
            href={`/admin/organizations/${id}/campaign-settings`}
            className={cn(
              buttonVariants(),
              "gap-2 bg-emerald-600 text-white hover:bg-emerald-700",
            )}
          >
            Configure Limits
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>

      <div className="rounded-lg border border-[#EAEAEE] bg-white p-6">
        <h2 className="text-lg font-semibold">Meta Business Portfolio</h2>
        <p className="mt-1 text-sm text-gray-500">
          Discover and manage WhatsApp Business numbers for this organization.
        </p>
        <Link
          href={`/admin/organizations/${id}/whatsapp`}
          className={cn(
            buttonVariants(),
            "mt-4 bg-[#35343D] text-white hover:bg-[#24242B]"
          )}
        >
          Manage Meta Business
        </Link>
      </div>

      <OrganizationWhatsAppAccounts organizationId={id} />
    </div>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";

export default function WhatsAppCampaignTabs({
  organizationMode = false,
  active,
  actions,
  children,
}: {
  organizationMode?: boolean;
  active: "campaigns" | "templates";
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const tabs = [
    {
      id: "campaigns",
      label: "Campaigns",
      href: organizationMode ? "/dashboard/campaigns" : "/admin/campaigns",
    },
    {
      id: "templates",
      label: "Templates",
      href: organizationMode ? "/dashboard/campaigns/templates" : "/admin/templates",
    },
  ] as const;

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
<div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">
          WhatsApp Campaigns
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage WhatsApp campaigns, message templates and monitor delivery.
        </p>
      </div>
<div className="flex flex-wrap items-center gap-2">{actions}</div>
</div>

      <nav
        aria-label="WhatsApp Campaigns"
        className="ss-campaign-toolbar flex flex-wrap items-center gap-1 border-b border-gray-200"
      >
        {tabs.map(tab => (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={active === tab.id ? "page" : undefined}
            className={
              "border-b-2 px-4 py-3 text-sm font-medium transition-colors " +
              (active === tab.id
                ? "border-[#00A878] text-[#00A878]"
                : "border-transparent text-gray-500 hover:text-gray-900")
            }
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {children}
    </div>
  );
}

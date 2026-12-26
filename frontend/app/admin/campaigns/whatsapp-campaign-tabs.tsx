import Link from "next/link";
import type { ReactNode } from "react";

export default function WhatsAppCampaignTabs({
  active,
  children,
}: {
  active: "campaigns" | "templates";
  children: ReactNode;
}) {
  const tabs = [
    {
      id: "campaigns",
      label: "Campaigns",
      href: "/admin/campaigns",
    },
    {
      id: "templates",
      label: "WhatsApp Templates",
      href: "/admin/templates",
    },
  ] as const;

  return (
    <div className="space-y-5">
      <nav
        aria-label="WhatsApp Campaigns"
        className="flex flex-wrap gap-2 border-b border-gray-200"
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

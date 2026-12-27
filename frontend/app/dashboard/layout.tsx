import "../admin/admin-ui.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import OrganizationAuthGuard from "@/components/organization/organization-auth-guard";
import OrganizationProfileMenu from "@/components/organization/organization-profile-menu";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <OrganizationAuthGuard>
      <div className="surely-admin-shell min-h-screen bg-white">
        <header className="border-b bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
            <Link
              href="/dashboard"
              className="text-xl font-bold"
            >
              Surely<span className="text-[#00BF83]">Send</span>
            </Link>

            <nav className="flex min-w-0 flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                <LayoutDashboard className="size-4" />
                Dashboard
              </Link>
              <Link
                href="/dashboard/inbox"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                Inbox
              </Link>
              <Link href="/dashboard/contacts" className="text-sm font-medium text-gray-700 hover:text-[#00A878]">Contacts</Link>
              <Link
                href="/dashboard/campaigns"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                Campaigns
              </Link>
              <Link
                href="/dashboard/reports"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                Reports
              </Link>
              <Link
                href="/dashboard/support/tickets"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                Support Tickets
              </Link>
              <Link
                href="/dashboard/whatsapp-connections"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                WhatsApp Connections
              </Link>

              <Link
                href="/dashboard/voice-agents"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                Voice AI
              </Link>
              <Link
                href="/dashboard/voice-campaigns"
                className="text-sm font-medium text-gray-700 hover:text-[#00A878]"
              >
                Voice Campaigns
              </Link>
            </nav>
            <div className="ml-4 shrink-0">
              <OrganizationProfileMenu />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-6">
          {children}
        </main>
      </div>
    </OrganizationAuthGuard>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  Bell,
  ChevronDown,
  ChevronRight,
  Settings,
  ShieldCheck,
  UserRound,
  LogOut,
} from "lucide-react";

import { SidebarTrigger } from "@/components/ui/sidebar";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type BreadcrumbItem = {
  label: string;
  href?: string;
};


const sectionLabels: Record<string, string> = {
  dashboard: "Overview",
  organizations: "Organizations",
  users: "Users",
  accounts: "WhatsApp Accounts",
  campaigns: "WhatsApp Campaigns",
  inbox: "Inbox",
  contacts: "Contacts",
  "email-campaigns": "Email Campaigns",
  "marketing-strategies": "Marketing Automation",
  "voice-agents": "Voice AI Agents",
  "voice-campaigns": "Voice Campaigns",
  "voice-conversations": "Voice Conversations",
  "template-library": "Template Library",
  templates: "WhatsApp Templates",
  "product-integrations": "Product Integrations",
  "product-collections": "Product Collections",
  "whatsapp-setup": "WhatsApp Integration",
  support: "Support",
  tickets: "Support Tickets",
  settings: "Settings",
  recipients: "Recipients",
  runs: "Execution Reports",
  manage: "Manage Contacts",
  email: "Email Contacts",
  new: "Create",
  edit: "Edit",
  reports: "Reports",
};

function formatBreadcrumb(segment: string): string {
  if (sectionLabels[segment]) return sectionLabels[segment];

  if (/^[a-f0-9]{24}$/i.test(segment) ||
      /^[a-f0-9-]{36}$/i.test(segment)) {
    return "Details";
  }

  return segment
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, char => char.toUpperCase())
    .replace(/\bWhatsapp\b/g, "WhatsApp")
    .replace(/\bApi\b/g, "API")
    .replace(/\bAi\b/g, "AI")
    .replace(/\bQr\b/g, "QR")
    .replace(/\bSmtp\b/g, "SMTP");
}

function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  const section = segments[1] || "dashboard";

  if (segments.length <= 2) {
    return [{ label: formatBreadcrumb(section) }];
  }

  const breadcrumbs: BreadcrumbItem[] = [
    {
      label: formatBreadcrumb(section),
      href: `/admin/${section}`,
    },
  ];

  if (section === "organizations" || section === "users") {
    const entity = section === "organizations" ? "Organization" : "User";

    if (segments[2] === "new") {
      breadcrumbs.push({ label: `New ${entity}` });
      return breadcrumbs;
    }

    breadcrumbs.push({
      label: `${entity} Details`,
      href: `/admin/${section}/${segments[2]}`,
    });

    if (segments[3] === "edit") {
      breadcrumbs.push({ label: `Edit ${entity}` });
    }

    return breadcrumbs;
  }

  for (let i = 2; i < segments.length; i++) {
    breadcrumbs.push({
      label: formatBreadcrumb(segments[i]),
      href: i < segments.length - 1
        ? "/" + segments.slice(0, i + 1).join("/")
        : undefined,
    });
  }

  return breadcrumbs;
}

export function AdminHeader() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);

  const router = useRouter();

  async function handleLogout() {
    try {
      const API_URL = "/api/proxy";

      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Unable to log out. Please try again.");
    }
  }


  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#E8E8EB] bg-white/95 px-4 backdrop-blur-sm md:px-6">
      {/* Left: sidebar toggle and breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="size-8 rounded-md text-[#777783] hover:bg-[#F4F4F6] hover:text-[#33333B]" />

        <div className="h-4 w-px shrink-0 bg-[#E5E5E9]" />

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2"
        >
          {breadcrumbs.map((item, index) => {
            const isLast = index === breadcrumbs.length - 1;

            return (
              <div
                key={`${item.label}-${index}`}
                className="flex min-w-0 items-center gap-2"
              >
                {index > 0 && (
                  <ChevronRight className="size-3.5 shrink-0 text-[#B0B0BA]" />
                )}

                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    className="hidden truncate text-[13px] font-medium text-[#8B8B97] transition-colors hover:text-[#35343D] sm:block"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={[
                      "truncate text-[13px]",
                      isLast
                        ? "font-semibold text-[#33333B]"
                        : "hidden font-medium text-[#8B8B97] sm:block",
                    ].join(" ")}
                  >
                    {item.label}
                  </span>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Right: notifications and profile */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label="Notifications"
          title="Notifications are coming soon"
          disabled
          className="relative flex size-8 items-center justify-center rounded-md text-[#92929D] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Bell className="size-[17px]" />
        </button>

        <div className="mx-1 hidden h-5 w-px bg-[#E8E8EB] sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label="Open administrator menu"
                className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-1.5 outline-none transition-colors hover:bg-[#F5F5F7] focus-visible:ring-2 focus-visible:ring-emerald-200"
              />
            }
          >
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-bold text-[#00A878]">
              SA
            </div>

            <span className="hidden text-[12px] font-medium text-[#45454F] md:inline">
              Super Admin
            </span>

            <ChevronDown className="hidden size-3.5 text-[#9999A3] md:block" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" sideOffset={8} className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="flex items-center gap-2 py-1">
                  <div className="flex size-8 items-center justify-center rounded-full bg-emerald-50">
                    <ShieldCheck className="size-4 text-[#00A878]" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold">Super Admin</p>
                    <p className="text-[11px] font-normal text-muted-foreground">
                      Administration
                    </p>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem disabled>
                <UserRound className="size-4" />
                My profile
                <span className="ml-auto text-[10px] text-muted-foreground">
                  Soon
                </span>
              </DropdownMenuItem>

              <DropdownMenuItem render={<Link href="/admin/settings" />}>
                <Settings className="size-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={() => void handleLogout()}
                className="cursor-pointer text-red-600 focus:bg-red-50 focus:text-red-700"
              >
                <LogOut className="size-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

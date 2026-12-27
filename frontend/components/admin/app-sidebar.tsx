"use client";

import {
  Fragment as SidebarFragment,
  useEffect as useSidebarEffect,
  useState as useSidebarState,
} from "react";

import { ChevronDown as SidebarChevronDown } from "lucide-react";

import { Mail as EmailCampaignNavIcon } from "lucide-react";

import { Package, Plug } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Building2,
  Megaphone,
  ContactRound,
  Settings,
  ShieldCheck,
  FileText,
  MessagesSquare,
  LifeBuoy,
  AudioLines,
  PhoneCall,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";

const navigationGroups = [
  {
    id: "workspace",
    title: "Workspace",
    items: [
      {
        title: "Overview",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
      },
      {
        title: "Inbox",
        href: "/admin/inbox",
        icon: MessagesSquare,
      },
    ],
  },
  {
    id: "marketing",
    title: "Marketing",
    items: [
      {
        title: "Marketing Strategies",
        href: "/admin/marketing-strategies",
        icon: EmailCampaignNavIcon,
      },
      {
        title: "WhatsApp Campaigns",
        href: "/admin/campaigns",
        icon: Megaphone,
      },
      {
        title: "Email Campaigns",
        href: "/admin/email-campaigns",
        icon: EmailCampaignNavIcon,
      },
      {
        title: "Template Library",
        href: "/admin/template-library",
        icon: FileText,
      },
    ],
  },
  {
    id: "voice",
    title: "Voice AI",
    items: [
      {
        title: "Voice AI Agents",
        href: "/admin/voice-agents",
        icon: AudioLines,
      },
      {
        title: "Voice Campaigns",
        href: "/admin/voice-campaigns",
        icon: PhoneCall,
      },
    ],
  },
  {
    id: "master-data",
    title: "Master Data",
    items: [
      {
        title: "Master Contacts",
        href: "/admin/contacts",
        icon: ContactRound,
      },
      {
        title: "Master Product Catalog",
        href: "/admin/product-catalog",
        icon: Package,
      },
      {
        title: "Product Collections",
        href: "/admin/product-collections",
        icon: Package,
      },
    ],
  },
  {
    id: "administration",
    title: "Administration",
    items: [
      {
        title: "Organizations",
        href: "/admin/organizations",
        icon: Building2,
      },
      {
        title: "Integrations",
        href: "/admin/integrations",
        icon: Plug,
      },
      {
        title: "Settings",
        href: "/admin/settings",
        icon: Settings,
      },
      {
        title: "Support Tickets",
        href: "/admin/support/tickets",
        icon: LifeBuoy,
      },
    ],
  },
];

export function AppSidebar() {
  const pathname = usePathname();

  const [collapsedGroups, setCollapsedGroups] =
    useSidebarState<string[]>([]);

  const storageKey = "surelysend-admin-sidebar-groups";

  useSidebarEffect(() => {
    const activeGroup = navigationGroups.find(group =>
      group.items.some(item =>
        pathname === item.href ||
        pathname.startsWith(item.href + "/") ||
        (
          item.href === "/admin/campaigns" &&
          (
            pathname === "/admin/templates" ||
            pathname.startsWith("/admin/templates/")
          )
        )
      )
    );

    try {
      const saved = JSON.parse(
        localStorage.getItem(storageKey) || "[]"
      );

      const validIds = navigationGroups.map(group => group.id);

      const next = Array.isArray(saved)
        ? saved.filter(id =>
            typeof id === "string" &&
            validIds.includes(id) &&
            id !== activeGroup?.id
          )
        : [];

      setCollapsedGroups(next);
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setCollapsedGroups(current =>
        current.filter(id => id !== activeGroup?.id)
      );
    }
  }, [pathname]);

  function toggleGroup(id: string) {
    const next = collapsedGroups.includes(id)
      ? collapsedGroups.filter(item => item !== id)
      : [...collapsedGroups, id];

    setCollapsedGroups(next);

    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Sidebar remains functional if storage is unavailable.
    }
  }

  function isActive(href: string) {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`) ||
      (
        href === "/admin/campaigns" &&
        (
          pathname === "/admin/templates" ||
          pathname.startsWith("/admin/templates/")
        )
      )
    );
  }

  function renderMenuItems(items: (typeof navigationGroups)[number]["items"]) {
    return items.map((item) => {
      const Icon = item.icon;
      const active = isActive(item.href);

      return (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton
            render={<Link href={item.href} />}
            isActive={active}
            tooltip={item.title}
            className={[
              "relative h-9 rounded-md px-3",
              "text-[13px] font-medium",
              "transition-colors duration-150",
              "group-data-[collapsible=icon]:justify-center",
              "group-data-[collapsible=icon]:px-0",
              active
                ? "bg-[#EEEEF8] text-[#4F46A5] hover:bg-[#E8E7F6] hover:text-[#4F46A5]"
                : "text-[#696975] hover:bg-[#F1F1F4] hover:text-[#25252B]",
            ].join(" ")}
          >
            <Icon
              className={[
                "size-[17px] shrink-0",
                active ? "text-[#5B50B5]" : "text-[#898995]",
              ].join(" ")}
            />

            <span className="group-data-[collapsible=icon]:hidden">
              {item.title}
            </span>

            {active && (
              <span className="absolute top-1/2 right-0 h-5 w-[3px] -translate-y-1/2 rounded-l-full bg-[#6757C8] group-data-[collapsible=icon]:hidden" />
            )}
          </SidebarMenuButton>
        </SidebarMenuItem>
      );
    });
  }

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-[#E8E8EB] bg-[#FCFCFD] [&_[data-slot=sidebar-inner]]:gap-0"
    >
      {/* Brand header — exactly 56px */}
      <SidebarHeader className="!h-14 !min-h-14 shrink-0 justify-center border-b border-[#E8E8EB] px-3 py-0">
        <Link
          href="/admin/dashboard"
          className="flex items-center gap-1.5 rounded-lg px-1 py-1 transition-colors hover:bg-[#F4F4F6]"
        >
          {/* Logo */}
          <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg group-data-[collapsible=icon]:size-8">
            <Image
              src="/logo/SurelySend_logo.png"
              alt="SurelySend Logo"
              width={36}
              height={36}
              className="h-full w-full object-contain"
              priority
            />
          </div>

          {/* Brand Name */}
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <div className="flex items-center whitespace-nowrap text-[22px] font-extrabold leading-tight tracking-[-0.8px]">
              <span className="text-[#111827]">Surely</span>
              <span className="text-[#00BF83]">Send</span>
            </div>

            <div className="mt-0.5 text-[10px] leading-tight text-[#9999A3]">
              Admin Console
            </div>
          </div>
        </Link>
      </SidebarHeader>

      {/* Navigation */}
      <SidebarContent className="px-2 pt-3">
        {navigationGroups.map((group, index) => {
          const collapsed = collapsedGroups.includes(group.id);

          return (
            <SidebarFragment key={group.id}>
              {index > 0 && (
                <SidebarSeparator className="my-3 bg-[#ECECF0] group-data-[collapsible=icon]:hidden" />
              )}

              <SidebarGroup className="px-1">
                <SidebarGroupLabel className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9999A3] group-data-[collapsible=icon]:hidden">
                  <button
                    type="button"
                    aria-expanded={!collapsed}
                    aria-controls={`sidebar-group-${group.id}`}
                    onClick={() => toggleGroup(group.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-sm text-left hover:text-[#4F46A5] focus-visible:ring-2 focus-visible:ring-[#6757C8]"
                  >
                    <span>{group.title}</span>

                    <SidebarChevronDown
                      className={
                        "size-3.5 shrink-0 transition-transform " +
                        (collapsed ? "-rotate-90" : "")
                      }
                    />
                  </button>
                </SidebarGroupLabel>

                <SidebarGroupContent
                  id={`sidebar-group-${group.id}`}
                  className={
                    collapsed
                      ? "hidden group-data-[collapsible=icon]:block"
                      : ""
                  }
                >
                  <SidebarMenu className="gap-1">
                    {renderMenuItems(group.items)}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarFragment>
          );
        })}
      </SidebarContent>

      {/* Footer */}
      <SidebarFooter className="px-3 pb-4">
        <SidebarSeparator className="mb-3 bg-[#ECECF0] group-data-[collapsible=icon]:hidden" />

        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#ECEBF6] text-[#6558B5]">
            <ShieldCheck className="size-4" />
          </div>

          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-[12px] font-semibold text-[#35343D]">
              Super Admin
            </p>
            <p className="truncate text-[11px] text-[#9999A3]">
              Administration
            </p>
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

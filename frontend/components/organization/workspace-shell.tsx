"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, MessagesSquare, ContactRound, Megaphone, Mail, CalendarClock, Package, Layers, AudioLines, PhoneCall, Settings, LifeBuoy, BarChart3 } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import OrganizationProfileMenu from "./organization-profile-menu";
import { useWorkspaceUser } from "./workspace-context";
import type { ReactNode, CSSProperties } from "react";

const sections = [
  { title: "Workspace", items: [{ label:"Overview", path:"", icon:LayoutDashboard }, { label:"Inbox", path:"/inbox", icon:MessagesSquare }, {label:"Contacts",path:"/contacts",icon:ContactRound}] },
  { title: "Marketing", items: [{ label:"WhatsApp Campaigns",path:"/campaigns",icon:Megaphone },{label:"Email Campaigns",path:"/email-campaigns",icon:Mail},{label:"Marketing Automation",path:"/marketing-strategies",icon:CalendarClock},{label:"Reports",path:"/reports",icon:BarChart3}] },
  { title:"Products",items:[{label:"Product Catalog",path:"/product-catalog",icon:Package},{label:"Collections",path:"/product-collections",icon:Layers}] },
  { title:"Voice AI",items:[{label:"Voice Agents",path:"/voice-agents",icon:AudioLines},{label:"Voice Campaigns",path:"/voice-campaigns",icon:PhoneCall}] },
  { title:"Administration",items:[{label:"Settings",path:"/settings",icon:Settings},{label:"Support",path:"/support/tickets",icon:LifeBuoy}] }
];
export default function WorkspaceShell({children}:{children:ReactNode}) {
  const user = useWorkspaceUser();
  const pathname = usePathname();
  if (!user) return null;
  const role = {"organization-admin":"Organization Admin","campaign-manager":"Campaign Manager","viewer":"Viewer"}[user.role];
  return <SidebarProvider style={{"--sidebar-width":"248px","--sidebar-width-icon":"56px"} as CSSProperties}>
    <Sidebar collapsible="icon" className="ss-workspace-sidebar">
      <SidebarHeader className="border-b px-4 py-3"><Link href="/dashboard" className="text-lg font-bold group-data-[collapsible=icon]:text-xs">Surely<span className="text-[#00A878]">Send</span></Link></SidebarHeader>
      <SidebarContent className="gap-0 px-2 py-2">
        {sections.map(section=><SidebarGroup key={section.title} className="p-1">
          <SidebarGroupLabel className="h-7 text-xs font-medium text-gray-500">{section.title}</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu className="gap-0.5">{section.items.map(item=>{
            const href="/dashboard"+item.path;
            const active=item.path ? pathname===href || pathname.startsWith(href+"/") : pathname===href;
            return <SidebarMenuItem key={href}><SidebarMenuButton render={<Link href={href}/>} isActive={active} tooltip={item.label} className="h-8 gap-2 text-sm data-[active=true]:bg-emerald-50 data-[active=true]:text-[#008B69] hover:bg-emerald-50 hover:text-[#008B69]"><item.icon size={16}/><span>{item.label}</span></SidebarMenuButton></SidebarMenuItem>;
          })}</SidebarMenu></SidebarGroupContent>
        </SidebarGroup>)}
      </SidebarContent>
      <SidebarFooter className="border-t px-3 py-3"><div className="truncate text-sm font-medium group-data-[collapsible=icon]:hidden">{user.organization.name}</div><div className="text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">{role}</div></SidebarFooter>
    </Sidebar>
    <SidebarInset className="surely-admin-shell min-w-0 bg-white">
      <header className="flex h-14 items-center justify-between gap-3 border-b px-5"><div className="flex items-center gap-3"><SidebarTrigger/><span className="truncate text-sm font-medium">{user.organization.name}</span></div><OrganizationProfileMenu/></header>
      <main className="flex-1 min-w-0 p-5 md:p-8">{children}</main>
    </SidebarInset>
  </SidebarProvider>;
}

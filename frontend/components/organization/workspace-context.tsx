"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Organization } from "@/lib/organization-api";
export type WorkspaceUser = { _id?: string; name?: string; role: "organization-admin" | "campaign-manager" | "viewer"; organization: Organization };
const Context = createContext<WorkspaceUser | null>(null);
export function WorkspaceProvider({ user, children }: {user: WorkspaceUser; children: ReactNode}) {
  return <Context.Provider value={user}>{children}</Context.Provider>;
}
export function useWorkspaceUser() { return useContext(Context); }

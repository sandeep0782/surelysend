"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { WorkspaceProvider, type WorkspaceUser } from "./workspace-context";

const allowedRoles = [
  "organization-admin",
  "campaign-manager",
  "viewer",
];

export default function OrganizationAuthGuard({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<WorkspaceUser | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function checkAuth() {
      try {
        const response = await fetch("/api/proxy/auth/me", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Authentication required");
        }

        const data = await response.json();
        const user = data.user;

        if (
          !user ||
          user.status !== "active" ||
          !allowedRoles.includes(user.role) ||
          !user.organization ||
          typeof user.organization !== "object" ||
          !user.organization._id ||
          user.organization.status !== "active"
        ) {
          throw new Error("Organization access denied");
        }

        if (!controller.signal.aborted) {
          setUser(user);
        }
      } catch {
        if (!controller.signal.aborted) {
          router.replace("/login");
        }
      }
    }

    void checkAuth();

    return () => controller.abort();
  }, [router]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm text-gray-500">
          Checking organization access...
        </span>
      </div>
    );
  }

  return <WorkspaceProvider user={user}>{children}</WorkspaceProvider>;
}

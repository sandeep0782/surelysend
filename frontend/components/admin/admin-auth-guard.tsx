"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const API_URL = "/api/proxy";

type AuthState = "loading" | "authorized" | "unauthorized";

interface AdminAuthGuardProps {
  children: ReactNode;
}

export default function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const router = useRouter();

  const [authState, setAuthState] = useState<AuthState>("loading");

  useEffect(() => {
    const controller = new AbortController();

    async function checkAuthentication() {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Authentication required");
        }

        const data = await response.json();

        if (
          data.user?.role !== "super-admin" ||
          data.user?.status !== "active"
        ) {
          throw new Error("Super Admin access required");
        }

        if (!controller.signal.aborted) {
          setAuthState("authorized");
        }
      } catch {
        if (!controller.signal.aborted) {
          setAuthState("unauthorized");
          router.replace("/login");
        }
      }
    }

    checkAuthentication();

    return () => controller.abort();
  }, [router]);

  if (authState !== "authorized") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="flex items-center gap-2 text-sm text-[#71717A]">
          <Loader2 className="size-4 animate-spin" />
          {authState === "loading"
            ? "Checking your session..."
            : "Redirecting to login..."}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

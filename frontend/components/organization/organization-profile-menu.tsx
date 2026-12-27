"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserRound, LogOut } from "lucide-react";
import { ProfileMenuAvatar } from "./profile-photo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type UserInfo = {
  name?: string;
  fullName?: string;
  email?: string;
  role?: string;
  organization?: { name?: string };
};

export default function OrganizationProfileMenu() {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/proxy/auth/me", {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load profile");
        return response.json();
      })
      .then((result) => {
        if (!controller.signal.aborted) setUser(result.user);
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      const response = await fetch("/api/proxy/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) throw new Error("Logout failed");

      window.location.replace("/login");
    } catch {
      alert("Unable to log out. Please try again.");
      setLoggingOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex size-10 items-center justify-center rounded-full border border-gray-200 bg-white hover:bg-gray-50"
        aria-label="Open profile menu"
        title="My Profile"
      >
        <ProfileMenuAvatar />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
        <DropdownMenuLabel>
          <div className="space-y-1">
            <p className="truncate text-sm font-semibold">
              {user?.name || user?.fullName || "My Account"}
            </p>
            <p className="truncate text-xs font-normal text-gray-500">
              {user?.email || ""}
            </p>
          </div>
        </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => router.push("/dashboard/profile")}
        >
            <UserRound className="mr-2 size-4" />
            My Profile
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => void handleLogout()}
          disabled={loggingOut}
          className="text-red-600 focus:text-red-600"
        >
          <LogOut className="mr-2 size-4" />
          {loggingOut ? "Logging out..." : "Logout"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { ProfilePhotoEditor } from "@/components/organization/profile-photo";

type Profile = {
  name?: string;
  fullName?: string;
  email?: string;
  role?: string;
  status?: string;
  organization?: { name?: string };
};

export default function ProfileClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/proxy/auth/me", {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Unable to load profile");
        }
        if (!controller.signal.aborted) setProfile(result.user);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Profile unavailable");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  if (loading) return <p>Loading profile...</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const fields = [
    ["Name", profile?.name || profile?.fullName || "Not provided"],
    ["Email", profile?.email || "Not provided"],
    ["Role", profile?.role || "Not provided"],
    ["Organization", profile?.organization?.name || "Not provided"],
    ["Account Status", profile?.status || "Not provided"],
  ];

  return (
    <div className="w-full min-w-0 space-y-5 ss-admin-page">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-[#E6F9F2] p-3">
          <UserRound className="size-6 text-[#00A878]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold">My Profile</h1>
          <p className="text-sm text-gray-500">
            Your SurelySend account details
          </p>
        </div>
      </div>

      <ProfilePhotoEditor />

      <div className="rounded-xl border bg-white p-6">
        {fields.map(([label, value]) => (
          <div
            key={label}
            className="grid grid-cols-1 gap-2 border-b py-4 last:border-0 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4"
          >
            <span className="text-sm text-gray-500">{label}</span>
            <span className="min-w-0 break-words text-sm font-medium">{value}</span>
          </div>
        ))}
      </div>

      <Link
        href="/dashboard"
        className="inline-block text-sm font-medium text-[#00A878] hover:underline"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}

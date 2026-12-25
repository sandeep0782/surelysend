"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const API_URL = "/api/proxy";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to sign in.");
      }

      const role = data.user?.role;

      if (data.user?.status !== "active") {
        throw new Error("Your account is not active.");
      }

      if (role === "super-admin") {
        router.replace("/admin/dashboard");
      } else if (
        role === "organization-admin" ||
        role === "campaign-manager" ||
        role === "viewer"
      ) {
        router.replace("/dashboard");
      } else {
        await fetch(`${API_URL}/auth/logout`, {
          method: "POST",
          credentials: "include",
        });

        throw new Error("Your account role is not supported.");
      }

      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-slate-900 antialiased">
      <SurelySendHeader />
      <main className="flex min-h-[calc(100dvh-80px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl bg-[#18181B] text-white">
            <LockKeyhole className="size-6" />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Welcome to SurelySend
          </h1>

          <p className="mt-2 text-sm text-[#71717A]">
            Sign in to your administration workspace
          </p>
        </div>

        <div className="rounded-xl border border-[#E8E8EB] bg-white p-7 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>

              <Input
                id="email"
                type="email"
                placeholder="admin@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>

              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={loading}
                  className="pr-11"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-3 flex items-center text-[#71717A] hover:text-[#18181B]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="h-10 w-full bg-[#18181B] text-white hover:bg-[#303036]"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </div>

        <footer className="mt-8 text-center text-xs text-[#71717A]">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span>Copyright © 2026 SurelySend. All Rights Reserved.</span>
            <span aria-hidden="true">|</span>
            <Link href="/privacy-policy" className="transition hover:text-emerald-600 hover:underline">Privacy Policy</Link>
            <span aria-hidden="true">|</span>
            <Link href="/terms-and-conditions" className="transition hover:text-emerald-600 hover:underline">Terms of Service</Link>
          </div>
        </footer>
      </div>
      </main>
    </div>
  );
}

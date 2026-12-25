"use client";

import { useEffect, useRef, useState } from "react";
import VoiceLiveTelephoneTest from "./voice-live-telephone-test";

import {
  PhoneCall,
  PhoneOff,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";

import {
  createMockVoiceCall,
  synchronizeVoiceCall,
  endVoiceCall,
  isTerminalVoiceCall,
  type VoiceCall,
} from "@/lib/voice-call-api";

interface Props {
  organizationId: string;
  voiceAgentId: string;
  agentName: string;
  onClose: () => void;
}

function VoiceSimulatedTelephoneTest({
  organizationId,
  voiceAgentId,
  agentName,
  onClose,
}: Props) {
  const [call, setCall] = useState<VoiceCall | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const requestKey = useRef<string | null>(null);
  const requestLock = useRef(false);

  const active =
    !!call && !isTerminalVoiceCall(call.status);

  const callId = call?._id;

  useEffect(() => {
    if (!callId || !active || busy || error) return;

    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      if (disposed) return;

      if (requestLock.current) {
        timer = setTimeout(poll, 2000);
        return;
      }

      requestLock.current = true;

      try {
        const updated = await synchronizeVoiceCall(
          organizationId,
          callId!
        );

        if (!disposed) {
          setCall(updated);
        }
      } catch (err) {
        if (!disposed) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to refresh call status."
          );
        }
      } finally {
        requestLock.current = false;

        if (!disposed) {
          timer = setTimeout(poll, 2000);
        }
      }
    }

    timer = setTimeout(poll, 2000);

    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [organizationId, callId, active, busy, error]);

  async function startCall() {
    if (
      busy ||
      active ||
      !confirmed ||
      requestLock.current
    ) return;

    requestLock.current = true;
    setBusy(true);
    setError("");

    try {
      if (!requestKey.current) {
        requestKey.current = crypto.randomUUID();
      }

      const result = await createMockVoiceCall(
        organizationId,
        voiceAgentId,
        requestKey.current
      );

      setCall(result);
      requestKey.current = null;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start test call."
      );
    } finally {
      requestLock.current = false;
      setBusy(false);
    }
  }

  async function stopCall() {
    if (!call || busy || requestLock.current) return;

    requestLock.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await endVoiceCall(
        organizationId,
        call._id
      );

      setCall(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to end call."
      );
    } finally {
      requestLock.current = false;
      setBusy(false);
    }
  }

  const duration = call?.durationSeconds ?? 0;

  const formattedDuration =
    String(Math.floor(duration / 60)).padStart(2, "0") +
    ":" +
    String(duration % 60).padStart(2, "0");

  const statusLabel = call
    ? call.status.replaceAll("-", " ")
    : "Ready to test";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Telephone agent test"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-xl dark:bg-zinc-900">

        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              Test Telephone Agent
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {agentName}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close telephone test"
            disabled={busy || active}
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          <span>
            Simulation only. No telephone connection,
            microphone audio, AI requests or telephony charges.
          </span>
        </div>

        <div className="flex flex-col items-center py-8">
          <div
            className={
              "flex h-20 w-20 items-center justify-center rounded-full " +
              (active
                ? "animate-pulse bg-emerald-100 text-emerald-600"
                : "bg-gray-100 text-gray-500")
            }
          >
            <PhoneCall className="h-9 w-9" />
          </div>

          <div className="mt-5 text-4xl font-semibold tabular-nums">
            {formattedDuration}
          </div>

          <div className="mt-2 text-sm font-medium capitalize text-emerald-600">
            {statusLabel}
          </div>

          <p className="mt-1 text-xs text-gray-500">
            Simulated duration
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border p-3">
            <p className="text-xs text-gray-500">
              Telephony provider
            </p>
            <p className="mt-1 font-medium">Mock</p>
          </div>

          <div className="rounded-xl border p-3">
            <p className="text-xs text-gray-500">
              Billable seconds
            </p>
            <p className="mt-1 font-medium">
              {call?.billableSeconds ?? 0}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}

            {active && (
              <button
                type="button"
                onClick={() => setError("")}
                className="ml-2 font-semibold underline"
              >
                Retry status
              </button>
            )}
          </div>
        )}

        {!active && (
          <label className="mt-5 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={event =>
                setConfirmed(event.target.checked)
              }
              className="mt-1 accent-emerald-600"
            />
            I understand this is a simulated telephone call.
          </label>
        )}

        <div className="mt-5">
          {active ? (
            <button
              type="button"
              disabled={busy}
              onClick={stopCall}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <PhoneOff className="h-4 w-4" />}
              End Call
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || !confirmed}
              onClick={startCall}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00A878] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <PhoneCall className="h-4 w-4" />}
              {call ? "Start Another Test" : "Start Test Call"}
            </button>
          )}
        </div>

      </div>
    </div>
  );
}


export default function VoiceTelephoneTest(props: Props) {
  const [mode, setMode] =
    useState<"select" | "mock" | "live">("select");

  if (mode === "mock") {
    return <VoiceSimulatedTelephoneTest {...props} />;
  }

  if (mode === "live") {
    return <VoiceLiveTelephoneTest {...props} />;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select telephone test mode"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 text-gray-900 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Test Telephone Agent
          </h2>

          <button
            type="button"
            aria-label="Close"
            onClick={props.onClose}
            className="rounded-lg p-2 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <p className="mt-1 text-sm text-gray-500">
          {props.agentName}
        </p>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={() => setMode("mock")}
            className="w-full rounded-xl border p-4 text-left hover:bg-gray-50"
          >
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck size={20} />
              Simulated Call
            </div>

            <p className="mt-1 text-xs text-gray-500">
              Free simulation. No real telephone connection.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("live")}
            className="w-full rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left hover:bg-emerald-100"
          >
            <div className="flex items-center gap-2 font-semibold text-emerald-700">
              <PhoneCall size={20} />
              Live Call
            </div>

            <p className="mt-1 text-xs text-emerald-700">
              Real telephone conversation using Plivo and Gemini Live.
              Charges apply.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}

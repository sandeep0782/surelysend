"use client";

import { useEffect, useRef, useState } from "react";
import { PhoneCall, Loader2, RefreshCw, X } from "lucide-react";

import {
  getPlivoLiveConfig,
  createPlivoLiveCall,
  listPlivoLiveCalls,
  isTerminalVoiceCall,
  type PlivoLiveConfig,
  type PlivoLiveCall,
} from "@/lib/voice-call-api";

interface Props {
  organizationId: string;
  voiceAgentId: string;
  agentName: string;
  onClose: () => void;
}

export default function VoiceLiveTelephoneTest({
  organizationId,
  voiceAgentId,
  agentName,
  onClose,
}: Props) {
  const [config, setConfig] =
    useState<PlivoLiveConfig | null>(null);

  const [calls, setCalls] =
    useState<PlivoLiveCall[]>([]);

  const [call, setCall] =
    useState<PlivoLiveCall | null>(null);

  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [uncertain, setUncertain] = useState(false);

  const requestLock = useRef(false);
  const requestKey = useRef<string | null>(null);

  const active =
    calls.some(item =>
      !isTerminalVoiceCall(item.status) ||
      item.dispatchStatus === "uncertain"
    ) ||
    Boolean(call && !isTerminalVoiceCall(call.status));

  useEffect(() => {
    let disposed = false;
    const controller = new AbortController();

    async function refresh() {
      try {
        const [settings, history] = await Promise.all([
          getPlivoLiveConfig(
            organizationId,
            controller.signal
          ),
          listPlivoLiveCalls(
            organizationId,
            controller.signal
          ),
        ]);

        if (disposed) return;

        setConfig(settings);
        setCalls(history.calls);
        setStatusError("");

        setCall(previous => {
          if (!previous) return previous;

          return history.calls.find(
            item => item._id === previous._id
          ) || previous;
        });
      } catch (err) {
        if (!disposed) {
          setStatusError(
            err instanceof Error
              ? err.message
              : "Unable to refresh live calls."
          );
        }
      } finally {
        if (!disposed) setLoading(false);
      }
    }

    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      await refresh();

      if (!disposed) {
        timer = setTimeout(poll, 3000);
      }
    }

    void poll();

    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [organizationId]);

  async function startCall() {
    if (
      requestLock.current ||
      busy ||
      active ||
      uncertain ||
      statusError ||
      !confirmed ||
      !config?.enabled ||
      !config.configured
    ) return;

    requestLock.current = true;
    setBusy(true);
    setError("");

    try {
      if (!requestKey.current) {
        requestKey.current = crypto.randomUUID();
      }

      const result = await createPlivoLiveCall(
        organizationId,
        voiceAgentId,
        requestKey.current
      );

      setCall(result);
      setCalls(previous => [
        result,
        ...previous.filter(item => item._id !== result._id),
      ]);

      requestKey.current = null;
    } catch (err) {
      setUncertain(true);

      setError(
        (err instanceof Error
          ? err.message
          : "Call submission could not be confirmed.") +
        " Check live call history before attempting another call."
      );
    } finally {
      setConfirmed(false);
      setBusy(false);
      requestLock.current = false;
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live telephone test"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 text-gray-900 shadow-xl">

        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00A878]">
              <PhoneCall size={16} />
              VOICE AI
            </div>

            <h2 className="mt-2 text-xl font-semibold">
              Live Telephone Call
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              {agentName}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close live call"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          This places a real telephone call using Plivo and Gemini Live.
          Provider charges apply. Only the authorized test number
          can be called. Conversation transcripts may be stored.
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {[
            ["Telephony provider", "Plivo"],
            ["AI provider", "Gemini Live"],
            ["Destination", config?.destination || "Not configured"],
            ["Maximum duration", "60 seconds"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border p-3">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="mt-1 break-words text-sm font-semibold">
                {value}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center py-6">
          <div className={
            "flex h-20 w-20 items-center justify-center rounded-full " +
            (active
              ? "animate-pulse bg-emerald-100 text-emerald-600"
              : "bg-gray-100 text-gray-500")
          }>
            <PhoneCall size={34} />
          </div>

          <p className="mt-4 text-lg font-semibold capitalize">
            {call
              ? call.status.replaceAll("-", " ")
              : active
                ? "Call active or awaiting reconciliation"
                : "Ready to call"}
          </p>

          {call && (
            <p className="mt-1 text-sm text-gray-500">
              {call.durationSeconds} seconds
              {" · "}
              {call.dispatchStatus}
            </p>
          )}
        </div>

        {!loading && !config?.enabled && (
          <p className="rounded-lg bg-gray-100 p-3 text-sm text-gray-600">
            Live calling is currently disabled on the server.
          </p>
        )}

        {config?.enabled && !config.configured && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Authorized telephone numbers are not configured.
          </p>
        )}

        {(error || statusError) && (
          <div role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error || statusError}
          </div>
        )}

        <label className="mt-5 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy || active || uncertain || !config?.enabled}
            onChange={event => setConfirmed(event.target.checked)}
            className="mt-1 accent-emerald-600"
          />
          <span>
            I confirm the recipient has consented to this AI test call
            and transcription, and I authorize the provider charges.
          </span>
        </label>

        <button
          type="button"
          disabled={
            loading ||
            busy ||
            active ||
            uncertain ||
            Boolean(statusError) ||
            !confirmed ||
            !config?.enabled ||
            !config.configured
          }
          onClick={startCall}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00A878] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy
            ? <Loader2 size={18} className="animate-spin" />
            : <PhoneCall size={18} />}
          Start Live Call
        </button>

        <div className="mt-6 border-t pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Recent Live Calls
            </h3>

            <span className="flex items-center gap-1 text-xs text-gray-500">
              <RefreshCw size={12} />
              Auto refresh
            </span>
          </div>

          {calls.length === 0 ? (
            <p className="py-4 text-sm text-gray-500">
              No live calls recorded.
            </p>
          ) : (
            <div className="mt-3 max-h-48 divide-y overflow-y-auto">
              {calls.map(item => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{item.toNumber}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(item.createdAt).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="capitalize font-medium">
                      {item.status.replaceAll("-", " ")}
                    </p>
                    <p className="text-xs text-gray-500">
                      {item.durationSeconds}s
                      {" · "}
                      {item.dispatchStatus}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="mt-4 text-xs text-gray-500">
          Closing this window does not disconnect a live call.
          Hang up using the recipient telephone.
        </p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic, MicOff, Phone, PhoneOff,
  AudioLines, Loader2
} from "lucide-react";
import { connectVoiceAgent } from "@/lib/voice-realtime-client";
import { connectGeminiVoiceAgent } from "@/lib/voice-gemini-client";
import { connectGeminiLiveVoiceAgent } from "@/lib/voice-gemini-live-client";

import {
  startVoiceConversation,
  saveVoiceConversationMessage,
  endVoiceConversation,
  type VoiceConversationStatus,
} from "@/lib/voice-agent-api";

type Connection = Awaited<ReturnType<typeof connectVoiceAgent>>;

type ConversationSession = {
  id: string;
  organizationId: string;
  queue: Promise<void>;
  closed: boolean;
  saveFailed: boolean;
};

export default function VoiceAgentTest({
  agentId,
  organizationId,
  language,
  openingMessage,
}: {
  agentId: string;
  organizationId: string;
  language: string;
  openingMessage: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const connection = useRef<Connection | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);

  const conversationSession =
    useRef<ConversationSession | null>(null);

  const [consent, setConsent] = useState(false);
  const [storageStatus, setStorageStatus] = useState("");
  const [conversationId, setConversationId] = useState("");

  function queueMessage(
    session: ConversationSession,
    role: "user" | "assistant",
    text: string,
  ) {
    if (session.closed || !text.trim()) return;

    session.queue = session.queue.then(async () => {
      try {
        await saveVoiceConversationMessage(
          session.organizationId,
          session.id,
          role,
          text,
        );
      } catch {
        session.saveFailed = true;
        if (conversationSession.current === session) {
          setStorageStatus("Some transcript messages could not be saved.");
        }
      }
    });
  }

  async function finishConversation(
    session: ConversationSession,
    status: VoiceConversationStatus,
    reason = "",
    updateUI = true,
  ) {
    if (session.closed) return;

    session.closed = true;

    await session.queue;

    try {
      await endVoiceConversation(
        session.organizationId,
        session.id,
        status,
        session.saveFailed
          ? (reason + " Transcript storage incomplete.").trim()
          : reason,
      );

      if (updateUI && conversationSession.current === session) {
        setStorageStatus(
          session.saveFailed
            ? "Conversation saved with incomplete transcript."
            : "Conversation saved successfully."
        );
      }
    } catch {
      if (updateUI && conversationSession.current === session) {
        setStorageStatus("Unable to finalize conversation storage.");
      }
    }
  }

  const [provider, setProvider] =
    useState<"gemini-live" | "gemini" | "openai">("gemini-live");

  const [status, setStatus] = useState("idle");
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState<string[]>([]);

  useEffect(() => {
    const activeGeneration = generation;
    return () => {
      activeGeneration.current++;
      connection.current?.disconnect();

      const session = conversationSession.current;

      if (session) {
        void finishConversation(
          session,
          "cancelled",
          "Test component closed.",
          false,
        );
      }
    };
  }, []);

  useEffect(() => {
    if (status !== "connected") return;

    const timer = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  function stop(
    finalStatus: VoiceConversationStatus = "completed",
    reason = "",
  ) {
    generation.current++;
    connection.current?.disconnect();
    connection.current = null;

    const session = conversationSession.current;

    if (session && !session.closed) {
      setStorageStatus("Saving conversation...");

      void finishConversation(session, finalStatus, reason);
    }

    setStatus("idle");
    setMuted(false);
    setConsent(false);
  }

  async function start() {
    if (!audio.current || busy.current || connection.current || !consent) return;

    const audioElement = audio.current;

    busy.current = true;
    const attempt = ++generation.current;

    setStatus("connecting");
    setError("");
    setSeconds(0);
    setTranscript([]);
    setMuted(false);
    setStorageStatus("Creating conversation...");
    setConversationId("");
    conversationSession.current = null;

    let session: ConversationSession | null = null;

    try {
      const created = await startVoiceConversation(
        organizationId,
        agentId,
        provider === "gemini-live" ? "gemini" : provider,
        consent,
      );

      session = {
        id: created._id,
        organizationId,
        queue: Promise.resolve(),
        closed: false,
        saveFailed: false,
      };

      if (attempt !== generation.current) {
        await finishConversation(
          session,
          "cancelled",
          "Test cancelled during initialization.",
          false,
        );
        return;
      }

      conversationSession.current = session;
      setConversationId(session.id);
      setStorageStatus("Transcript storage active.");

      const activeSession = session;
      let lastVoiceError = "";

      const handleEvent = (event: Record<string, unknown>) => {
          if (attempt !== generation.current) return;

          if (event.type === "connection.ready") {
            setStatus("connected");
          }

          if (event.type === "connection.completed") {
            stop("completed");
            return;
          }

          if (event.type === "connection.timeout") {
            stop(
              lastVoiceError ? "failed" : "completed",
              lastVoiceError || "Browser test time limit reached.",
            );
          }

          if (event.type === "audio.playback.blocked") {
            setError("Audio playback blocked. Use the audio player below.");
          }

          if (
            event.type === "conversation.item.input_audio_transcription.completed"
            && typeof event.transcript === "string"
          ) {
            setTranscript(previous => [
              ...previous,
              "You: " + event.transcript
            ]);

            queueMessage(activeSession, "user", event.transcript);
          }

          if (
            event.type === "response.output_audio_transcript.done"
            && typeof event.transcript === "string"
          ) {
            setTranscript(previous => [
              ...previous,
              "AI: " + event.transcript
            ]);

            queueMessage(activeSession, "assistant", event.transcript);
          }

          if (event.type === "error") {
            const detail = event.error as { message?: string } | undefined;
            lastVoiceError = detail?.message || "Realtime voice error.";
            setError(lastVoiceError);
          }
      };

      const result = provider === "gemini-live"
        ? await connectGeminiLiveVoiceAgent(
            agentId,
            organizationId,
            handleEvent,
          )
        : provider === "gemini"
        ? await connectGeminiVoiceAgent(
            agentId,
            organizationId,
            language,
            openingMessage,
            handleEvent,
          )
        : await connectVoiceAgent(
            agentId,
            organizationId,
            audioElement,
            handleEvent,
          );

      if (attempt !== generation.current) {
        result.disconnect();
        return;
      }

      connection.current = result;

    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Connection failed.";

      if (session) {
        await finishConversation(
          session,
          "failed",
          message,
          attempt === generation.current,
        );
      }

      if (attempt === generation.current) {
        setError(message);
        setStatus("idle");
        setConsent(false);

        if (!session) {
          setStorageStatus("Conversation could not be created.");
        }
      }
    } finally {
      busy.current = false;
    }
  }

  function toggleMute() {
    if (!connection.current) return;
    connection.current.setMuted(!muted);
    setMuted(!muted);
  }

  const duration =
    String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0");

  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
      <div className="flex items-center gap-2 font-semibold text-emerald-800">
        <AudioLines size={18} />
        Test Voice Agent
      </div>

      <p className="mt-1 text-xs text-gray-500">
        Browser conversation only. No telephone call.
        {provider === "gemini-live"
          ? " Microphone audio is streamed directly to Gemini Live."
          : provider === "gemini"
          ? " Speech is recognized by your browser and text is sent to Gemini."
          : " Microphone audio is sent to OpenAI."}
      </p>

      <div className="mt-4">
        <label className="block text-sm font-medium text-gray-700">
          AI Provider
        </label>

        <select
          value={provider}
          disabled={status !== "idle"}
          onChange={event =>
            setProvider(event.target.value as "gemini-live" | "gemini" | "openai")
          }
          className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm"
        >
          <option value="gemini-live">
            Google Gemini — Live Native Audio
          </option>
          <option value="gemini">
            Google Gemini — Browser Voice
          </option>
          <option value="openai">
            OpenAI — Realtime Voice
          </option>
        </select>

        <p className="mt-1 text-xs text-gray-500">
          {provider === "gemini-live"
            ? "Native AI voice with real-time audio and interruptions. API quotas apply."
            : provider === "gemini"
            ? "Uses browser speech recognition and synthesis. API quotas apply."
            : "Requires OpenAI Realtime API access and credits."}
        </p>
      </div>

      <label className="mt-4 flex items-start gap-2 rounded-lg border bg-white p-3 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={consent}
          disabled={status !== "idle"}
          onChange={event => setConsent(event.target.checked)}
          className="mt-1 accent-emerald-600"
        />
        <span>
          I consent to microphone processing and saving this test
          conversation transcript in SurelySend.
          Do not share confidential information.
        </span>
      </label>

      <div className="py-5 text-center">
        <div className="text-3xl font-semibold tabular-nums">
          {duration}
        </div>

        <p className="mt-2 text-sm text-gray-500">
          {status === "connected"
            ? "Conversation active"
            : status === "connecting"
            ? "Connecting to AI..."
            : "Ready to test"}
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          disabled={status !== "idle" || !consent}
          onClick={() => void start()}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {status === "connecting"
            ? <Loader2 size={16} className="animate-spin" />
            : <Phone size={16} />}
          Start test
        </button>

        <button
          type="button"
          disabled={status !== "connected"}
          onClick={toggleMute}
          className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm disabled:opacity-50"
        >
          {muted ? <MicOff size={16} /> : <Mic size={16} />}
          {muted ? "Unmute" : "Mute"}
        </button>

        <button
          type="button"
          disabled={status === "idle"}
          onClick={() => stop(
            status === "connecting" ? "cancelled" : "completed"
          )}
          className="flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-sm text-white disabled:opacity-50"
        >
          <PhoneOff size={16} />
          End
        </button>
      </div>

      <audio
        ref={audio}
        autoPlay
        controls
        className={provider === "openai" ? "mt-4 w-full" : "hidden"}
      />

      {storageStatus && (
        <div role="status" className="mt-3 rounded-lg border bg-white p-3 text-xs text-gray-600">
          <p>{storageStatus}</p>
          {conversationId && (
            <p className="mt-1 break-all">
              Conversation ID: {conversationId}
            </p>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-4 border-t pt-3">
        <h4 className="text-sm font-semibold">Live transcript</h4>

        <div className="mt-2 max-h-60 space-y-2 overflow-y-auto rounded-lg bg-white p-3 text-sm">
          {transcript.length === 0
            ? <p className="text-gray-400">Conversation will appear here.</p>
            : transcript.map((line, index) => (
                <p key={index} className="break-words">{line}</p>
              ))}
        </div>
      </div>
    </div>
  );
}

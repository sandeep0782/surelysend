"use client";

import { GoogleGenAI } from "@google/genai";
import { createGeminiLiveSession } from "./voice-agent-api";

type VoiceEvent = Record<string, unknown>;

export async function connectGeminiLiveVoiceAgent(
  agentId: string,
  organizationId: string,
  onEvent: (event: VoiceEvent) => void,
) {
  let closed = false;
  let muted = false;
  let ready = false;

  let session: Awaited<
    ReturnType<GoogleGenAI["live"]["connect"]>
  > | undefined;

  let stream: MediaStream | undefined;
  let inputContext: AudioContext | undefined;
  let outputContext: AudioContext | undefined;
  let processor: ScriptProcessorNode | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let silentGain: GainNode | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  let nextPlaybackTime = 0;
  let userTranscript = "";
  let assistantTranscript = "";

  const playing = new Set<AudioBufferSourceNode>();

  function emit(type: string, data: VoiceEvent = {}) {
    onEvent({ type, ...data });
  }

  function flushTranscripts() {
    if (userTranscript.trim()) {
      emit(
        "conversation.item.input_audio_transcription.completed",
        { transcript: userTranscript.trim() }
      );
      userTranscript = "";
    }

    if (assistantTranscript.trim()) {
      emit("response.output_audio_transcript.done", {
        transcript: assistantTranscript.trim(),
      });
      assistantTranscript = "";
    }
  }

  function stopPlayback() {
    for (const node of playing) {
      try { node.stop(); } catch {}
    }

    playing.clear();
    nextPlaybackTime = 0;
  }

  function disconnect() {
    if (closed) return;

    closed = true;
    ready = false;

    if (timer) clearTimeout(timer);

    stopPlayback();

    if (processor) processor.onaudioprocess = null;

    processor?.disconnect();
    source?.disconnect();
    silentGain?.disconnect();

    stream?.getTracks().forEach(track => track.stop());

    if (inputContext) void inputContext.close().catch(() => {});
    if (outputContext) void outputContext.close().catch(() => {});

    try { session?.close(); } catch {}
  }

  function playAudio(base64: string, mimeType = "") {
    if (closed || !outputContext) return;

    const raw = atob(base64);
    const bytes = new Uint8Array(raw.length);

    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }

    const sampleCount = Math.floor(bytes.length / 2);
    if (!sampleCount) return;

    const rate = Number(
      mimeType.match(/rate=(\d+)/)?.[1] || 24000
    );

    const view = new DataView(bytes.buffer);
    const buffer = outputContext.createBuffer(
      1, sampleCount, rate
    );

    const channel = buffer.getChannelData(0);

    for (let i = 0; i < sampleCount; i++) {
      channel[i] = view.getInt16(i * 2, true) / 32768;
    }

    const node = outputContext.createBufferSource();
    node.buffer = buffer;
    node.connect(outputContext.destination);

    const startTime = Math.max(
      outputContext.currentTime + 0.03,
      nextPlaybackTime
    );

    nextPlaybackTime = startTime + buffer.duration;

    playing.add(node);
    node.onended = () => {
      playing.delete(node);
      node.disconnect();
    };

    node.start(startTime);
  }

  try {
    inputContext = new AudioContext({ sampleRate: 16000 });
    outputContext = new AudioContext({ sampleRate: 24000 });

    await Promise.all([
      inputContext.resume(),
      outputContext.resume(),
    ]);

    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const credentials = await createGeminiLiveSession(
      agentId,
      organizationId,
    );

    const ai = new GoogleGenAI({
      apiKey: credentials.token,
      httpOptions: { apiVersion: "v1alpha" },
    });

    let setupResolve!: () => void;
    let setupReject!: (error: Error) => void;

    const setup = new Promise<void>((resolve, reject) => {
      setupResolve = resolve;
      setupReject = reject;
    });

    // Prevent an unhandled rejection during connection setup.
    void setup.catch(() => {});

    timer = setTimeout(() => {
      setupReject(new Error("Gemini Live connection timed out."));
      disconnect();
    }, 20000);

    session = await ai.live.connect({
      model: credentials.model,
      callbacks: {
        onopen: () => {},

        onmessage: (message) => {
          if (closed) return;

          if (message.setupComplete) {
            setupResolve();
          }

          const content = message.serverContent;
          if (!content) return;

          if (content.interrupted) {
            stopPlayback();
            flushTranscripts();
          }

          if (content.inputTranscription?.text) {
            userTranscript += content.inputTranscription.text;
          }

          if (content.outputTranscription?.text) {
            assistantTranscript += content.outputTranscription.text;
          }

          for (const part of content.modelTurn?.parts || []) {
            if (part.inlineData?.data &&
                part.inlineData.mimeType?.startsWith("audio/")) {
              playAudio(
                part.inlineData.data,
                part.inlineData.mimeType
              );
            }
          }

          if (content.turnComplete) {
            flushTranscripts();
          }
        },

        onerror: () => {
          if (closed) return;

          const error = new Error("Gemini Live connection error.");

          setupReject(error);

          if (ready) {
            emit("error", { error: { message: error.message } });
            flushTranscripts();
            disconnect();
            emit("connection.timeout");
          }
        },

        onclose: (event) => {
          if (closed) return;

          setupReject(new Error(
            "Gemini Live closed: " + event.code
          ));

          if (ready) {
            flushTranscripts();

            if (event.code !== 1000) {
              emit("error", {
                error: { message: "Gemini Live disconnected." },
              });
            }

            disconnect();
            emit("connection.timeout");
          }
        },
      },
    });

    if (closed) {
      session.close();
      throw new Error("Gemini Live connection expired.");
    }

    await setup;

    if (timer) clearTimeout(timer);

    source = inputContext.createMediaStreamSource(stream);
    processor = inputContext.createScriptProcessor(4096, 1, 1);

    silentGain = inputContext.createGain();
    silentGain.gain.value = 0;

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(inputContext.destination);

    processor.onaudioprocess = (event) => {
      if (closed || muted || !ready || !session) return;

      const samples = event.inputBuffer.getChannelData(0);
      const bytes = new Uint8Array(samples.length * 2);
      const view = new DataView(bytes.buffer);

      for (let i = 0; i < samples.length; i++) {
        const value = Math.max(-1, Math.min(1, samples[i]));

        view.setInt16(
          i * 2,
          value < 0 ? value * 32768 : value * 32767,
          true
        );
      }

      let binary = "";

      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }

      try {
        session.sendRealtimeInput({
          audio: {
            data: btoa(binary),
            mimeType: `audio/pcm;rate=${inputContext!.sampleRate}`,
          },
        });
      } catch {
        emit("error", {
          error: { message: "Microphone streaming failed." },
        });
        disconnect();
        emit("connection.timeout");
      }
    };

    ready = true;

    timer = setTimeout(() => {
      flushTranscripts();
      disconnect();
      emit("connection.timeout");
    }, credentials.maxDurationSeconds * 1000);

    session.sendClientContent({
      turns: [{
        role: "user",
        parts: [{
          text: "Begin the test conversation using your configured opening message.",
        }],
      }],
      turnComplete: true,
    });

    emit("connection.ready");

    return {
      disconnect,
      model: credentials.model,
      voice: credentials.voice,

      setMuted(value: boolean) {
        muted = value;

        stream?.getAudioTracks().forEach(track => {
          track.enabled = !value;
        });

        if (value && ready && !closed) {
          try {
            session?.sendRealtimeInput({
              audioStreamEnd: true,
            });
          } catch {}
        }
      },
    };
  } catch (error) {
    disconnect();
    throw error;
  }
}

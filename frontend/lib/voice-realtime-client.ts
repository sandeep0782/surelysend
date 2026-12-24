import { createVoiceTestSession } from "./voice-agent-api";

export async function connectVoiceAgent(
  agentId: string,
  organizationId: string,
  audioElement: HTMLAudioElement,
  onEvent: (event: Record<string, unknown>) => void,
) {
  const pc = new RTCPeerConnection();
  let stream: MediaStream | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const dc = pc.createDataChannel("oai-events");

  function disconnect() {
    if (timer) clearTimeout(timer);
    stream?.getTracks().forEach(track => track.stop());
    dc.close();
    pc.close();
    audioElement.srcObject = null;
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
    });

    stream.getTracks().forEach(track => {
      pc.addTrack(track, stream!);
    });

    pc.ontrack = event => {
      audioElement.srcObject =
        event.streams[0] || new MediaStream([event.track]);

      void audioElement.play().catch(() => {
        onEvent({ type: "audio.playback.blocked" });
      });
    };

    dc.onmessage = event => {
      try {
        onEvent(JSON.parse(event.data));
      } catch {
        // Ignore malformed events.
      }
    };

    dc.onopen = () => {
      onEvent({ type: "connection.ready" });

      dc.send(JSON.stringify({
        type: "response.create",
        response: {
          instructions:
            "Begin the conversation using your configured opening message.",
        },
      }));
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const session = await createVoiceTestSession(
      agentId,
      organizationId,
    );

    const response = await fetch(
      "https://api.openai.com/v1/realtime/calls",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.clientSecret}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp,
        signal: AbortSignal.timeout(20000),
      },
    );

    if (!response.ok) {
      throw new Error(
        `Voice connection failed (${response.status}). Check API billing and model access.`,
      );
    }

    await pc.setRemoteDescription({
      type: "answer",
      sdp: await response.text(),
    });

    // Five-minute local development test limit.
    timer = setTimeout(() => {
      disconnect();
      onEvent({ type: "connection.timeout" });
    }, 300000);

    return {
      disconnect,
      model: session.model,
      voice: session.voice,

      setMuted(muted: boolean) {
        stream?.getAudioTracks().forEach(track => {
          track.enabled = !muted;
        });
      },
    };
  } catch (error) {
    disconnect();
    throw error;
  }
}

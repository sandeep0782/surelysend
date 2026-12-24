import {
  generateGeminiVoiceReply,
  type GeminiVoiceMessage,
} from "./voice-agent-api";

interface RecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => BrowserRecognition;

function shouldEndConversation(message: string): boolean {
  const normalized = message
    .toLowerCase()
    .replace(/[.,!?।;:，]/g, " ")
    .replace(/\\s+/g, " ")
    .trim();

  const closingPhrases = [
    "bye",
    "goodbye",
    "good bye",
    "bye bye",
    "okay bye",
    "ok bye",
    "thank you bye",
    "thanks bye",
    "end the call",
    "end the conversation",
    "disconnect the call",
    "please end the call",
    "please disconnect",
    "stop the conversation",
    "stop talking",
    "call band karo",
    "phone band karo",
    "bas ho gaya",
    "theek hai bye",
    "ok thank you",
    "okay thank you",
    "बाय",
    "ओके बाय",
    "ठीक है बाय",
    "ओके थैंक यू",
    "ठीक है धन्यवाद",
    "फोन रखो",
    "फोन रख दीजिए",
    "कॉल बंद करो",
    "कॉल बंद कर दीजिए",
    "बस हो गया",
    "अब बात नहीं करनी",
    "फिर बात करेंगे",
    "આવજો",
    "ફોન બંધ કરો",
    "કોલ બંધ કરો",
    "બરાબર આવજો",
    "પછી વાત કરીશું",
  ];

  return closingPhrases.includes(normalized);
}

export async function connectGeminiVoiceAgent(
  agentId: string,
  organizationId: string,
  language: string,
  openingMessage: string,
  onEvent: (event: Record<string, unknown>) => void,
) {
  const browser = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };

  const Recognition =
    browser.SpeechRecognition ||
    browser.webkitSpeechRecognition;

  if (!Recognition || !window.speechSynthesis) {
    throw new Error(
      "Browser voice features are unavailable. Please use Google Chrome."
    );
  }

  const recognition = new Recognition();

  const languages: Record<string, string> = {
    "hi-en": "hi-IN",
    hi: "hi-IN",
    en: "en-IN",
    gu: "gu-IN",
  };

  const locale = languages[language] || "en-IN";

  recognition.lang = locale;
  recognition.continuous = false;
  recognition.interimResults = false;

  const history: GeminiVoiceMessage[] = [];

  let active = true;
  let muted = false;
  let processing = false;
  let speaking = false;
  let listening = false;

  let timer: ReturnType<typeof setTimeout>;
  let restartTimer: ReturnType<typeof setTimeout>;
  let controller: AbortController | null = null;

  function listen() {
    if (!active || muted || processing || speaking || listening) {
      return;
    }

    try {
      recognition.start();
      listening = true;
    } catch {
      listening = false;
    }
  }

  function scheduleListen(delay = 350) {
    clearTimeout(restartTimer);
    restartTimer = setTimeout(listen, delay);
  }

  function speak(text: string, endAfterSpeech = false) {
    if (!active) return;

    speaking = true;

    onEvent({
      type: "response.output_audio_transcript.done",
      transcript: text,
    });

    const utterance = new SpeechSynthesisUtterance(text);

    const speechLocale =
      /[\u0A80-\u0AFF]/.test(text) ? "gu-IN" :
      /[\u0900-\u097F]/.test(text) ? "hi-IN" :
      language === "hi-en" ? "en-IN" : locale;

    utterance.lang = speechLocale;
    utterance.rate = 0.90;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();

    const exactVoices = voices.filter(
      v => v.lang.toLowerCase() === speechLocale.toLowerCase()
    );

    const voice =
      exactVoices.find(v => /google|natural|neural/i.test(v.name)) ||
      exactVoices[0] ||
      voices.find(v =>
        v.lang.toLowerCase().startsWith(
          speechLocale.split("-")[0].toLowerCase()
        )
      );

    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      speaking = false;

      if (!active) return;

      if (endAfterSpeech) {
        disconnect();
        onEvent({
          type: "connection.completed",
          reason: "Customer ended the conversation.",
        });
        return;
      }

      scheduleListen();
    };

    utterance.onerror = () => {
      speaking = false;

      if (!active) return;

      onEvent({
        type: "error",
        error: { message: "Voice playback failed." },
      });

      if (endAfterSpeech) {
        disconnect();
        onEvent({ type: "connection.timeout" });
        return;
      }

      scheduleListen();
    };

    window.speechSynthesis.speak(utterance);
  }

  recognition.onresult = async event => {
    if (!active || muted || processing || speaking) return;

    const message =
      event.results[0]?.[0]?.transcript?.trim();

    if (!message) return;

    processing = true;

    onEvent({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: message,
    });

    const endRequested = shouldEndConversation(message);

    if (endRequested) {
      const closingMessages: Record<string, string> = {
        "hi-en": "आपका धन्यवाद। नमस्ते।",
        hi: "आपका बहुत धन्यवाद। नमस्ते।",
        en: "Thank you for your time. Goodbye.",
        gu: "તમારો ખૂબ આભાર. આવજો.",
      };

      processing = false;

      speak(
        closingMessages[language] || closingMessages.en,
        true,
      );

      return;
    }

    controller = new AbortController();

    try {
      const result = await generateGeminiVoiceReply(
        agentId,
        organizationId,
        message,
        history,
        controller.signal,
      );

      if (!active) return;

      history.push(
        { role: "user", text: message },
        { role: "model", text: result.reply },
      );

      if (history.length > 20) {
        history.splice(0, history.length - 20);
      }

      speak(result.reply);

    } catch (error) {
      if (!active) return;

      onEvent({
        type: "error",
        error: {
          message: error instanceof Error
            ? error.message
            : "Gemini response failed.",
        },
      });

    } finally {
      processing = false;
      controller = null;

      if (!speaking) scheduleListen(3000);
    }
  };

  recognition.onend = () => {
    listening = false;

    if (active && !muted && !processing && !speaking) {
      scheduleListen();
    }
  };

  recognition.onerror = event => {
    if (!active || muted || event.error === "aborted") {
      return;
    }

    if (event.error === "no-speech") return;

    onEvent({
      type: "error",
      error: {
        message: "Microphone error: " + event.error,
      },
    });

    disconnect();

    onEvent({ type: "connection.timeout" });
  };

  function disconnect() {
    active = false;

    clearTimeout(timer);
    clearTimeout(restartTimer);

    controller?.abort();

    recognition.onend = null;
    recognition.onresult = null;
    recognition.onerror = null;

    recognition.abort();

    window.speechSynthesis.cancel();
  }

  function setMuted(value: boolean) {
    muted = value;

    if (muted) {
      clearTimeout(restartTimer);
      recognition.abort();
    } else {
      scheduleListen();
    }
  }

  timer = setTimeout(() => {
    disconnect();
    onEvent({ type: "connection.timeout" });
  }, 300000);

  onEvent({ type: "connection.ready" });

  if (openingMessage.trim()) {
    history.push({
      role: "model",
      text: openingMessage,
    });

    speak(openingMessage);
  } else {
    listen();
  }

  return {
    disconnect,
    setMuted,
    model: "gemini-3.5-flash-lite",
    voice: "browser",
  };
}

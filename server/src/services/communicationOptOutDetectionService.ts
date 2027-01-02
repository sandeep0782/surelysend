export type CommunicationChannel =
  "whatsapp" | "email" | "voice";

export type OptOutDecision = {
  action: "unsubscribe" | "review" | "none";
  scope: "current" | "all" | CommunicationChannel;
  reason: string;
};

function normalizeReply(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!?,।]+$/u, "")
    .trim();
}

const allChannelRequests = new Set([
  "stop all",
  "unsubscribe from everything",
  "unsubscribe from all",
  "unsubscribe from all communications",
  "unsubscribe me from everything",
  "stop all communications",
  "stop all marketing",
  "stop contacting me on all channels",
  "do not contact me again on any channel",
  "don't contact me on any channel",
  "sab messages band karo",
  "सभी मैसेज बंद करो",
  "किसी भी माध्यम से संपर्क मत करो",
]);

const currentChannelRequests = new Set([
  "mane ras nathi",
  "mane interest nathi",
  "ras nathi",
  "mane nathi joitu",
  "mane nathi joie",
  "મને ઇન્ટરેસ્ટ નથી",
  "not interested",
  "i am not interested",
  "i'm not interested",
  "no thanks, not interested",
  "not interested anymore",
  "please don't message me",
  "please do not message me",
  "don't message me",
  "do not message me",
  "stop messages",
  "stop msg",
  "nahi chahiye",
  "mujhe nahi chahiye",
  "interest nahi hai",
  "msg band karo",
  "नहीं चाहिए",
  "मुझे नहीं चाहिए",
  "मैसेज बंद करो",
  "मुझे दिलचस्पी नहीं है",
  "મેસેજ મોકલશો નહીં",
  "મેસેજ મોકલવાનું બંધ કરો",
  "મેસેજ બંધ કરો",
  "મેસેજ ના કરો",
  "મેસેજ ન મોકલો",
  "નથી જોઈતું",
  "મને નથી જોઈતું",
  "રસ નથી",
  "મને રસ નથી",
  "stop",
  "unsubscribe",
  "unsubscribe me",
  "please unsubscribe me",
  "opt out",
  "opt-out",
  "remove me from your list",
  "please remove me from your list",
  "stop messaging me",
  "please stop messaging me",
  "do not message me again",
  "don't message me again",
  "don't send me messages",
  "do not send me messages",
  "please stop sending me messages",
  "stop sending messages",
  "stop sending promotional messages",
  "stop sending marketing messages",
  "no more messages",
  "message mat bhejo",
  "messages mat bhejo",
  "msg mat bhejo",
  "mujhe message mat bhejo",
  "message band karo",
  "message bhejna band karo",
  "मैसेज मत भेजो",
  "मैसेज भेजना बंद करो",
  "मुझे मैसेज मत भेजो",
  "संदेश भेजना बंद करो",
]);

const specificChannelRequests: Record<
  CommunicationChannel,
  Set<string>
> = {
  whatsapp: new Set([
    "stop whatsapp",
    "unsubscribe whatsapp",
    "stop whatsapp messages",
    "stop sending whatsapp messages",
    "do not send me whatsapp messages",
    "don't send me whatsapp messages",
    "whatsapp message mat bhejo",
    "whatsapp messages band karo",
    "व्हाट्सएप मैसेज मत भेजो",
  ]),
  email: new Set([
    "stop email",
    "stop emails",
    "unsubscribe email",
    "unsubscribe from emails",
    "stop emailing me",
    "stop sending me emails",
    "please stop emailing me",
    "do not send me emails",
    "don't send me emails",
    "email mat bhejo",
    "email band karo",
    "ईमेल मत भेजो",
    "ईमेल भेजना बंद करो",
  ]),
  voice: new Set([
    "don't call me again",
    "do not call me again",
    "please don't call me again",
    "never call me again",
    "please do not call me",
    "stop calling",
    "don't call again",
    "call band karo",
    "dobara call mat karo",
    "mujhe call mat karo",
    "फोन मत करो",
    "फोन बंद करो",
    "दोबारा फोन मत करना",
    "मुझे कॉल मत करो",
    "फिर से फोन मत करना",
    "ફોન ન કરો",
    "ફોન ના કરો",
    "મને ફોન ન કરો",
    "કોલ ન કરો",
    "ફોન કરવાનું બંધ કરો",
    "ફરી ફોન ન કરશો",
    "phone na karo",
    "mane phone na karo",
    "call na karo",
    "stop calls",
    "stop calling me",
    "do not call me",
    "don't call me",
    "please stop calling me",
    "no more calls",
    "unsubscribe from calls",
    "call mat karo",
    "phone mat karo",
    "मुझे फोन मत करो",
    "कॉल मत करो",
  ]),
};

const ambiguousRequests = [
  /\bunsubscribe\b/i,
  /\bopt[\s-]?out\b/i,
  /\bstop\b.*\b(message|messages|emails?|calling|calls|marketing|contacting)\b/i,
  /\b(?:don't|do not|never)\b.*\b(message|send|call|contact|email)\b/i,
  /\bremove me\b/i,
  /\bnot interested\b/i,
  /\b(?:message|msg|email|call|phone)\b.*\b(?:mat|band)\b/i,
  /(?:मैसेज|संदेश|ईमेल|फोन|कॉल|संपर्क).*(?:मत|बंद)/u,
];

/**
 * Input must contain only the latest customer-authored message.
 * Do not pass quoted email content, previous conversation history,
 * outgoing messages or system-generated content.
 */
export function detectCommunicationOptOut(
  reply: string,
  channel: CommunicationChannel
): OptOutDecision {
  const text = normalizeReply(reply);

  if (!text) {
    return {
      action: "none",
      scope: channel,
      reason: "empty_reply",
    };
  }

  if (allChannelRequests.has(text)) {
    return {
      action: "unsubscribe",
      scope: "all",
      reason: "explicit_all_channels_request",
    };
  }

  for (const target of [
    "whatsapp",
    "email",
    "voice",
  ] as const) {
    if (specificChannelRequests[target].has(text)) {
      return {
        action: "unsubscribe",
        scope: target,
        reason: "explicit_channel_request",
      };
    }
  }

  if (currentChannelRequests.has(text)) {
    return {
      action: "unsubscribe",
      scope: channel,
      reason: "explicit_unsubscribe_request",
    };
  }

  if (ambiguousRequests.some(pattern => pattern.test(text))) {
    return {
      action: "review",
      scope: channel,
      reason: "possible_unsubscribe_request",
    };
  }

  return {
    action: "none",
    scope: channel,
    reason: "no_unsubscribe_request",
  };
}

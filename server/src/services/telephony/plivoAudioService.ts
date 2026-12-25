const MULAW_BIAS = 0x84;
const MULAW_CLIP = 32635;

function decodeMuLaw(value: number): number {
  const sample = (~value) & 0xff;
  const sign = sample & 0x80;
  const exponent = (sample >> 4) & 0x07;
  const mantissa = sample & 0x0f;

  const magnitude =
    ((mantissa << 3) + MULAW_BIAS) << exponent;

  return sign
    ? MULAW_BIAS - magnitude
    : magnitude - MULAW_BIAS;
}

function encodeMuLaw(value: number): number {
  let sample = Math.max(-32768, Math.min(32767, value));
  const sign = sample < 0 ? 0x80 : 0;

  if (sample < 0) sample = -sample;

  sample = Math.min(sample, MULAW_CLIP) + MULAW_BIAS;

  let exponent = 7;

  for (
    let mask = 0x4000;
    exponent > 0 && !(sample & mask);
    mask >>= 1
  ) {
    exponent--;
  }

  const mantissa = (sample >> (exponent + 3)) & 0x0f;

  return (~(sign | (exponent << 4) | mantissa)) & 0xff;
}

// Plivo 8kHz mu-law -> Gemini 16kHz PCM.
export function plivoToGeminiAudio(
  payload: string
): string {
  const input = Buffer.from(payload, "base64");

  if (input.length > 16384) {
    throw new Error("Audio frame too large.");
  }

  const output = Buffer.alloc(input.length * 4);

  for (let i = 0; i < input.length; i++) {
    const current = decodeMuLaw(input[i]);

    const next =
      i + 1 < input.length
        ? decodeMuLaw(input[i + 1])
        : current;

    output.writeInt16LE(current, i * 4);

    output.writeInt16LE(
      Math.round((current + next) / 2),
      i * 4 + 2
    );
  }

  return output.toString("base64");
}

// Gemini 24kHz PCM -> Plivo 8kHz mu-law.
export function geminiToPlivoAudio(
  payload: string
): string {
  const input = Buffer.from(payload, "base64");

  if (input.length > 1048576 || input.length % 2 !== 0) {
    throw new Error("Invalid Gemini audio frame.");
  }

  const samples = input.length / 2;
  const output = Buffer.alloc(Math.floor(samples / 3));

  for (let i = 0; i < output.length; i++) {
    const offset = i * 6;

    const sample = Math.round(
      (
        input.readInt16LE(offset) +
        input.readInt16LE(offset + 2) +
        input.readInt16LE(offset + 4)
      ) / 3
    );

    output[i] = encodeMuLaw(sample);
  }

  return output.toString("base64");
}

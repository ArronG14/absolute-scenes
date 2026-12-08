/**
 * Phase 3.1 Back Chat audio: plain PCM WAV in and out, sample-level reversal.
 *
 * Phones record with MediaRecorder (Safari/iOS: AAC in MP4; Chromium: Opus in
 * WebM), decode that with Web Audio, mix to mono, and upload 16-bit PCM WAV —
 * a format every device can play back. The server parses the WAV, checks it,
 * and writes the genuinely reversed copy (the samples in reverse order). No
 * external services, nothing leaves the laptop.
 *
 * Pure TypeScript (no Node or DOM APIs) so the exact same code runs in the
 * browser, on the server and in the unit tests.
 */

export interface PcmAudio {
  sampleRate: number;
  /** Mono samples in [-1, 1]. */
  samples: Float32Array;
}

export const WAV_LIMITS = {
  /** Anything shorter is a mis-tap, not a recording. */
  minSeconds: 0.3,
  /** Hard cap (the record button also stops itself well before this). */
  maxSeconds: 20,
  minRate: 8000,
  maxRate: 96000,
};

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));

/** Parses a RIFF/WAVE file (PCM 8/16/24/32-bit integer or 32-bit float, any channel count) to mono float samples. */
export function parseWav(bytes: Uint8Array): PcmAudio {
  if (bytes.length < 44 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WAVE') throw new Error('Not a WAV file');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fmt: { format: number; channels: number; rate: number; bits: number } | null = null;
  let data: { at: number; size: number } | null = null;
  let p = 12;
  while (p + 8 <= bytes.length) {
    const id = ascii(bytes, p, 4);
    const size = dv.getUint32(p + 4, true);
    const body = p + 8;
    if (id === 'fmt ') {
      let format = dv.getUint16(body, true);
      // WAVE_FORMAT_EXTENSIBLE: the real format code is the first 2 bytes of the sub-format GUID.
      if (format === 0xfffe && size >= 26) format = dv.getUint16(body + 24, true);
      fmt = { format, channels: dv.getUint16(body + 2, true), rate: dv.getUint32(body + 4, true), bits: dv.getUint16(body + 14, true) };
    } else if (id === 'data') {
      data = { at: body, size: Math.min(size, bytes.length - body) };
      break;
    }
    p = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('WAV is missing its fmt/data chunk');
  const { format, channels, rate, bits } = fmt;
  if (channels < 1 || channels > 8) throw new Error('Unsupported channel count');
  if (rate < WAV_LIMITS.minRate || rate > WAV_LIMITS.maxRate) throw new Error('Unsupported sample rate');
  const isFloat = format === 3 && bits === 32;
  if (!isFloat && !(format === 1 && [8, 16, 24, 32].includes(bits))) throw new Error('Unsupported WAV encoding');
  const bytesPer = bits / 8;
  const frames = Math.floor(data.size / (bytesPer * channels));
  const out = new Float32Array(frames);
  const read = (at: number): number => {
    if (isFloat) return dv.getFloat32(at, true);
    if (bits === 8) return (dv.getUint8(at) - 128) / 128;
    if (bits === 16) return dv.getInt16(at, true) / 32768;
    if (bits === 24) {
      const v = dv.getUint8(at) | (dv.getUint8(at + 1) << 8) | (dv.getInt8(at + 2) << 16);
      return v / 8388608;
    }
    return dv.getInt32(at, true) / 2147483648;
  };
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const base = data.at + f * bytesPer * channels;
    for (let c = 0; c < channels; c++) sum += read(base + c * bytesPer);
    out[f] = Math.max(-1, Math.min(1, sum / channels));
  }
  return { sampleRate: rate, samples: out };
}

/** Encodes mono float samples as 16-bit PCM WAV. */
export function encodeWav(audio: PcmAudio): Uint8Array {
  const n = audio.samples.length;
  const bytes = new Uint8Array(44 + n * 2);
  const dv = new DataView(bytes.buffer);
  const w = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i);
  };
  w(0, 'RIFF');
  dv.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); // PCM
  dv.setUint16(22, 1, true); // mono
  dv.setUint32(24, audio.sampleRate, true);
  dv.setUint32(28, audio.sampleRate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, audio.samples[i]));
    dv.setInt16(44 + i * 2, v < 0 ? Math.round(v * 32768) : Math.round(v * 32767), true);
  }
  return bytes;
}

/** Genuine reversal: the same samples, last first. */
export function reverseAudio(audio: PcmAudio): PcmAudio {
  const r = new Float32Array(audio.samples.length);
  for (let i = 0, n = r.length; i < n; i++) r[i] = audio.samples[n - 1 - i];
  return { sampleRate: audio.sampleRate, samples: r };
}

export const durationMs = (audio: PcmAudio) => Math.round((audio.samples.length / audio.sampleRate) * 1000);

/** Peak level (0–1): a near-silent recording usually means the microphone was blocked or muted. */
export function peak(audio: PcmAudio): number {
  let m = 0;
  for (let i = 0; i < audio.samples.length; i++) m = Math.max(m, Math.abs(audio.samples[i]));
  return m;
}

/**
 * Validates an uploaded recording and produces the stored pair: the original
 * (normalised to 16-bit mono PCM) and its reversal.
 */
export function processRecording(bytes: Uint8Array): { original: Uint8Array; reversed: Uint8Array; durationMs: number; peak: number } {
  const audio = parseWav(bytes);
  const ms = durationMs(audio);
  if (ms < WAV_LIMITS.minSeconds * 1000) throw new Error('That recording was too short — try again');
  if (ms > WAV_LIMITS.maxSeconds * 1000 + 50) throw new Error('That recording was too long');
  const level = peak(audio);
  if (level < 0.003) throw new Error('That recording was silent — check the microphone and try again');
  return { original: encodeWav(audio), reversed: encodeWav(reverseAudio(audio)), durationMs: ms, peak: level };
}

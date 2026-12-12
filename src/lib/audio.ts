/**
 * Browser-side recording. Gnani's REST endpoint wants a short WAV clip, so we
 * record with MediaRecorder, decode, resample to 16 kHz mono and re-encode as
 * 16-bit PCM WAV entirely on the device. The recording lives in memory only.
 */

export const MAX_SECONDS = 28; // Gnani's REST limit is 30 s
const TARGET_RATE = 16_000;

export interface Recording {
  wav: Blob;
  seconds: number;
}

export interface Recorder {
  stop: () => Promise<Recording>;
}

export async function startRecording(onAutoStop?: () => void): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const media = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  media.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
  const startedAt = performance.now();
  media.start();

  const timer = window.setTimeout(() => {
    if (media.state === "recording") {
      media.stop();
      onAutoStop?.();
    }
  }, MAX_SECONDS * 1000);

  const finished = new Promise<void>((resolve) => {
    media.onstop = () => resolve();
  });

  return {
    stop: async () => {
      window.clearTimeout(timer);
      if (media.state === "recording") media.stop();
      await finished;
      stream.getTracks().forEach((t) => t.stop());
      const seconds = Math.min(MAX_SECONDS, (performance.now() - startedAt) / 1000);
      const raw = await new Blob(chunks, { type: media.mimeType }).arrayBuffer();
      return { wav: await toWav16kMono(raw), seconds };
    },
  };
}

async function toWav16kMono(encoded: ArrayBuffer): Promise<Blob> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(encoded.slice(0));
    const frames = Math.max(1, Math.ceil(decoded.duration * TARGET_RATE));
    const offline = new OfflineAudioContext(1, frames, TARGET_RATE);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    return encodeWav(rendered.getChannelData(0), TARGET_RATE);
  } finally {
    void ctx.close();
  }
}

export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, s: string) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

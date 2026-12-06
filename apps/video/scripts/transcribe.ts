import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Caption } from "@remotion/captions";
import { downloadWhisperModel, installWhisperCpp, toCaptions, transcribe } from "@remotion/install-whisper-cpp";
import type { SpokenWord } from "./script.ts";

const VIDEO_DIR = join(import.meta.dirname, "..");
const WHISPER_DIR = join(VIDEO_DIR, ".whisper");
const CACHE_DIR = join(VIDEO_DIR, ".cache");
const WHISPER_VERSION = "1.5.5";
/** English-only and ~470 MB: accurate enough to place cues in a voiceover. */
const WHISPER_MODEL = "small.en";
/** Whisper only reads 16 kHz mono WAV. */
const WHISPER_SAMPLE_RATE = "16000";

export type Transcript = { durationMs: number; words: SpokenWord[] };

/** Whisper's tokens are word pieces ("inv", "o", "ices"); a piece without a leading space continues the word before it. */
const joinWordPieces = (captions: Caption[]) => {
  const words: SpokenWord[] = [];
  for (const { text, startMs, endMs } of captions) {
    const previous = words.at(-1);
    if (previous && !text.startsWith(" ")) {
      previous.text += text;
      previous.endMs = endMs;
    } else {
      words.push({ text: text.trim(), startMs, endMs });
    }
  }
  return words;
};

/** Remotion ships ffmpeg and ffprobe, so nothing else needs installing. */
const runRemotionTool = (tool: "ffmpeg" | "ffprobe", args: string[]) =>
  execFileSync("pnpm", ["exec", "remotion", tool, ...args], { cwd: VIDEO_DIR, encoding: "utf8" });

const getDurationMs = (path: string) =>
  Math.round(Number(runRemotionTool("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path])) * 1000);

/** Installs whisper.cpp and the model on first use; later calls find them in place. */
const ensureWhisper = async () => {
  await installWhisperCpp({ to: WHISPER_DIR, version: WHISPER_VERSION });
  await downloadWhisperModel({ model: WHISPER_MODEL, folder: WHISPER_DIR });
};

export const transcribeAudio = async (id: string, audioPath: string): Promise<Transcript> => {
  await ensureWhisper();
  mkdirSync(CACHE_DIR, { recursive: true });
  const wav = join(CACHE_DIR, `${id}.16k.wav`);
  runRemotionTool("ffmpeg", ["-y", "-loglevel", "error", "-i", audioPath, "-ar", WHISPER_SAMPLE_RATE, "-ac", "1", wav]);
  const whisperCppOutput = await transcribe({
    inputPath: wav,
    whisperPath: WHISPER_DIR,
    whisperCppVersion: WHISPER_VERSION,
    model: WHISPER_MODEL,
    tokenLevelTimestamps: true,
  });
  const { captions } = toCaptions({ whisperCppOutput });
  return {
    durationMs: getDurationMs(audioPath),
    words: joinWordPieces(captions),
  };
};

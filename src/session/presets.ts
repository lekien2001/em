import type { FadeSeconds, SynthSoundId } from "../types";

export type SessionPreset = {
  readonly id: "break" | "focus" | "sleep";
  readonly name: string;
  readonly sound: SynthSoundId;
  readonly minutes: number;
  readonly fadeSeconds: FadeSeconds;
};

export const SESSION_PRESETS = [
  { id: "break", name: "Nghỉ 5 phút", sound: "rain", minutes: 5, fadeSeconds: 15 },
  { id: "focus", name: "Tập trung 25 phút", sound: "brown", minutes: 25, fadeSeconds: 15 },
  { id: "sleep", name: "Trước khi ngủ 30 phút", sound: "rain", minutes: 30, fadeSeconds: 180 },
] as const satisfies readonly SessionPreset[];

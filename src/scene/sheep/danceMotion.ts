import { clamp01 } from "./timeline";

export const DANCE_START = .54;
export const DANCE_CLIP_LENGTH = 1.84;
export const DANCE_END = DANCE_START + DANCE_CLIP_LENGTH;
export const DANCE_LENGTH = 3;
export const DANCE_BEATS = [.40, .88, 1.36].map(time => DANCE_START + time);

// Mẫu đo ở các mốc cách nhau 80 ms trong video đã duyệt, từ 0,40 đến 2,24 giây.
const TRACK = [
  [91.3, 67.1, 61.1], [91, 67, 58.7], [89, 67.5, 66.9], [77.2, 78.8, 74.8],
  [67.2, 80.4, 71.5], [60.8, 87.1, 60], [62.6, 87.3, 56.4], [62.9, 87.1, 56.6],
  [67.2, 83.2, 78.8], [71.7, 74.6, 83.7], [84.7, 67.1, 70.6], [90.8, 65.9, 63.8],
  [90.9, 67.1, 58], [90, 67.4, 63.7], [83.4, 72.6, 74.3], [69.9, 80.2, 72.7],
  [63.6, 86.2, 66.2], [61.2, 87.2, 59.1], [63.5, 87, 56.6], [64.5, 84.5, 68.3],
  [68.9, 76.5, 79], [73, 80.2, 83.7], [84.7, 67.8, 70.6], [91.8, 67.4, 61.1],
];

export function danceMotion(elapsed: number) {
  const frame = clamp01((elapsed - DANCE_START) / DANCE_CLIP_LENGTH) * (TRACK.length - 1);
  const index = Math.min(Math.floor(frame), TRACK.length - 2);
  const t = frame - index;
  const blend = t * t * (3 - 2 * t);
  const [a, b] = [TRACK[index], TRACK[index + 1]];
  return {
    hip: (a[0] + (b[0] - a[0]) * blend - 76.3) / 15.5,
    torso: (77.1 - a[1] - (b[1] - a[1]) * blend) / 11.5,
    bob: (70 - a[2] - (b[2] - a[2]) * blend) / 15,
  };
}

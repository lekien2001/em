import { clamp01, hermite, sheepAge, sheepPose } from "./timeline";
import { DANCE_BEATS, DANCE_LENGTH } from "./danceMotion";

export const REACTION_LENGTHS = {
  scratch: 2.1,
  dance: DANCE_LENGTH,
  puzzled: 1.9,
} as const;
export type SheepReactionKind = keyof typeof REACTION_LENGTHS;
export type SheepReactionPose = { kind: SheepReactionKind; progress: number; side: -1 | 1 };
export type SheepReactionFrame = {
  index: number;
  kind: SheepReactionKind;
  elapsed: number;
  phase: number;
  stationary: boolean;
  animateWhileIdle: boolean;
  pose?: SheepReactionPose;
  waiting?: { index: number; phase: number; stationary: boolean };
};

const REACTIONS = Object.keys(REACTION_LENGTHS) as SheepReactionKind[];
const MIN_SPACING = 2.6;
const RECOVERY = 2.75;
const BRAKE = 0.24;
const DANCE_RECOVERY = 4.8;
const WAIT_RELEASE = 3.85;
const WAIT_DISTANCE = 4.8;
type DanceRoute = { wait?: { index: number; brakeAt: number } };

type Reaction = {
  index: number;
  kind: SheepReactionKind;
  phase: number;
  at: number;
  playedWhileIdle: boolean;
  stop: boolean;
  side: -1 | 1;
  coolingDown?: boolean;
  danceRoute?: DanceRoute;
};

export function reactionDelay(elapsed: number, duration: number, recovery = RECOVERY) {
  if (elapsed < BRAKE) return Math.max(0, elapsed) ** 2 / (2 * BRAKE);
  if (elapsed < duration) return elapsed - BRAKE / 2;
  if (elapsed >= duration + recovery) return 0;
  return hermite(duration - BRAKE / 2, 0, 1, 0, recovery, (elapsed - duration) / recovery);
}

export function danceRoute(phase: number, index: number): DanceRoute | undefined {
  const age = sheepAge(phase, index);
  if (!((age >= 1.05 && age < 5.7) || (age >= 9.55 && age < 13.2))) return;
  const follower = (index + 1) % 3;
  const followerAge = sheepAge(phase, follower);
  const followerPose = sheepPose(phase, follower);
  if (followerPose.state === "Jump" || followerPose.state === "Land") return;
  const length = REACTION_LENGTHS.dance;
  const route: DanceRoute = {};
  const dancerPhase = (dt: number) => phase + dt - reactionDelay(dt, length, DANCE_RECOVERY);
  for (let dt = 0; dt < length + .45; dt += .05) {
    const first = sheepPose(dancerPhase(dt), index);
    const behind = sheepPose(phase + dt, follower);
    const ageBehind = sheepAge(phase + dt, follower);
    if (!behind.visible || ageBehind >= sheepAge(dancerPhase(dt), index)
      || Math.hypot(first.x - behind.x, first.z - behind.z) >= WAIT_DISTANCE) continue;
    const start = ageBehind >= 9.55 ? 9.55 : 1.10;
    const end = start > 9 ? 13.2 : 6.10;
    const sameCycle = ageBehind - (followerAge + dt);
    const minBrake = Math.max(0, start - followerAge - sameCycle);
    const brakeAt = Math.min(dt - .32, end - followerAge - sameCycle - BRAKE);
    if (brakeAt < minBrake || brakeAt + BRAKE >= WAIT_RELEASE) return;
    route.wait = { index: follower, brakeAt };
    break;
  }
  // Kiểm tra cả đoạn hãm và lấy lại nhịp trước khi cho phép cừu nhảy.
  for (let dt = 0; dt <= WAIT_RELEASE + DANCE_RECOVERY; dt += .05) {
    const first = sheepPose(dancerPhase(dt), index);
    const wait = route.wait;
    const delayed = wait ? reactionDelay(dt - wait.brakeAt, WAIT_RELEASE - wait.brakeAt, DANCE_RECOVERY) : 0;
    const phases = [0, 1, 2].map(i => i === index ? dancerPhase(dt) : phase + dt - (i === wait?.index ? delayed : 0));
    for (let i = 0; i < 3; i++) {
      if (i === index) continue;
      const other = sheepPose(phases[i], i);
      if (first.visible && other.visible && Math.hypot(first.x - other.x, first.z - other.z) < MIN_SPACING + .25) return;
      if (i === wait?.index) {
        const third = 3 - index - i;
        const next = sheepPose(phases[third], third);
        if (other.visible && next.visible && Math.hypot(other.x - next.x, other.z - next.z) < MIN_SPACING) return;
      }
    }
  }
  return route;
}

export function canStopSheep(phase: number, index: number, duration: number) {
  const age = sheepAge(phase, index);
  const end = age + duration + RECOVERY;
  // Đồng bộ lại nhịp tuyến trước đoạn nhảy rào hoặc tới cửa chuồng.
  if (!(age >= 1.05 && end <= 6.15) && !(age >= 9.55 && end <= 15.6)) return false;
  for (let dt = 0; dt <= duration + RECOVERY; dt += .1) {
    const time = phase + dt;
    const current = sheepPose(time - reactionDelay(dt, duration), index);
    for (let other = 0; other < 3; other++) {
      if (other === index) continue;
      const neighbor = sheepPose(time, other);
      if (neighbor.visible && Math.hypot(current.x - neighbor.x, current.z - neighbor.z) < MIN_SPACING) return false;
    }
  }
  return true;
}

export class SheepReactions {
  private active?: Reaction;
  private previous?: SheepReactionKind;
  private readonly nextAt = [0, 0, 0];

  reset() {
    this.active = undefined;
    this.previous = undefined;
    this.nextAt.fill(0);
  }

  eligible(phase: number, index: number, playing: boolean) {
    const age = sheepAge(phase, index);
    if (!((age >= 1.05 && age < 6.15) || (age >= 9.55 && age < 15.6))) return [];
    if (!playing) return REACTIONS;
    return REACTIONS.filter(kind => kind === "puzzled" || (kind === "dance"
      ? !!danceRoute(phase, index)
      : canStopSheep(phase, index, REACTION_LENGTHS[kind])));
  }

  start(phase: number, index: number, now: number, playing: boolean, side: -1 | 1) {
    if (this.active || now < this.nextAt[index]) return false;
    const allowed = this.eligible(phase, index, playing);
    const choices = allowed.length > 1 ? allowed.filter(kind => kind !== this.previous) : allowed;
    if (!choices.length) return false;
    const kind = choices[Math.floor(Math.random() * choices.length)];
    this.active = {
      index, kind, phase, at: now, side, playedWhileIdle: !playing,
      stop: playing && (kind === "dance" || canStopSheep(phase, index, REACTION_LENGTHS[kind])),
      danceRoute: playing && kind === "dance" ? danceRoute(phase, index) : undefined,
    };
    this.previous = kind;
    return true;
  }

  danceOffsets(phase: number, speed: number) {
    const active = this.active;
    if (active?.kind !== "dance" || active.playedWhileIdle) return [];
    const elapsed = phase - active.phase;
    return DANCE_BEATS.filter(beat => beat > elapsed).map(beat => (beat - elapsed) / speed);
  }

  step(phase: number, now: number, playing: boolean, ended = false): SheepReactionFrame | undefined {
    const active = this.active;
    if (!active) return;
    const length = REACTION_LENGTHS[active.kind];
    if (active.playedWhileIdle && playing) {
      this.active = undefined;
      this.nextAt[active.index] = now + 4000;
      return;
    }
    const elapsed = Math.max(0, active.playedWhileIdle ? (now - active.at) / 1000 : phase - active.phase);
    if (elapsed >= length && !active.coolingDown) {
      active.coolingDown = true;
      this.nextAt[active.index] = now + 4000;
    }
    const recovery = active.danceRoute ? DANCE_RECOVERY : RECOVERY;
    const wait = active.danceRoute?.wait;
    const end = active.stop ? (wait ? WAIT_RELEASE : length) + recovery : length;
    if (elapsed >= end) {
      this.active = undefined;
      return;
    }
    const delay = active.stop ? reactionDelay(elapsed, length, recovery) : 0;
    const mutedPose = ended && active.kind === "dance" && !active.playedWhileIdle;
    return {
      index: active.index,
      kind: active.kind,
      elapsed,
      phase: phase - delay,
      stationary: active.stop && elapsed >= BRAKE && elapsed < length,
      animateWhileIdle: active.playedWhileIdle && !mutedPose,
      waiting: wait ? {
        index: wait.index,
        phase: phase - reactionDelay(elapsed - wait.brakeAt, WAIT_RELEASE - wait.brakeAt, recovery),
        stationary: elapsed >= wait.brakeAt + BRAKE && elapsed < WAIT_RELEASE,
      } : undefined,
      pose: elapsed < length && !mutedPose
        ? { kind: active.kind, progress: clamp01(elapsed / length), side: active.side }
        : undefined,
    };
  }
}

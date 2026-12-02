import { formatRemaining } from "../session/config";
import type { RelaxationSession } from "../session/useRelaxationSession";
import { Check } from "./icons";
import { FlipClock } from "./FlipClock";
export function TimerControls({
  session,
  showPresetCheck = true,
}: {
  session: RelaxationSession;
  showPresetCheck?: boolean;
}) {
  return <div className="timer-controls">
    <div className="timer-remaining"><span>Còn lại</span><strong><FlipClock value={formatRemaining(session.remaining)} playing={session.playing} /></strong></div>
    <div className="compact-timers">{([15, 30, 60] as const).map(minutes => <button key={minutes} aria-pressed={session.duration === minutes} onClick={() => session.changeDuration(minutes)}><span>{minutes} phút</span>{showPresetCheck && session.duration === minutes && <Check size={16} />}</button>)}</div>
    <fieldset className="fade-options"><legend>Kết thúc êm dần</legend><div className="choice-segments">{([15, 60, 180] as const).map(seconds => <button type="button" key={seconds} aria-pressed={session.fadeSeconds === seconds} onClick={() => session.changeFade(seconds)}>{seconds < 60 ? "15 giây" : `${seconds / 60} phút`}</button>)}</div></fieldset>
    <p className="popover-note">{session.effectiveFadeMs < session.fadeSeconds * 1000 ? `Phiên ngắn: âm thanh và cảnh giảm dần trong toàn bộ ${session.duration} phút.` : "Âm thanh nhỏ dần và cảnh tối dần cùng lúc. Điều khiển vẫn rõ."}</p>
  </div>;
}

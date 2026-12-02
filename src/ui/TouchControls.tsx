import * as React from "react";
import { FlipClock } from "./FlipClock";
import {
  ChevronDown,
  CloseIcon,
  Message,
  Move,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  Timer,
  Volume,
  VolumeOff,
} from "../ui/icons";
import type { ControlsProps } from "./types";
export function TouchControls({
  count,
  currentSound,
  immersiveProps,
  openQuickFeedback,
  sceneReady,
  session,
  setPanel,
  setReset,
  showCount,
  timerLabel,
  toggleSession,
}: Pick<
  ControlsProps,
  | "count"
  | "currentSound"
  | "immersiveProps"
  | "sceneReady"
  | "session"
  | "setPanel"
  | "setReset"
  | "showCount"
  | "timerLabel"
  | "toggleSession"
> & { openQuickFeedback(): void }) {
  const timerValueId = React.useId();
  return (
    <>
      <header {...immersiveProps} className={"header sleep-hide"}>
        <a
          className={"logo"}
          href={"#"}
          aria-label={"Êm — về góc ban đầu"}
          onClick={(x) => {
            x.preventDefault();
            setReset((L) => L + 1);
          }}
        >
          {"êm"}
          <span>{"☾"}</span>
        </a>
        <div className="touch-header-actions">
          <button type="button" className="touch-feedback" aria-label="Góp ý nhanh" aria-haspopup="dialog" onClick={openQuickFeedback}>
            <Message size={16} aria-hidden="true" /><span>Góp ý nhanh</span>
          </button>
          <button className="night-button touch-options" aria-label="Tùy chọn" aria-haspopup="dialog" onClick={() => setPanel("options")}>
            <MoreHorizontal size={23} />
          </button>
        </div>
      </header>
      <section
        {...immersiveProps}
        className={"intro sleep-hide"}
        aria-label={"Chào mừng"}
      >
        <h1>{"Đếm cừu cùng trăng"}</h1>
        <p>{"Thả lỏng một chút, để ngày dài khép lại."}</p>
      </section>
      {showCount && (
        <div
          {...immersiveProps}
          className={"sheep-count sleep-hide"}
          aria-label={`${count} chú cừu đã qua hàng rào`}
        >
          <span>{count.toString().padStart(2, "0")}</span>
          <small>{"chú cừu qua hàng rào"}</small>
        </div>
      )}
      <div {...immersiveProps} className={"bottom-ui"}>
        <section className={"player"} aria-label={"Trình phát thư giãn"}>
          <button
            className={"now-playing sleep-hide"}
            onClick={() => setPanel("library")}
            aria-label={`Chọn âm thanh. Đang chọn: ${session.soundLabel}`}
          >
            <span className={`sound-art ${currentSound.art}`}>
              <span className={"art-play"}>
                <Music size={16} />
              </span>
            </span>
            <span className={"track-text"}>
              <span className={"track-title"}>{session.activeSounds.length > 1 ? "Bản phối" : currentSound.name}</span>
              <span className={"track-subtitle"}>
                <span
                  className={`status-dot ${session.playing ? "live" : ""}`}
                />
                {session.playing
                  ? "Đang thả lỏng cùng bạn"
                  : session.ended
                    ? "Chúc bạn một giấc ngủ êm"
                    : "Âm thanh cho một đêm yên"}
              </span>
            </span>
            <ChevronDown className={"track-chevron"} size={16} />
          </button>
          <div className={"play-section"}>
            <button
              data-pause={true}
              className={"play-button"}
              onClick={toggleSession}
              aria-label={
                session.starting ? "Hủy mở âm thanh" : session.playing
                  ? "Tạm dừng phiên thư giãn"
                  : "Phát phiên thư giãn"
              }
            >
              {session.starting ? <CloseIcon size={23} /> : session.playing ? (
                <Pause size={23} fill={"currentColor"} />
              ) : (
                <Play size={23} fill={"currentColor"} />
              )}
            </button>
          </div>
          <div className={"volume-control sleep-hide"}>
            <button
              className={"icon-button"}
              aria-label={session.volume ? "Tắt tiếng" : "Bật tiếng"}
              onClick={session.toggleMute}
            >
              {session.volume ? <Volume size={20} /> : <VolumeOff size={20} />}
            </button>
            <input
              aria-label={"Âm lượng"}
              type={"range"}
              min={"0"}
              max={"1"}
              step={"0.01"}
              value={session.volume}
              onChange={(x) => session.setVolume(Number(x.target.value))}
              style={
                {
                  "--volume": `${session.volume * 100}%`,
                } as React.CSSProperties
              }
            />
          </div>
          <button
            className={"timer-control sleep-hide"}
            onClick={() => setPanel("timer")}
            aria-label={`Hẹn giờ: ${session.duration ? session.duration + " phút" : "không giới hạn"}`}
            aria-describedby={session.started && session.remaining !== null ? timerValueId : undefined}
          >
            <Timer size={20} />
            <span>
              <span className={"timer-name"}>{"HẸN GIỜ NGHỈ"}</span>
              <span className={"timer-value"}>
                {session.started
                  ? <FlipClock value={timerLabel} playing={session.playing} id={timerValueId} />
                  : session.duration
                    ? `${session.duration} phút`
                    : "Không giới hạn"}
              </span>
            </span>
            <ChevronDown size={14} />
          </button>
        </section>
        <footer className={"footer sleep-hide"}>
          <span>
            <Move size={13} />
            {sceneReady
              ? "Kéo để ngắm nhìn · Cuộn để gần hơn"
              : "Một khoảng lặng, theo cách của bạn"}
          </span>
        </footer>
      </div>
    </>
  );
}

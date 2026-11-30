import { useEffect, useRef, type ReactNode } from "react";
import { SoundPicker } from "./SoundPicker";
import { TimerControls } from "./TimerControls";
import { Dialog } from "../ui/Dialog";
import {
  Leaf,
} from "../ui/icons";
import type { ControlsProps } from "./types";
function TouchFeedbackDialog({ close, children }: { close(): void; children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const backdrop = dialog.current?.parentElement;
    const viewport = window.visualViewport;
    if (!backdrop || !viewport) return;
    const resize = () => {
      backdrop.style.setProperty("--feedback-viewport-height", `${viewport.height}px`);
      backdrop.style.setProperty("--feedback-viewport-top", `${viewport.offsetTop}px`);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, []);
  return <Dialog title="Góp ý" className="feedback-dialog" backdropClassName="feedback-backdrop" close={close} compact dialogRef={dialog}>{children}</Dialog>;
}
/** Touch dialogs. Desktop uses nonmodal panels beside the playbar. */
export function SessionPanels({
  closePanel,
  panel,
  session,
  settings,
  presets,
  favorites,
  feedback,
}: Pick<
  ControlsProps,
  | "closePanel"
  | "immersion"
  | "panel"
  | "session"
  | "toggleSession"
> & { settings: ReactNode; presets: ReactNode; favorites: ReactNode; feedback: ReactNode }) {
  return (
    <>
      {panel === "library" && <Dialog title="Âm thanh" close={closePanel} className="touch-scroll-dialog"><SoundPicker session={session} close={closePanel} /></Dialog>}
      {panel === "options" && <Dialog title="Tùy chọn" close={closePanel} className="touch-scroll-dialog touch-settings">{settings}</Dialog>}
      {panel === "timer" && <Dialog title="Hẹn giờ" close={closePanel} className="touch-scroll-dialog touch-timer-dialog"><TimerControls session={session} /></Dialog>}
      {panel === "presets" && <Dialog title="Phiên thư giãn" close={closePanel} compact className="presets-dialog" backdropClassName="presets-backdrop">{presets}</Dialog>}
      {panel === "favorites" && <Dialog title="Phiên yêu thích" close={closePanel} className="touch-scroll-dialog touch-favorites-dialog">{favorites}</Dialog>}
      {panel === "feedback" && <TouchFeedbackDialog close={closePanel}>{feedback}</TouchFeedbackDialog>}
      {panel === "about" && (
        <Dialog
          title={"Một góc nhỏ để trở về."}
          close={closePanel}
          className="touch-scroll-dialog"
        >
          <div className="about-body">
            <p className={"about-copy"}>
              {
                "Êm là một khoảng lặng cuối ngày. Không mục tiêu, không cần đếm đủ bao nhiêu chú cừu. Chỉ có bạn, một cánh đồng và những âm thanh dịu nhẹ."
              }
            </p>
            <p className={"about-copy"}>
              {
                "Lựa chọn âm thanh và âm lượng được lưu trên thiết bị của bạn. Khi bạn bấm Gửi góp ý, Êm lưu chủ đề, nội dung và email nếu bạn cung cấp."
              }
            </p>
            <p className={"modal-note"}>
              {"Nghe khi khóa màn hình phụ thuộc trình duyệt và thiết bị."}
            </p>
            <button className={"modal-primary"} onClick={closePanel}>
              {"Trở về cánh đồng"}
              <Leaf size={17} />
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

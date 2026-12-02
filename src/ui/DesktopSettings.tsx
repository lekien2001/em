import type { Dispatch, SetStateAction } from "react";
import { ChevronDown } from "./icons";
function SettingSwitch({
  label,
  checked,
  change
}: {
  label: string;
  checked: boolean;
  change(): void;
}) {
  return <button className="setting-row setting-toggle" role="switch" aria-label={label} aria-checked={checked} onClick={change}>
    <span>{label}</span><span className="setting-slot" aria-hidden="true"><span className="setting-switch"><span /></span></span>
  </button>;
}
export function DesktopSettings({
  showCount,
  setShowCount,
  rainy,
  toggleRainyNight,
  openAbout,
  dimScene,
  toggleDimScene,
  openFace,
  faceApplied,
  openFavorites,
  openFeedback,
}: {
  showCount: boolean;
  setShowCount: Dispatch<SetStateAction<boolean>>;
  rainy: boolean;
  toggleRainyNight(): void;
  openAbout?(): void;
  dimScene: boolean;
  toggleDimScene(): void;
  openFace(): void;
  faceApplied: boolean;
  openFavorites(): void;
  openFeedback(): void;
}) {
  return <div className="desktop-settings">
    <section aria-label="Cảnh"><h3>Cảnh</h3>
      <SettingSwitch label="Đêm mưa" checked={rainy} change={toggleRainyNight} />
      <SettingSwitch label="Hiện số đếm" checked={showCount} change={() => setShowCount(x => !x)} />
      <SettingSwitch label="Làm tối cảnh" checked={dimScene} change={toggleDimScene} />
    </section>
    <section aria-label="Cá nhân hóa"><h3>Cá nhân hóa</h3>
      <button className="setting-row setting-action" onClick={openFavorites}><span>Phiên yêu thích</span><span className="setting-slot" aria-hidden="true"><ChevronDown className="setting-chevron" size={18} /></span></button>
      <button className="setting-row setting-face" aria-label="Mặt cừu của bạn" onClick={openFace}>
        <span><span>Mặt cừu của bạn</span><small>{faceApplied ? "Đã thêm ảnh" : "Chưa chọn ảnh"}</small></span><span className="setting-slot" aria-hidden="true"><ChevronDown className="setting-chevron" size={18} /></span>
      </button>
    </section>
    <section aria-label="Phản hồi">
      {openAbout && <button className="setting-row setting-action" onClick={openAbout}>Về Êm</button>}
      <button className="setting-row setting-action" onClick={openFeedback}><span>Góp ý</span><span className="setting-slot" aria-hidden="true"><ChevronDown className="setting-chevron" size={18} /></span></button>
    </section>
  </div>;
}

import { sounds } from "../audio/catalog";
import { SESSION_PRESETS, type SessionPreset } from "../session/presets";
import { ChevronDown } from "./icons";

export function SessionPresetsPanel({ apply, back }: {
  apply(preset: SessionPreset): void;
  back?(): void;
}) {
  return <div className="session-presets">
    {back && <button type="button" className="panel-back" aria-label="Quay lại Tùy chọn" onClick={back}>
      <ChevronDown size={16} className="back-chevron" /><span>Tùy chọn</span>
    </button>}
    <p className="popover-note">Chọn mẫu sẽ đặt lại hẹn giờ và tạm dừng. Bấm Bắt đầu để nghe phiên mới.</p>
    <div className="session-preset-list">
      {SESSION_PRESETS.map(preset => (
        <button type="button" key={preset.id} className="session-preset" aria-labelledby={`preset-name-${preset.id}`} aria-describedby={`preset-info-${preset.id}`} onClick={() => apply(preset)}>
          <span>
            <strong id={`preset-name-${preset.id}`}>{preset.name}</strong>
            <small id={`preset-info-${preset.id}`}>{sounds.find(sound => sound.id === preset.sound)?.label} · Tắt dần {preset.fadeSeconds === 180 ? "3 phút" : "15 giây"}</small>
          </span>
          <ChevronDown size={16} className="setting-chevron" aria-hidden="true" />
        </button>
      ))}
    </div>
    <p className="popover-note">Không đổi âm lượng hay phiên yêu thích.</p>
  </div>;
}

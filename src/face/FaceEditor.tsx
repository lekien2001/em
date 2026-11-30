import { useEffect, useRef, useState } from "react";
import { Dialog } from "../ui/Dialog";
import { CropCanvas } from "./CropCanvas";
import { FacePreview } from "./FacePreview";
import { exportFace, fitCrop, freeCanvas, initialCrop, readPhoto, type Crop } from "./image";
import type { usePersonalFace } from "./usePersonalFace";
import { activateTouchButtons } from "./activateTouchButtons";
export function FaceEditor({
  face,
  close,
  sceneReady
}: {
  face: ReturnType<typeof usePersonalFace>;
  close(): void;
  sceneReady: boolean;
}) {
  const [source, setSource] = useState<HTMLCanvasElement | null>(face.photo?.source ?? null),
    [crop, setCrop] = useState<Crop>(face.photo?.crop ?? initialCrop());
  const [loading, setLoading] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null),
    chooseButton = useRef<HTMLButtonElement>(null),
    cropHeading = useRef<HTMLHeadingElement>(null),
    focusAfterChange = useRef(false),
    owned = useRef<HTMLCanvasElement | null>(null),
    serial = useRef(0),
    mounted = useRef(false);
  useEffect(() => {
    if (dialog.current) return activateTouchButtons(dialog.current);
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      serial.current++;
      freeCanvas(owned.current);
      owned.current = null;
    };
  }, []);
  useEffect(() => {
    if (!focusAfterChange.current) return;
    focusAfterChange.current = false;
    if (body.current) body.current.scrollTop = 0;
    (source ? cropHeading.current : chooseButton.current)?.focus({ preventScroll: true });
  }, [source]);
  async function choose(file?: File) {
    if (!file) return;
    const request = ++serial.current;
    setLoading(true);
    setError("");
    try {
      const next = await readPhoto(file);
      if (!mounted.current || request !== serial.current) {
        freeCanvas(next);
        return;
      }
      freeCanvas(owned.current);
      owned.current = next;
      focusAfterChange.current = true;
      setSource(next);
      setCrop(initialCrop());
    } catch (error) {
      if (mounted.current && request === serial.current) setError(error instanceof Error ? error.message : "Không đọc được ảnh.");
    } finally {
      if (mounted.current && request === serial.current) setLoading(false);
    }
  }
  function change(next: Crop) {
    if (source) setCrop(fitCrop(source, next).crop);
  }
  function apply() {
    if (!source || loading || !ready || !sceneReady) return;
    try {
      const start = performance.now();
      const output = exportFace(source, crop);
      if (new URLSearchParams(location.search).get("qa") === "1") {
        performance.measure("em:face-apply-crop", { start });
      }
      face.apply(source, crop, output);
      owned.current = null;
      close();
    } catch {
      setError("Không thể tạo ảnh mặt. Hãy thử lại.");
    }
  }
  function restore() {
    serial.current++;
    setLoading(false);
    face.restore();
    freeCanvas(owned.current);
    owned.current = null;
    focusAfterChange.current = true;
    setSource(null);
    setCrop(initialCrop());
    setError("");
  }
  return <Dialog title="Mặt cừu của bạn" close={close} compact className="face-dialog" backdropClassName="face-editor-backdrop" dialogRef={dialog}>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Chọn ảnh khuôn mặt" hidden onChange={event => {
      void choose(event.target.files?.[0]);
      event.target.value = "";
    }} />
    <div className="face-editor-body" ref={body}>
      <div className="face-editor-grid">
        <div className="face-edit-column">
          {source ? <>
            <h3 className="face-photo-heading" ref={cropHeading} tabIndex={-1}>Căn mặt</h3>
            <p className="face-hint face-crop-hint">Kéo ảnh để đưa khuôn mặt vào khung bầu dục. <span className="face-touch-hint">Chụm hai ngón hoặc dùng thanh Phóng to để chỉnh kích thước.</span></p>
            <div className="face-crop-stage"><CropCanvas source={source} crop={crop} change={change} /></div>
            <div className="face-adjustments">
              <label className="face-range">Phóng to <input type="range" aria-label="Phóng to ảnh" min="1" max="8" step="0.01" value={crop.zoom} onChange={e => change({
                ...crop,
                zoom: +e.target.value
              })} /><output>{Math.round(crop.zoom * 100)}%</output></label>
              <label className="face-range"><span>Xoay<span className="face-rotation-label"> ảnh</span></span> <input type="range" aria-label="Xoay ảnh" min="-180" max="180" step="1" value={crop.rotation} onChange={e => change({
                ...crop,
                rotation: +e.target.value
              })} /><output>{Math.round(crop.rotation)}°</output></label>
            </div>
            <div className="face-edit-actions">
              <button disabled={loading} onClick={() => input.current?.click()}>Chọn ảnh khác</button>
              <button disabled={loading} onClick={() => setCrop(initialCrop())}>Đặt lại căn chỉnh</button>
            </div>
          </> : <div className="face-upload">
            <h3 className="face-photo-heading">Chọn ảnh khuôn mặt</h3>
            <div className="face-empty">
              <p className="face-hint">Dùng ảnh rõ mặt, nhìn thẳng. Chọn JPEG, PNG hoặc WebP, tối đa 20 MB.</p>
              <button ref={chooseButton} className="face-choose" disabled={loading} onClick={() => input.current?.click()}>Chọn ảnh</button>
            </div>
          </div>}
          {(loading || error) && <div className="face-editor-status">
            {loading && <p role="status" className="face-hint">Đang đọc ảnh…</p>}
            {error && <p role="alert" className="face-error">{error}</p>}
          </div>}
        </div>
        <div className="face-preview-column">
          <h3 className="face-preview-heading">Xem trước trên cừu</h3>
          <FacePreview source={source} crop={crop} onReady={setReady} />
        </div>
      </div>
      <p className="face-description">Ảnh chỉ được xử lý trên thiết bị và sẽ mất khi tải lại trang.</p>
    </div>
    <div className="face-actions">
      {source && <p className={sceneReady ? "face-hint" : "face-error"} role={sceneReady ? undefined : "status"}>
        {sceneReady ? "Ảnh sẽ hiện trên cả ba chú cừu." : "Cảnh 3D chưa sẵn sàng để áp dụng ảnh."}
      </p>}
      <div className="face-action-buttons">
        {source && <button onClick={restore}>Khôi phục</button>}
        <button className="face-apply" disabled={!source || loading || !ready || !sceneReady} onClick={apply}>Áp dụng</button>
      </div>
    </div>
  </Dialog>;
}

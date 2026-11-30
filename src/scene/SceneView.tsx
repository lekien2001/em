import { useEffect, useRef, useState } from "react";
import { sourceAssets } from "../assets/catalog";
import type { SceneProps } from "../types";
import { createSceneRenderer, type SceneHandle } from "./SceneRenderer";
/** React owns the host and renderer lifetime; the renderer reads current props. */
export function SceneView(props: SceneProps) {
  const host = useRef<HTMLDivElement>(null),
    current = useRef(props),
    renderer = useRef<SceneHandle | undefined>(undefined);
  current.current = props;
  const [fallback, setFallback] = useState(false),
    [ready, setReady] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    // Give the poster and playback controls a paint before initializing WebGL.
    let startFrame = 0;
    const firstPaint = requestAnimationFrame(() => {
      startFrame = requestAnimationFrame(() => {
        if (!host.current) return;
        renderer.current = createSceneRenderer(
          host.current, () => current.current, setFallback, setReady,
        );
      });
    });
    return () => {
      cancelAnimationFrame(firstPaint);
      cancelAnimationFrame(startFrame);
      renderer.current?.dispose();
      renderer.current = undefined;
    };
  }, []);
  useEffect(
    () => renderer.current?.sync(),
    [props.playing, props.reduced, props.speed, props.editorOpen, props.light, props.rainy],
  );
  useEffect(() => renderer.current?.home(), [props.reset]);
  useEffect(() => renderer.current?.setFace(props.face ?? null), [props.face]);
  useEffect(() => {
    if (props.sessionId) renderer.current?.reset();
  }, [props.sessionId]);
  return (
    <div
      className={`world ${fallback ? "world-fallback" : ""} ${ready ? "world-ready" : ""}`}
      data-scene-kind="rigged-asset-3d"
    >
      <img
        className="scene-poster"
        src={sourceAssets.landscape.url}
        alt=""
        aria-hidden="true"
      />
      <div ref={host} className="canvas-host" />
      {(!ready || fallback) && (
        <p className="scene-status" role="status">
          {fallback
            ? "Đang hiển thị cảnh tĩnh. Bạn vẫn có thể nghe âm thanh thư giãn."
            : "Một khoảng bình yên đang đến…"}
        </p>
      )}
    </div>
  );
}

import * as React from "react";
import { sourceAssets } from "../assets/catalog";
import { isRecording, sounds } from "../audio/catalog";
import { SceneView as DL } from "../scene/SceneView";
import { useRelaxationSession } from "../session/useRelaxationSession";
import type { SceneMode, SheepSpeed } from "../types";
import { readPreference, writePreference } from "../session/preferences";
import { SessionPanels } from "../ui/SessionPanels";
import { Toolbar } from "../ui/Toolbar";
import { TouchControls } from "../ui/TouchControls";
import { Panel } from "../ui/types";
import { useImmersiveControls } from "../ui/useImmersiveControls";
import { FaceEditor } from "../face/FaceEditor";
import { usePersonalFace } from "../face/usePersonalFace";
import { DesktopPanels } from "../ui/DesktopPanels";
import { useFavorites } from "../session/useFavorites";
import { formatRemaining, singleMix, type FavoriteConfig } from "../session/config";
import type { Favorite } from "../session/favorites";
import type { SessionPreset } from "../session/presets";
import { SessionPresetsPanel } from "../ui/SessionPresetsPanel";
import { FavoritesPanel } from "../ui/FavoritesPanel";
import { DesktopSettings } from "../ui/DesktopSettings";
import { useFeedback } from "../feedback/useFeedback";
import { FeedbackPanel } from "../ui/FeedbackPanel";
export function App() {
  const [rainy, setRainy] = React.useState(() => readPreference("rainy-night", "false") === "true");
  const [sceneMode, updateSceneMode] = React.useState<SceneMode>(() => {
    const saved = readPreference("scene-mode", "auto");
    return saved === "light" || saved === "audio" ? saved : "auto";
  });
  const [dimScene, setDimScene] = React.useState(() => readPreference("dim-scene", "false") === "true");
  const [sceneReady, setSceneReady] = React.useState(false);
  const [scenePending, setScenePending] = React.useState(sceneMode !== "audio");
  function reportSceneReady(ready: boolean) {
    setSceneReady(ready);
    setScenePending(false);
  }
  function setSceneMode(mode: SceneMode) {
    if (mode === sceneMode) return;
    if (mode === "audio") reportSceneReady(false);
    else if (sceneMode === "audio") setScenePending(true);
    updateSceneMode(mode);
    writePreference("scene-mode", mode);
  }
  const favorites = useFavorites();
  const feedback = useFeedback();
  const feedbackTrigger = React.useRef<"options" | "quick">("options");
  const [endDimDismissed, setEndDimDismissed] = React.useState(false);
  const personalFace = usePersonalFace();
  const barRef = React.useRef<HTMLDivElement>(null);
  const session = useRelaxationSession();
  const loadingRecording = session.activeSounds.some(sound =>
    isRecording(sound) && session.playback.channels[sound] === "loading");
  const unavailableRecording = session.activeSounds.some(sound =>
    isRecording(sound) && session.playback.channels[sound] === "unavailable");
  let [count, setCount] = React.useState(0),
    [showCount, setShowCount] = React.useState(
      () => !matchMedia("(hover: hover) and (pointer: fine)").matches,
    ),
    [hasStarted, setHasStarted] = React.useState(false),
    [speed, setSpeed] = React.useState<SheepSpeed>("slow"),
    [reset, setReset] = React.useState(0),
    [sessionId, setSessionId] = React.useState(0),
    [reduced, setReduced] = React.useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [sleep, setSleep] = React.useState(false),
    [panel, setPanel] = React.useState<Panel>(null),
    immersion = useImmersiveControls({
      playing: session.playing,
      sleep: sleep,
      blocked: !!panel || !!session.error || !!session.mixError || session.starting || session.ended || scenePending || loadingRecording,
      wake: () => {
        setSleep(false);
        if (session.ended) setEndDimDismissed(true);
      },
    }),
    immersiveProps = {
      "data-immersive-ui": true,
      inert: immersion.hidden,
    };
  React.useEffect(() => {
    session.playing && setHasStarted(true);
  }, [session.playing]);
  let currentSound = sounds.find((x) => x.id === session.sound) ?? sounds[0],
    closePanel = () => {
      if (!immersion.desktop && (panel === "face" || panel === "presets" || panel === "favorites" || panel === "feedback" || panel === "about")) {
        const trigger = panel === "feedback" && feedbackTrigger.current === "quick" ? ".touch-feedback" : ".touch-options";
        requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(trigger)?.focus({ preventScroll: true }));
      }
      setPanel(null);
    };
  React.useEffect(() => {
    let x = matchMedia("(prefers-reduced-motion: reduce)"),
      L = () => setReduced(x.matches);
    x.addEventListener("change", L);
    return () => x.removeEventListener("change", L);
  }, []);
  React.useEffect(() => {
    if (session.ended) { setSleep(true); setEndDimDismissed(false); }
  }, [session.ended]);
  React.useEffect(() => {
    if (!sleep || immersion.desktop) return;
    let x = (L: KeyboardEvent) => {
      setSleep(false);
      setEndDimDismissed(true);
      L.key !== "Tab" && (L.preventDefault(), L.stopPropagation());
    };
    document.addEventListener("keydown", x, true);
    return () => document.removeEventListener("keydown", x, true);
  }, [sleep, immersion.desktop]);
  const timerLabel = formatRemaining(session.remaining);
  function openFeedback(trigger: "options" | "quick") {
    feedbackTrigger.current = trigger;
    setPanel("feedback");
  }
  function toggleRainyNight() {
    const enabled = !rainy;
    if (enabled) session.setSound("rain");
    setRainy(enabled);
    writePreference("rainy-night", String(enabled));
  }
  function toggleDimScene() {
    const enabled = !dimScene;
    setDimScene(enabled);
    writePreference("dim-scene", String(enabled));
  }
  function toggleSession() {
    if (session.ended && !session.starting) { setCount(0); setSessionId(x => x + 1); }
    setEndDimDismissed(false);
    session.toggle();
  }
  const settings = (
    <DesktopSettings
      speed={speed}
      setSpeed={setSpeed}
      reduced={reduced}
      setReduced={setReduced}
      showCount={showCount}
      setShowCount={setShowCount}
      sceneReady={sceneReady}
      sceneMode={sceneMode}
      setSceneMode={setSceneMode}
      rainy={rainy}
      toggleRainyNight={toggleRainyNight}
      openAbout={!immersion.desktop ? () => setPanel("about") : undefined}
      faceApplied={!!personalFace.photo}
      openPresets={() => setPanel("presets")}
      openFavorites={() => setPanel("favorites")}
      openFeedback={() => openFeedback("options")}
      reset={() => { closePanel(); setReset(x => x + 1); }}
      dimScene={dimScene}
      toggleDimScene={toggleDimScene}
      openFace={() => {
        barRef.current?.querySelector<HTMLElement>('[data-panel-trigger="options"]')?.focus();
        setPanel("face");
      }}
    />
  );
  function configuration(): FavoriteConfig {
    return { ...session.getConfiguration(), speed, reduced, showCount };
  }
  function applyFavorite(favorite: Favorite) {
    session.applyConfiguration(favorite.config);
    setSpeed(favorite.config.speed);
    setReduced(favorite.config.reduced);
    setShowCount(favorite.config.showCount);
    setCount(0);
    setSessionId(x => x + 1);
    setSleep(false);
    setEndDimDismissed(false);
    closePanel();
  }
  function applyPreset(preset: SessionPreset) {
    const current = session.getConfiguration();
    session.applyConfiguration({
      ...current,
      mix: singleMix(preset.sound, current.mix),
      duration: preset.minutes,
      fadeSeconds: preset.fadeSeconds,
    });
    setHasStarted(false);
    setSleep(false);
    setEndDimDismissed(false);
    setPanel(null);
    // The preset panel closes on touch as well; return focus to the next action.
    requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>(".minimal-play, .play-button")?.focus({ preventScroll: true });
    });
  }
  const presetsContent = <SessionPresetsPanel apply={applyPreset}
    back={immersion.desktop ? undefined : () => setPanel("options")} />;
  const favoritesContent = (
    <FavoritesPanel favorites={favorites} current={configuration} apply={applyFavorite}
      back={immersion.desktop ? undefined : closePanel} />
  );
  const feedbackContent = <FeedbackPanel feedback={feedback} mobile={!immersion.desktop} />;
  const automaticDim = session.ended && endDimDismissed ? 0 : .7 * (1 - session.fade);
  return (
    <main
      className={`app ${sleep ? "is-sleeping" : ""} ${session.ended ? "has-ended" : ""} ${immersion.desktop ? "desktop-immersion" : ""} ${immersion.hidden ? "is-immersed" : ""} ${immersion.concealed ? "ui-concealed" : ""} ${reduced ? "reduce-motion" : ""}`}
      data-controls-hidden={immersion.hidden}
      data-scene-mode={sceneMode}
      data-rainy={rainy}
      data-playing={session.playing}
      data-remaining={session.remaining ?? "unlimited"}
      data-fade={session.fade.toFixed(3)}
      onPointerDownCapture={(x) => {
        sleep &&
          !immersion.desktop &&
          (setSleep(false), setEndDimDismissed(true),
          (x.target as Element).closest("[data-pause]") ||
            (x.preventDefault(), x.stopPropagation()));
      }}
      onKeyDownCapture={(x) => {
        sleep &&
          !immersion.desktop &&
          (setSleep(false), setEndDimDismissed(true),
          x.key !== "Tab" && (x.preventDefault(), x.stopPropagation()));
      }}
    >
      {sceneMode === "audio" ? (
        <div className="world world-fallback" data-scene-kind="audio-only">
          <img className="scene-poster" src={sourceAssets.landscape.url} alt="" aria-hidden="true" />
        </div>
      ) : (
        <DL
          light={sceneMode === "light"}
          rainy={rainy}
          playing={session.playing}
          editorOpen={panel === "face"}
          reduced={reduced}
          speed={speed}
          reset={reset}
          sessionId={sessionId}
          onCount={() => setCount((x) => x + 1)}
          onReady={reportSceneReady}
          face={personalFace.photo?.face ?? null}
          onFaceError={personalFace.setError}
        />
      )}
      <div className={"scene-shade"} aria-hidden={"true"} />
      <div className={"sleep-shade"} aria-hidden={"true"}
        style={{ opacity: Math.max(sleep || dimScene ? .7 : 0, automaticDim) }} />
      {immersion.desktop ? (
        <>
          {!hasStarted && (
            <div
              {...immersiveProps}
              className={"minimal-brand"}
              aria-label={"Êm"}
            >
              {"êm"}
              <span>{"☾"}</span>
            </div>
          )}
          {showCount && sceneMode !== "audio" && (
            <div
              {...immersiveProps}
              className={"minimal-count sheep-count"}
              aria-label={`${count} chú cừu đã qua hàng rào`}
            >
              <span>{count.toString().padStart(2, "0")}</span>
            </div>
          )}
          <Toolbar
            barRef={barRef}
            currentSound={currentSound}
            immersiveProps={immersiveProps}
            panel={panel}
            session={session}
            setPanel={setPanel}
            timerLabel={timerLabel}
            toggleSession={toggleSession}
          />
        </>
      ) : (
        <TouchControls
          count={count}
          currentSound={currentSound}
          immersiveProps={immersiveProps}
          openQuickFeedback={() => openFeedback("quick")}
          sceneReady={sceneReady}
          session={session}
          setPanel={setPanel}
          setReset={setReset}
          showCount={showCount && sceneMode !== "audio"}
          timerLabel={timerLabel}
          toggleSession={toggleSession}
        />
      )}
      {sleep && (!immersion.desktop || session.ended) && (
        <p {...immersiveProps} className={"wake-hint"} role={"status"}>
          {session.ended
            ? "Phiên thư giãn đã khép lại. Chúc bạn ngủ ngon."
            : "Cứ thả lỏng thôi…"}
          <span>{"Chạm hoặc nhấn phím để hiện điều khiển"}</span>
        </p>
      )}
      {!panel && !sleep && !immersion.concealed && !session.mixError &&
        (loadingRecording || session.playback.fallbackRain || unavailableRecording) && (
          <div className="audio-note">
            <span role="status">{session.playback.fallbackRain
              ? loadingRecording ? "Đang phát Mưa nhẹ trong lúc tải…" : "Bản thu chưa phát được. Đang nghe Mưa nhẹ."
              : loadingRecording ? "Đang tải bản thu…" : "Một bản thu chưa phát được; những âm khác vẫn phát."}</span>
            {!loadingRecording && unavailableRecording && !session.playback.fallbackRain
              ? <button type="button" onClick={() => setPanel("library")}>Âm thanh</button>
              : <button type="button" onClick={() => session.setSound("rain")}>
                {session.playback.fallbackRain ? "Giữ Mưa nhẹ" : "Dùng Mưa nhẹ"}</button>}
          </div>
        )}
      {session.error && (
        <div className={"audio-error"} role={"alert"}>
          {session.error}
          <button onClick={toggleSession}>{"Thử lại"}</button>
          <button onClick={() => { session.setSound("rain"); toggleSession(); }}>{"Dùng Mưa nhẹ"}</button>
          <button onClick={() => setPanel("library")}>{"Chọn bài khác"}</button>
        </div>
      )}
      {session.mixError && panel !== "library" && (
        <div className="audio-error" role="alert">
          {session.mixError}<button onClick={() => setPanel("library")}>Chỉnh bản phối</button>
        </div>
      )}
      {personalFace.error && <div className="audio-error" role="alert">{personalFace.error}<button onClick={personalFace.restore}>Khôi phục</button></div>}
      {panel === "face" && <FaceEditor face={personalFace} close={closePanel} sceneReady={sceneReady} />}

      {immersion.desktop ? (
        <DesktopPanels panel={panel} barRef={barRef} closePanel={closePanel} session={session} timerLabel={timerLabel}
          settings={settings} presets={presetsContent} favorites={favoritesContent} feedback={feedbackContent} backToOptions={() => setPanel("options")} />
      ) : <SessionPanels
        closePanel={closePanel}
        immersion={immersion}
        panel={panel}
        session={session}
        toggleSession={toggleSession}
        settings={settings}
        presets={presetsContent}
        favorites={favoritesContent}
        feedback={feedbackContent}
      />}
    </main>
  );
}

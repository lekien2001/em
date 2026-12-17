import { SheepNumber } from "../ui/SheepNumber";
import * as React from "react";
import { isRecording, sounds } from "../audio/catalog";
import { SceneView as DL } from "../scene/SceneView";
import { useRelaxationSession } from "../session/useRelaxationSession";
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
import { formatRemaining, type FavoriteConfig } from "../session/config";
import type { Favorite } from "../session/favorites";
import { FavoritesPanel } from "../ui/FavoritesPanel";
import { DesktopSettings } from "../ui/DesktopSettings";
import { useFeedback } from "../feedback/useFeedback";
import { FeedbackPanel } from "../ui/FeedbackPanel";
export function App() {
  const [rainy, setRainy] = React.useState(() => readPreference("rainy-night", "false") === "true");
  const [dimScene, setDimScene] = React.useState(() => readPreference("dim-scene", "false") === "true");
  const hintKey = "em.sheepHintSeen";
  const [hint, setHint] = React.useState<"new"|"visible"|"done">(() => {
    try { return localStorage.getItem(hintKey) ? "done" : "new"; }
    catch { return "new"; }
  });
  React.useEffect(() => {
    if (hint !== "visible") return;
    const timer = window.setTimeout(() => setHint("done"),4000);
    return () => window.clearTimeout(timer);
  },[hint]);
  const [sceneReady, setSceneReady] = React.useState(false);
  const [scenePending, setScenePending] = React.useState(true);
  function reportSceneReady(ready: boolean) {
    setSceneReady(ready);
    setScenePending(false);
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
      if (!immersion.desktop && (panel === "face" || panel === "favorites" || panel === "feedback" || panel === "about")) {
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
      showCount={showCount}
      setShowCount={setShowCount}
      rainy={rainy}
      toggleRainyNight={toggleRainyNight}
      openAbout={!immersion.desktop ? () => setPanel("about") : undefined}
      faceApplied={!!personalFace.photo}
      openFavorites={() => setPanel("favorites")}
      openFeedback={() => openFeedback("options")}
      dimScene={dimScene}
      toggleDimScene={toggleDimScene}
      openFace={() => {
        barRef.current?.querySelector<HTMLElement>('[data-panel-trigger="options"]')?.focus();
        setPanel("face");
      }}
    />
  );
  function configuration(): FavoriteConfig {
    return { ...session.getConfiguration(), speed: "slow", reduced: false, showCount };
  }
  function applyFavorite(favorite: Favorite) {
    session.applyConfiguration(favorite.config);
    setShowCount(favorite.config.showCount);
    setCount(0);
    setSessionId(x => x + 1);
    setSleep(false);
    setEndDimDismissed(false);
    closePanel();
  }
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
      data-scene-mode="auto"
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
      {hint === "visible" && session.playing && !panel && !sleep && <div className="sheep-hint" role="status">{immersion.desktop ? "Nhấp thử vào cừu" : "Chạm thử vào cừu ♡"}</div>}
      <DL
        rainy={rainy}
        playing={session.playing}
        ended={session.ended}
        onSheepHint={hint === "done" ? undefined : touched => {
          if (!touched && (hint !== "new" || panel || sleep)) return;
          try { localStorage.setItem(hintKey,"1"); } catch { /* Vẫn ghi nhớ trong phiên hiện tại. */ }
          setHint(touched ? "done" : "visible");
        }}
        onDanceAudio={session.setDanceBeats}
        editorOpen={panel === "face"}
        reduced={reduced}
        speed="slow"
        sessionId={sessionId}
        onCount={() => setCount((x) => x + 1)}
        onReady={reportSceneReady}
        face={personalFace.photo?.face ?? null}
        onFaceError={personalFace.setError}
      />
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
          {showCount && (
            <div
              {...immersiveProps}
              className={"minimal-count sheep-count"}
              aria-label={`${count} chú cừu đã qua hàng rào`}
            >
              <SheepNumber count={count} />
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
          showCount={showCount}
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
          settings={settings} favorites={favoritesContent} feedback={feedbackContent} backToOptions={() => setPanel("options")} />
      ) : <SessionPanels
        closePanel={closePanel}
        immersion={immersion}
        panel={panel}
        session={session}
        toggleSession={toggleSession}
        settings={settings}
        favorites={favoritesContent}
        feedback={feedbackContent}
      />}
    </main>
  );
}

const TAP_SLOP = 12;

export function activateTouchButtons(dialog: HTMLDivElement) {
  let tap: { button: HTMLButtonElement; id: number; x: number; y: number } | undefined;
  const listeners = new AbortController();
  const options = { capture: true, passive: true, signal: listeners.signal };

  function handleStart(event: TouchEvent) {
    tap = undefined;
    const touch = event.touches.length === 1 ? event.touches.item(0) : null;
    if (!touch || !(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button && !button.disabled) {
      tap = { button, id: touch.identifier, x: touch.clientX, y: touch.clientY };
    }
  }

  function moved(touch: Touch, start: NonNullable<typeof tap>) {
    return Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > TAP_SLOP;
  }

  function trackMove(event: TouchEvent) {
    if (!tap) return;
    const touch = event.touches.item(0);
    if (!touch || event.touches.length !== 1 || touch.identifier !== tap.id || moved(touch, tap)) tap = undefined;
  }

  function handleEnd(event: TouchEvent) {
    const start = tap;
    tap = undefined;
    const touch = event.changedTouches.item(0);
    if (!start || !touch || !event.cancelable || event.touches.length || touch.identifier !== start.id || moved(touch, start)) return;
    const { button } = start;
    if (button.disabled || !button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) return;

    // Chrome có thể bỏ sự kiện click ngay sau khi kéo hoặc chụm trên khung ảnh.
    event.preventDefault();
    button.click();
  }

  function cancelTap() {
    tap = undefined;
  }

  dialog.addEventListener("touchstart", handleStart, options);
  dialog.addEventListener("touchmove", trackMove, options);
  dialog.addEventListener("touchend", handleEnd, { ...options, passive: false });
  dialog.addEventListener("touchcancel", cancelTap, options);
  return () => listeners.abort();
}

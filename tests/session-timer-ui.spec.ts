import { expect, test } from "@playwright/test";
import { singleMix } from "../src/session/config";

for (const [width, height, touch] of [[1366, 768, false], [320, 460, true]] as const) {
  test(`simplified controls and legacy favorite durations at ${width} × ${height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    try {
      const page = await context.newPage();
      const config = { mix: singleMix("rain"), volume: .45, lastVolume: .45, fadeSeconds: 15, speed: "medium", reduced: true, showCount: true };
      await page.addInitScript(config => {
        localStorage.setItem("em:scene-mode", "audio");
        localStorage.setItem("em:favorites-v1", JSON.stringify({ version: 1, entries: [
          { id: "old", name: "Phiên cũ", config: { ...config, duration: 0 } },
          { id: "finite", name: "Phiên 45 phút", config: { ...config, duration: 45 } },
        ] }));
        const native = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: unknown[]) {
          return kind.startsWith("webgl") ? null : Reflect.apply(native, this, [kind, ...args]);
        } as typeof native;
      }, config);
      await page.goto("/");
      const main = page.locator("main");
      const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
      const activate = (locator: ReturnType<typeof button>) => touch ? locator.tap() : locator.click();
      const options = button("Tùy chọn");
      const time = button(/^Hẹn giờ:/);
      const close = () => touch ? activate(button("Đóng")) : page.keyboard.press("Escape");
      const panel = page.getByRole("dialog", { name: "Hẹn giờ", exact: true });

      await expect(main).toHaveAttribute("data-scene-mode", "auto");
      await expect(page.locator(".world")).toHaveClass(/world-fallback/);
      await activate(options);
      for (const label of ["Tốc độ cừu", "Chế độ hiển thị", "Giảm chuyển động", "Về góc ban đầu", "Phiên thư giãn"]) {
        await expect(page.getByText(label, { exact: true })).toHaveCount(0);
      }
      await expect(page.getByRole("switch", { name: "Đêm mưa" })).toBeVisible();
      await expect(page.getByRole("switch", { name: "Làm tối cảnh" })).toBeVisible();
      await activate(button("Phiên yêu thích"));
      const old = page.getByRole("article", { name: "Phiên cũ", exact: true });
      const finite = page.getByRole("article", { name: "Phiên 45 phút", exact: true });
      await expect(old).toContainText("30 phút");
      await expect(finite).toContainText("45 phút");
      await activate(old.getByRole("button", { name: "Áp dụng", exact: true }));
      await expect(main).toHaveAttribute("data-remaining", "1800000");
      await expect(main).toHaveAttribute("data-playing", "false");
      await expect(main).not.toHaveClass(/reduce-motion/);

      await activate(time);
      await expect(panel.locator(".compact-timers button")).toHaveText(["15 phút", "30 phút", "60 phút"]);
      await expect(panel.locator("form")).toHaveCount(0);
      for (const label of ["Không giới hạn", "+5 phút", "+10 phút"]) await expect(panel.getByText(label, { exact: true })).toHaveCount(0);
      for (const [minutes, time] of [[15, "15:00"], [30, "30:00"], [60, "1:00:00"]] as const) {
        const duration = panel.getByRole("button", { name: `${minutes} phút`, exact: true });
        await expect(duration).toBeInViewport({ ratio: 1 });
        await activate(duration);
        await expect(duration).toHaveAttribute("aria-pressed", "true");
        await expect(panel.locator(".flip-clock")).toHaveText(time);
      }
      await expect(panel.getByRole("button", { name: "15 giây", exact: true })).toBeEnabled();
      await close();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    } finally {
      await context.close();
    }
  });
}

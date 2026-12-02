import { expect, test, type Locator } from "@playwright/test";
import { singleMix } from "../src/session/config";

const start = { name: "Phát phiên thư giãn", exact: true } as const;
const options = { name: "Tùy chọn", exact: true } as const;
const source = { name: /^Chọn âm thanh/ } as const;
const recording = "https://raw.githubusercontent.com/lekien2001/storage/**";
const remaining = (main: Locator) =>
  main.getAttribute("data-remaining").then(Number);

test("desktop can start and pause while 3D assets are still unavailable", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/*.glb", async route => {
    await held;
    await route.continue().catch(() => {});
  });
  try {
    await page.goto("/");
    const button = page.getByRole("button", start);
    await expect(button).toBeVisible();
    await expect(page.getByText("Bắt đầu", { exact: true })).toHaveCount(0);
    await expect(page.locator(".scene-poster")).toBeVisible();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
    await button.click();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
    await expect(page.locator(".world")).not.toHaveClass(/world-ready/);
    await page.getByRole("button", { name: "Tạm dừng phiên thư giãn" }).click();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
  } finally {
    release();
  }
});

test("narrow touch keeps controls visible and uses the scene fallback if WebGL is unavailable", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      localStorage.setItem("em:scene-mode", "audio");
      const native = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(kind: string, ...args: unknown[]) {
        return kind.startsWith("webgl") ? null : Reflect.apply(native, this, [kind, ...args]);
      } as typeof native;
    });
    await page.goto("/");
    await expect(page.getByRole("button", start)).toBeVisible();
    await expect(page.locator(".start-button")).toHaveCount(0);
    await expect(page.getByRole("slider", { name: "Âm lượng", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Hẹn giờ/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Phiên yêu thích" })).toHaveCount(0);
    await page.getByRole("button", options).tap();
    const dialog = page.getByRole("dialog", { name: "Tùy chọn" });
    await expect(dialog.getByRole("button", { name: "Phiên yêu thích" })).toBeVisible();
    await expect(dialog.getByLabel("Chế độ hiển thị")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const requests: string[] = [];
    page.on("request", req => { if (req.url().endsWith(".glb")) requests.push(req.url()); });
    await page.reload();
    await expect(page.locator("main")).toHaveAttribute("data-scene-mode", "auto");
    await expect(page.locator(".world")).toHaveClass(/world-fallback/);
    await page.getByRole("button", start).tap();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
    const pause = page.getByRole("button", { name: "Tạm dừng phiên thư giãn", exact: true });
    await pause.tap();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
    await page.getByRole("button", start).tap();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
    expect(requests).toEqual([]);
  } finally {
    await context.close();
  }
});

test("a failed live recording replacement keeps the previous audible source", async ({ page }) => {
  await page.route(recording, route => route.abort());
  await page.addInitScript(mix => {
    localStorage.setItem("em:scene-mode", "audio");
    localStorage.setItem("em:mix-v1", JSON.stringify(mix));
  }, singleMix("stream"));
  await page.goto("/");
  await page.getByRole("button", start).click();
  const main = page.locator("main");
  await expect(main).toHaveAttribute("data-playing", "true");
  const before = await remaining(main);
  await page.keyboard.press("Tab");
  await page.getByRole("button", source).click({ timeout: 6000 });
  await page.getByRole("button", { name: "Mưa bên cửa sổ", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Bản phối trước vẫn đang phát");
  await expect(page.getByRole("button", source)).toHaveAccessibleName(/Tiếng suối/);
  await expect(main).toHaveAttribute("data-playing", "true");
  expect(await remaining(main)).toBeLessThanOrEqual(before);
});

test("slow startup offers a one-tap rain fallback and stops waiting on the recording", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(recording, async route => {
    await held;
    await route.abort().catch(() => {});
  });
  await page.addInitScript(mix => {
    localStorage.setItem("em:scene-mode", "audio");
    localStorage.setItem("em:mix-v1", JSON.stringify(mix));
  }, singleMix("rain-window"));
  try {
    await page.goto("/");
    await page.getByRole("button", start).click();
    await expect(page.locator(".audio-note")).toContainText(/Đang tải bản thu|trong lúc tải/);
    await page.locator(".audio-note").getByRole("button", { name: /Dùng Mưa nhẹ|Giữ Mưa nhẹ/ }).click();
    await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", source)).toHaveAccessibleName(/Mưa nhẹ/);
    await expect(page.locator(".audio-note")).toHaveCount(0);
  } finally {
    release();
  }
});

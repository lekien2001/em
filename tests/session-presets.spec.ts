import { expect, test, type Page } from "@playwright/test";
import { singleMix } from "../src/session/config";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const main = (page: Page) => page.locator("main");

async function openApp(page: Page, settings?: { mix?: ReturnType<typeof singleMix>; volume?: string; favorites?: string }) {
  await page.addInitScript(settings => {
    localStorage.setItem("em:scene-mode", "audio");
    if (settings?.volume) localStorage.setItem("em:volume", settings.volume);
    if (settings?.mix) localStorage.setItem("em:mix-v1", JSON.stringify(settings.mix));
    if (settings?.favorites) localStorage.setItem("em:favorites-v1", settings.favorites);
  }, settings);
  await page.goto("/");
}
async function openPresets(page: Page) {
  await button(page, "Tùy chọn").click();
  await button(page, "Phiên thư giãn").click();
  return page.getByRole("dialog", { name: "Phiên thư giãn", exact: true });
}

test("desktop offers all three presets and applying one changes only the next paused session", async ({ page }) => {
  const saved = JSON.stringify({ version: 1, entries: [{
    id: "mine", name: "Phiên riêng", config: {
      mix: singleMix("stream"), volume: .62, lastVolume: .62, duration: 45,
      fadeSeconds: 60, reduced: false, speed: "slow", showCount: false,
    },
  }] });
  await openApp(page, { favorites: saved, volume: ".62", mix: singleMix("stream") });
  for (const [name, sound, minutes, fade] of [
    ["Nghỉ 5 phút", "Mưa nhẹ", 5, 15],
    ["Tập trung 25 phút", "Brown noise", 25, 15],
    ["Trước khi ngủ 30 phút", "Mưa nhẹ", 30, 180],
  ] as const) {
    const panel = await openPresets(page);
    await expect(panel.getByRole("button", { name: "Quay lại Tùy chọn" })).toBeVisible();
    const preset = panel.getByRole("button", { name, exact: true });
    await expect(preset).toHaveAccessibleDescription(`${sound} · Tắt dần ${fade === 180 ? "3 phút" : "15 giây"}`);
    await preset.click();
    await expect(panel).toHaveCount(0);
    await expect(main(page)).toHaveAttribute("data-playing", "false");
    await expect(main(page)).toHaveAttribute("data-remaining", String(minutes * 60000));
    await expect(main(page)).toHaveAttribute("data-scene-mode", "audio");
    await expect(button(page, "Phát phiên thư giãn")).toBeFocused();
    await expect(page.getByRole("button", { name: /^Chọn âm thanh/ })).toHaveAccessibleName(new RegExp(sound));
    await expect.poll(() => page.evaluate(() => localStorage.getItem("em:fade-seconds"))).toBe(String(fade));
  }
  expect(await page.evaluate(() => [localStorage.getItem("em:volume"), localStorage.getItem("em:favorites-v1")])).toEqual(["0.62", saved]);
  await button(page, "Tùy chọn").click();
  await button(page, "Phiên yêu thích").click();
  await expect(page.getByRole("article", { name: "Phiên riêng" })).toContainText("45 phút");
});

test("changing presets during playback pauses and restarts only on the user's next press", async ({ page }) => {
  await openApp(page);
  await button(page, "Phát phiên thư giãn").click();
  await expect(main(page)).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("Tab");
  const panel = await openPresets(page);
  await panel.getByRole("button", { name: "Tập trung 25 phút" }).click();
  await expect(main(page)).toHaveAttribute("data-playing", "false");
  await expect(main(page)).toHaveAttribute("data-remaining", "1500000");
  await button(page, "Phát phiên thư giãn").press("Enter");
  await expect(main(page)).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("Tab");
  const before = Number(await main(page).getAttribute("data-remaining"));
  await page.getByRole("button", { name: /^Chọn âm thanh/ }).click();
  await button(page, "Tiếng suối").click();
  await expect(main(page)).toHaveAttribute("data-playing", "true");
  expect(Number(await main(page).getAttribute("data-remaining"))).toBeLessThanOrEqual(before);
  await page.getByRole("button", { name: /^Hẹn giờ/ }).click();
  await button(page, "15 phút").click();
  await expect(main(page)).toHaveAttribute("data-playing", "true");
  await expect(page.getByRole("button", { name: "Hẹn giờ: 15 phút" })).toBeVisible();
});

test.describe("mobile session presets", () => {
  test.use({ viewport: { width: 320, height: 680 }, isMobile: true, hasTouch: true });
  test("opens from the menu, goes back, and applying returns to the start button", async ({ page }) => {
    await openApp(page);
    const panel = await openPresets(page);
    await expect(panel).toHaveAttribute("aria-modal", "true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const frame = (await panel.boundingBox())!;
    const lastPreset = (await panel.getByRole("button", { name: "Trước khi ngủ 30 phút" }).boundingBox())!;
    expect(lastPreset.y + lastPreset.height).toBeLessThanOrEqual(frame.y + frame.height);
    await panel.getByRole("button", { name: "Quay lại Tùy chọn" }).tap();
    await expect(page.getByRole("dialog", { name: "Tùy chọn", exact: true })).toBeVisible();
    await button(page, "Phiên thư giãn").tap();
    await panel.getByRole("button", { name: "Nghỉ 5 phút" }).tap();
    await expect(panel).toHaveCount(0);
    await expect(button(page, "Phát phiên thư giãn")).toBeFocused();
    await expect(main(page)).toHaveAttribute("data-playing", "false");
    await expect(main(page)).toHaveAttribute("data-remaining", "300000");
    await button(page, "Phát phiên thư giãn").tap();
    await expect(main(page)).toHaveAttribute("data-playing", "true");
  });

  test("a paused session shows its remaining time before any sheep are counted", async ({ page }) => {
    await page.clock.install();
    await openApp(page);
    const panel = await openPresets(page);
    await panel.getByRole("button", { name: "Tập trung 25 phút", exact: true }).tap();
    const label = page.locator(".timer-value");
    const play = button(page, "Phát phiên thư giãn");
    const pause = button(page, "Tạm dừng phiên thư giãn");
    await expect(label).toHaveText("25 phút");
    await expect(play).toHaveCount(1);
    await play.tap();
    await expect(main(page)).toHaveAttribute("data-playing", "true");
    await page.clock.fastForward(30000);
    await pause.tap();
    await expect(main(page)).toHaveAttribute("data-playing", "false");

    const held = Number(await main(page).getAttribute("data-remaining"));
    const seconds = Math.floor(held / 1000);
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan(1500000);
    await expect(label).toHaveText(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
    await page.clock.fastForward(5000);
    await expect(main(page)).toHaveAttribute("data-remaining", String(held));
    await expect(play).toHaveCount(1);
    await play.tap();
    await expect(main(page)).toHaveAttribute("data-playing", "true");
    await expect.poll(async () => Number(await main(page).getAttribute("data-remaining"))).toBeLessThan(held);
  });
});

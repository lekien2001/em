import { test, expect, type Page } from "@playwright/test";
import { buildLifecycleHarness } from "./support/build-lifecycle-harness";
test.beforeAll(buildLifecycleHarness);
async function load(page: Page, clock = false) {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: any, ...args: any[]) {
      return /webgl/.test(kind) ? null : (get as any).call(this, kind, ...args);
    } as any;
  });
  if (clock) {
    await page.clock.install({
      time: new Date("2026-01-01T00:00:00Z")
    });
    await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  }
  await page.goto("/lifecycle-qa.html");
  await page.evaluate(() => (window as any).__emLifecycle.mountApp());
}
const button = (page: Page, name: string) => page.getByRole("button", {
  name,
  exact: true
});
async function favorites(page: Page) {
  await button(page, "Tùy chọn").click();
  await button(page, "Phiên yêu thích").click();
}
async function mixer(page: Page) {
  await page.getByRole("button", {
    name: /^Chọn âm thanh/
  }).click();
  await page.getByRole("tab", {
    name: "Trộn",
    exact: true
  }).click();
}
async function custom(page: Page, minutes: string) {
  await page.getByRole("button", {
    name: /^Hẹn giờ:/
  }).click();
  await page.getByLabel("Số phút tùy chỉnh", {
    exact: true
  }).fill(minutes);
  await button(page, "Áp dụng").click();
}
test("mixer retains levels, one source minimum, persists without autoplay and toggling tabs does not select", async ({
  page
}) => {
  await load(page);
  await mixer(page);
  const rain = page.getByRole("switch", {
    name: "Mưa nhẹ",
    exact: true
  });
  expect(await rain.isDisabled()).toBe(true);
  await page.getByRole("switch", {
    name: "Tiếng suối",
    exact: true
  }).click();
  await page.getByRole("slider", {
    name: "Mức tiếng suối",
    exact: true
  }).fill("0.63");
  await page.getByRole("switch", {
    name: "Tiếng suối",
    exact: true
  }).click();
  await page.getByRole("switch", {
    name: "Tiếng suối",
    exact: true
  }).click();
  await expect(page.getByRole("slider", {
    name: "Mức tiếng suối",
    exact: true
  })).toHaveValue("0.63");
  await page.getByRole("tab", {
    name: "Chọn nhanh",
    exact: true
  }).click();
  await expect(page.locator('.minimal-sound')).toContainText("Bản phối");
  await page.keyboard.press("Escape");
  await page.reload();
  await page.evaluate(() => (window as any).__emLifecycle.mountApp());
  await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
  await expect(page.locator('.minimal-sound')).toContainText("Bản phối");
  await button(page, "Phát phiên thư giãn").click();
  await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
  await expect.poll(() => page.evaluate(() => (window as any).__emLifecycle.status().audio.activeSounds)).toEqual(["rain", "stream"]);
  expect(await page.evaluate(() => (window as any).__emLifecycle.status().audio.voices)).toBe(2);
});
test("custom timer, cap, extension, all fade choices and recovery on shared visual/audio deadline", async ({
  page
}) => {
  await load(page, true);
  await custom(page, "1.5");
  await expect(page.getByRole("alert")).toContainText("số phút nguyên");
  await page.getByLabel("Số phút tùy chỉnh", {
    exact: true
  }).fill("720");
  await button(page, "Áp dụng").click();
  await expect(page.locator('.minimal-timer span')).toHaveText("12:00:00");
  await expect(button(page, "+5 phút")).toBeDisabled();
  await page.getByLabel("Số phút tùy chỉnh", {
    exact: true
  }).fill("1");
  await button(page, "Áp dụng").click();
  await button(page, "3 phút").click();
  await expect(page.getByText(/Phiên ngắn:/)).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Phát phiên thư giãn").click();
  await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
  await page.clock.fastForward(30000);
  const before = Number(await page.locator("main").getAttribute("data-fade"));
  expect(before).toBeCloseTo(.5, 1);
  await page.keyboard.press("Tab");
  await page.clock.runFor(20);
  await page.getByRole("button", {
    name: /^Hẹn giờ:/
  }).click();
  await button(page, "+5 phút").click();
  const after = Number(await page.locator("main").getAttribute("data-fade"));
  expect(after).toBeCloseTo(before, 1);
  await page.clock.runFor(750);
  expect(Number(await page.locator("main").getAttribute("data-fade"))).toBeGreaterThan(before);
  await page.clock.runFor(1000);
  await expect(page.locator("main")).toHaveAttribute("data-fade", "1.000");
  await expect(page.getByRole("button", {
    name: /^Hẹn giờ:/
  })).toHaveAttribute("aria-label", "Hẹn giờ: 6 phút");
  await button(page, "Tạm dừng phiên thư giãn").click();
  const left = await page.locator("main").getAttribute("data-remaining");
  await page.clock.fastForward(60000);
  await expect(page.locator("main")).toHaveAttribute("data-remaining", left!);
  await expect(button(page, "+10 phút")).toBeEnabled();
  await button(page, "+10 phút").click();
  await expect(page.getByRole("button", {
    name: /^Hẹn giờ:/
  })).toHaveAttribute("aria-label", "Hẹn giờ: 16 phút");
  await button(page, "Không giới hạn").click();
  await expect(button(page, "1 phút")).toBeDisabled();
  await expect(button(page, "+5 phút")).toBeDisabled();
});
test("favorites CRUD, paused application, mute restoration, saved duration and no autoplay on reload", async ({
  page
}) => {
  await load(page);
  await mixer(page);
  await page.getByRole("switch", {
    name: "Tiếng suối",
    exact: true
  }).click();
  await page.keyboard.press("Escape");
  await custom(page, "45");
  await button(page, "1 phút").click();
  await page.keyboard.press("Escape");
  await button(page, "Âm lượng").click();
  await page.getByRole("slider", {
    name: "Âm lượng",
    exact: true
  }).fill("0.72");
  await button(page, "Tắt tiếng").click();
  await page.keyboard.press("Escape");
  await favorites(page);
  await page.getByLabel("Lưu cấu hình hiện tại", {
    exact: true
  }).fill(" Ngủ yên ");
  await button(page, "Lưu").click();
  const card = page.getByRole("article", {
    name: "Ngủ yên",
    exact: true
  });
  await expect(card).toBeVisible();
  await page.getByLabel("Lưu cấu hình hiện tại", {
    exact: true
  }).fill("ngủ yên");
  await button(page, "Lưu").click();
  await expect(page.getByRole("alert")).toContainText("Tên này đã có");
  await card.getByRole("button", {
    name: "Đổi tên",
    exact: true
  }).click();
  await page.getByLabel("Đổi tên phiên", {
    exact: true
  }).fill("Buổi tối");
  await button(page, "Lưu tên").click();
  await expect(page.getByRole("article", {
    name: "Buổi tối",
    exact: true
  })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Tùy chọn")).toBeFocused();
  await page.getByRole("button", {
    name: /^Hẹn giờ:/
  }).click();
  await button(page, "15 phút").click();
  await page.keyboard.press("Escape");
  await button(page, "Phát phiên thư giãn").click();
  await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("Tab");
  await expect(button(page, "Tạm dừng phiên thư giãn")).toBeFocused();
  await favorites(page);
  await page.getByRole("article", {
    name: "Buổi tối",
    exact: true
  }).getByRole("button", {
    name: "Áp dụng",
    exact: true
  }).click();
  await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
  await expect(page.locator("main")).toHaveAttribute("data-remaining", "2700000");
  await expect(page.locator('.minimal-sound')).toContainText("Bản phối");
  await expect.poll(() => page.evaluate(() => (window as any).__emLifecycle.status().audio.context)).toBe("suspended");
  await button(page, "Âm lượng").click();
  await expect(page.getByRole("slider", {
    name: "Âm lượng",
    exact: true
  })).toHaveValue("0");
  await button(page, "Bật tiếng").click();
  await expect(page.getByRole("slider", {
    name: "Âm lượng",
    exact: true
  })).toHaveValue("0.72");
  await page.keyboard.press("Escape");
  await favorites(page);
  await page.getByRole("article", {
    name: "Buổi tối",
    exact: true
  }).getByRole("button", {
    name: "Cập nhật",
    exact: true
  }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("em:favorites-v1")!).entries[0].config.volume)).toBe(.72);
  await page.keyboard.press("Escape");
  await page.reload();
  await page.evaluate(() => (window as any).__emLifecycle.mountApp());
  await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
  await expect(page.locator("main")).toHaveAttribute("data-remaining", "1800000");
  await favorites(page);
  await expect(page.getByRole("article", {
    name: "Buổi tối",
    exact: true
  })).toBeVisible();
  await button(page, "Xóa").click();
  await button(page, "Hủy").click();
  await expect(button(page, "Áp dụng")).toBeVisible();
  await button(page, "Xóa").click();
  await button(page, "Xác nhận xóa").click();
  await expect(page.getByRole("article")).toHaveCount(0);
});
test("blocked storage keeps truthful in-memory favorites and favorite apply cancels pending start", async ({
  page
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      }
    });
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...args: Parameters<Worker["postMessage"]>) {
      setTimeout(() => post.apply(this, args), 1500);
    };
  });
  await load(page);
  await favorites(page);
  await page.getByLabel("Lưu cấu hình hiện tại", {
    exact: true
  }).fill("Tạm");
  await button(page, "Lưu").click();
  await expect(page.getByText(/Thay đổi chỉ được giữ/)).toBeVisible();
  await expect(page.getByRole("article", {
    name: "Tạm",
    exact: true
  })).toBeVisible();
  await button(page, "Phát phiên thư giãn").click();
  await expect(button(page, "Hủy mở âm thanh")).toBeEnabled();
  await button(page, "Áp dụng").click();
  await page.waitForTimeout(1800);
  await expect(page.locator("main")).toHaveAttribute("data-playing", "false");
  await expect(button(page, "Phát phiên thư giãn")).toBeEnabled();
  expect((await page.evaluate(() => (window as any).__emLifecycle.status())).audio.wantedPlaying).toBe(false);
});
test("live preparation failure rolls UI back to committed mix without stopping the session", async ({
  page
}) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createBuffer;
    let buffers = 0;
    AudioContext.prototype.createBuffer = function (c, l, r) {
      if (l > r * 30 && ++buffers > 1) throw new Error("fail second source");
      return create.call(this, c, l, r);
    };
  });
  await load(page);
  await button(page, "Phát phiên thư giãn").click();
  await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("Tab");
  await mixer(page);
  await page.getByRole("switch", {
    name: "Tiếng suối",
    exact: true
  }).click();
  await expect(page.getByRole("alert")).toContainText("Bản phối trước vẫn đang phát");
  await expect(page.getByRole("switch", {
    name: "Tiếng suối",
    exact: true
  })).not.toBeChecked();
  await expect(page.locator("main")).toHaveAttribute("data-playing", "true");
  expect((await page.evaluate(() => (window as any).__emLifecycle.status())).audio.activeSound).toBe("rain");
});
for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080]]) test(`expanded content ${width} stays in viewport and timer width is stable`, async ({
  page
}) => {
  await page.setViewportSize({
    width,
    height
  });
  await load(page);
  for (const kind of ["mix", "timer", "favorites"]) {
    if (kind === "mix") await mixer(page);else if (kind === "timer") await custom(page, "720");else await favorites(page);
    const panel = page.getByRole("dialog");
    await expect.poll(async () => {
      const box = (await panel.boundingBox())!;
      return box.x >= 11 && box.y >= 11 && box.x + box.width <= width - 11 && box.y + box.height <= height - 11;
    }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
  }
  const timer = page.locator(".minimal-timer");
  const value = timer.locator(":scope > span");
  const buttons = page.locator(".minimal-bar > button");
  const layout = () => buttons.evaluateAll(elements => elements.map(element => {
    const { x, width } = element.getBoundingClientRect();
    return [x, width];
  }));
  const baseline = await layout();
  await expect(value).toHaveText("12:00:00");
  expect((await timer.boundingBox())!.width).toBe(120);

  await custom(page, "25");
  await page.keyboard.press("Escape");
  await expect(value).toHaveText("25:00");
  expect(await layout()).toEqual(baseline);

  await timer.click();
  await button(page, "Không giới hạn").click();
  await page.keyboard.press("Escape");
  await expect(value).toHaveText("∞");
  await expect(value).toHaveCSS("font-size", "22px");
  await expect(value).toHaveCSS("background-image", /^linear-gradient/);
  expect(await value.evaluate(element => getComputedStyle(element, "::after").height)).toBe("1px");
  expect(await layout()).toEqual(baseline);
  const [icon, symbol] = await Promise.all([
    timer.locator("svg").boundingBox(), value.boundingBox()
  ]);
  expect(symbol!.x - icon!.x - icon!.width).toBeCloseTo(6);
  expect(symbol!.y + symbol!.height / 2).toBeCloseTo(icon!.y + icon!.height / 2);
});
test("basic touch dialogs expose shared mixer and custom timer", async ({
  browser
}) => {
  const context = await browser.newContext({
    viewport: {
      width: 390,
      height: 844
    },
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  try {
    await load(page);
    await page.locator(".now-playing").click();
    await page.getByRole("tab", {
      name: "Trộn",
      exact: true
    }).click();
    await page.getByRole("switch", {
      name: "Tiếng suối",
      exact: true
    }).click();
    await page.getByRole("button", {
      name: "Đóng",
      exact: true
    }).click();
    await page.getByRole("button", {
      name: /^Hẹn giờ:/
    }).click();
    await page.getByLabel("Số phút tùy chỉnh", {
      exact: true
    }).fill("25");
    await button(page, "Áp dụng").click();
    await expect(page.locator("main")).toHaveAttribute("data-remaining", "1500000");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await context.close();
  }
});

test("touch timer keeps equal duration buttons and a fixed close button at 320 px", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 460 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await load(page);
    await page.getByRole("button", { name: /^Hẹn giờ:/ }).tap();
    const dialog = page.getByRole("dialog", { name: "Hẹn giờ", exact: true });
    const presets = dialog.locator(".compact-timers button");
    const unlimited = dialog.getByRole("button", { name: "Không giới hạn", exact: true });
    const close = dialog.getByRole("button", { name: "Đóng", exact: true });
    await expect(presets).toHaveCount(4);
    await expect(dialog.locator(".timer-controls")).toHaveJSProperty("scrollTop", 0);
    for (const preset of await presets.all()) await expect(preset).toBeInViewport({ ratio: 1 });
    await unlimited.tap();
    await expect(unlimited).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("main")).toHaveAttribute("data-remaining", "unlimited");
    const heights = await presets.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().height));
    for (const height of heights) expect(height).toBeCloseTo(44, 2);
    expect(await unlimited.evaluate(button => {
      const text = document.createRange();
      text.selectNodeContents(button.querySelector("span")!);
      const marker = button.querySelector("svg")!.getBoundingClientRect();
      const bounds = text.getBoundingClientRect();
      return text.getClientRects().length === 1 && bounds.right <= marker.left && marker.right <= button.getBoundingClientRect().right;
    })).toBe(true);

    await dialog.getByRole("button", { name: "Áp dụng", exact: true }).tap();
    const error = dialog.getByRole("alert");
    await expect(error).toContainText("Nhập số phút nguyên");
    await expect(error).toHaveCSS("font-size", "14px");
    await expect(error).toHaveCSS("border-radius", "12px");
    await expect(error).toHaveCSS("overflow-wrap", "anywhere");

    const closeBeforeScroll = (await close.boundingBox())!;
    const scrolled = await dialog.locator(".timer-controls").evaluate(body => {
      body.scrollTop = body.scrollHeight;
      return body.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(0);
    await expect(close).toBeInViewport({ ratio: 1 });
    expect((await close.boundingBox())!.y).toBeCloseTo(closeBeforeScroll.y, 0);
    await close.tap();
    await expect(dialog).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("touch dialogs keep the heading and close button in view while scrolling at 320 px", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await load(page);
    const checkClose = async (title: string) => {
      const dialog = page.getByRole("dialog", { name: title, exact: true });
      const close = dialog.getByRole("button", { name: "Đóng", exact: true });
      const heading = dialog.getByRole("heading", { name: title, exact: true });
      const body = dialog.locator(":scope > :not(.modal-heading)");
      await dialog.evaluate(async el => { await Promise.allSettled(el.getAnimations().map(animation => animation.finished)); });
      await body.evaluate(el => { el.scrollTop = 0; });
      const before = (await close.boundingBox())!;
      const scrolled = await body.evaluate(el => {
        el.scrollTop = el.scrollHeight;
        return el.scrollTop;
      });
      expect(scrolled).toBeGreaterThan(0);
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(close).toBeInViewport({ ratio: 1 });
      expect((await close.boundingBox())!.y).toBeCloseTo(before.y, 0);
      await close.tap();
      await expect(dialog).toHaveCount(0);
    };

    const sounds = page.getByRole("button", { name: /^Chọn âm thanh/ });
    await sounds.tap();
    await checkClose("Âm thanh");
    await sounds.tap();
    await page.getByRole("tab", { name: "Trộn", exact: true }).tap();
    await checkClose("Âm thanh");
    await button(page, "Tùy chọn").tap();
    await checkClose("Tùy chọn");
    await button(page, "Tùy chọn").tap();
    await button(page, "Phiên yêu thích").tap();
    await page.getByLabel("Lưu cấu hình hiện tại").fill("Phiên thử trong kiểm thử");
    await button(page, "Lưu").tap();
    await expect(page.getByRole("article", { name: "Phiên thử trong kiểm thử" })).toBeVisible();
    await checkClose("Phiên yêu thích");
    await button(page, "Tùy chọn").tap();
    await button(page, "Về Êm").tap();
    await checkClose("Một góc nhỏ để trở về.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await context.close();
  }
});

test("compact portrait controls fit a 320 by 460 viewport", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 460 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await load(page);
    const intro = page.getByRole("heading", { name: "Đếm cừu cùng trăng" });
    const play = button(page, "Phát phiên thư giãn");
    const player = page.getByRole("region", { name: "Trình phát thư giãn" });
    const feedback = button(page, "Góp ý nhanh");
    await expect(intro).toBeVisible();
    await expect(intro).toHaveCSS("font-size", "22px");
    expect((await player.boundingBox())!.height).toBeLessThanOrEqual(110);
    await expect(play).toHaveCSS("background-clip", "content-box");
    await expect(play).toHaveCSS("padding", "5px");
    await expect(play.locator("svg")).toHaveCSS("width", "16px");
    for (const control of [play, feedback, button(page, "Tùy chọn"), button(page, "Tắt tiếng"), page.getByRole("slider", { name: "Âm lượng" })]) {
      await expect(control).toBeInViewport({ ratio: 1 });
      const box = (await control.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByRole("button", { name: /^Hẹn giờ:/ }).tap();
    await button(page, "Không giới hạn").tap();
    await button(page, "Đóng").tap();
    await expect(page.locator(".timer-value")).toHaveText("Không giới hạn");
    const playBox = (await play.boundingBox())!;
    await page.touchscreen.tap(playBox.x + 2, playBox.y + playBox.height / 2);
    await expect(intro).toBeHidden();
    await expect(page.locator(".timer-value")).toHaveText("∞");
    await button(page, "Tạm dừng phiên thư giãn").tap();
    await expect(intro).toBeVisible();
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight])).toEqual([0, 460]);
  } finally {
    await context.close();
  }
});

test("mobile dialogs share spacing and control sizes at 320 px", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 680 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await load(page);
    const routes: Array<[string, Array<string | RegExp>]> = [
      ["Âm thanh", [/^Chọn âm thanh/]],
      ["Tùy chọn", ["Tùy chọn"]],
      ["Hẹn giờ", [/^Hẹn giờ:/]],
      ["Phiên thư giãn", ["Tùy chọn", "Phiên thư giãn"]],
      ["Phiên yêu thích", ["Tùy chọn", "Phiên yêu thích"]],
      ["Góp ý", ["Góp ý nhanh"]],
      ["Mặt cừu của bạn", ["Tùy chọn", "Mặt cừu của bạn"]],
      ["Một góc nhỏ để trở về.", ["Tùy chọn", "Về Êm"]],
    ];
    for (const [title, route] of routes) {
      for (const name of route) await page.getByRole("button", { name, exact: typeof name === "string" }).tap();
      const dialog = page.getByRole("dialog", { name: title, exact: true });
      const heading = dialog.getByRole("heading", { name: title, exact: true });
      const close = dialog.getByRole("button", { name: "Đóng", exact: true });
      const body = dialog.locator(".feedback-body, .face-editor-body, :scope.touch-scroll-dialog > :not(.modal-heading), :scope.presets-dialog > .session-presets");
      await expect(body).toHaveCSS("padding-inline-start", "12px");
      await expect(body).toHaveCSS("padding-inline-end", "12px");
      await expect(body).toHaveCSS("padding-top", "12px");
      await expect(body).toHaveCSS("padding-bottom", "12px");
      const buttonSizes = await dialog.locator("button").evaluateAll(buttons => buttons.map(button => ({
        label: button.getAttribute("aria-label") ?? button.textContent?.trim(),
        height: button.offsetHeight,
        radius: getComputedStyle(button).borderRadius,
      })));
      for (const { label, height, radius } of buttonSizes) {
        expect({ height, radius }, `${title} · ${label}`).toEqual({ height: 44, radius: "12px" });
      }
      const fields = dialog.locator("input:not([type]), input[type=number], input[type=email], select").filter({ visible: true });
      for (const field of await fields.all()) {
        await expect(field).toHaveCSS("height", "44px");
        await expect(field).toHaveCSS("border-radius", "12px");
      }
      if (title === "Góp ý") {
        await expect(dialog.getByRole("textbox", { name: "Nội dung góp ý" })).toHaveCSS("min-height", "116px");
      }
      const labels = body.locator("label[for], legend, .sound-label, .face-editor-body h3, .desktop-settings h3").filter({ visible: true });
      for (const label of await labels.all()) await expect(label).toHaveCSS("font-size", "14px");
      const notes = body.locator(".popover-note, .feedback-note, .face-hint, .face-description, .about-copy").filter({ visible: true });
      for (const note of await notes.all()) {
        await expect(note).toHaveCSS("font-size", "14px");
        await expect(note).toHaveCSS("overflow-wrap", "anywhere");
      }
      await expect(heading).toHaveCSS("font-size", "18px");
      await expect(heading).toHaveCSS("font-weight", "500");
      await expect(close).toHaveCSS("width", "44px");
      await expect(close).toHaveCSS("height", "44px");
      await expect(close).toHaveCSS("border-radius", "12px");
      await expect(close).toHaveCSS("border-top-width", "1px");
      await expect(close).toHaveCSS("background-color", "rgba(255, 255, 255, 0.035)");
      await expect(close).toBeInViewport({ ratio: 1 });
      await close.tap();
      await expect(dialog).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await context.close();
  }
});

test("favorites stop at ten and invalid persisted data has a recoverable warning", async ({page}) => {
  await page.addInitScript(() => {
    if(localStorage.getItem("em:test-seeded"))return;localStorage.setItem("em:test-seeded","yes");
    const config={mix:{rain:{enabled:true,level:1},stream:{enabled:false,level:.5},brown:{enabled:false,level:.5}},volume:.45,lastVolume:.45,duration:30,fadeSeconds:15,speed:"slow",reduced:false,showCount:false};
    localStorage.setItem("em:favorites-v1",JSON.stringify({version:1,entries:Array.from({length:10},(_,i)=>({id:String(i),name:`Phiên ${i+1}`,config}))}));
  });
  await load(page);await favorites(page);await expect(page.getByRole("article")).toHaveCount(10);await expect(button(page,"Lưu")).toBeDisabled();await page.getByRole("article",{name:"Phiên 1",exact:true}).getByRole("button",{name:"Xóa",exact:true}).click();await button(page,"Xác nhận xóa").click();await expect(button(page,"Lưu")).toBeEnabled();
  await page.evaluate(()=>localStorage.setItem("em:favorites-v1",'{}'));await page.goto("/lifecycle-qa.html");await page.evaluate(()=>(window as any).__emLifecycle.mountApp());await favorites(page);await expect(page.getByRole("article")).toHaveCount(0);await expect(page.getByText(/Không đọc được phiên đã lưu/)).toBeVisible();
});

test("the desktop dim switch stays on through interactions, sessions and reload", async ({ page }) => {
  await load(page);
  const main = page.locator("main");
  const shade = page.locator(".sleep-shade");
  const options = button(page, "Tùy chọn");
  const dim = page.getByRole("switch", { name: "Làm tối cảnh", exact: true });

  await options.click();
  await expect(dim).not.toBeChecked();
  await dim.click();
  await expect(dim).toBeChecked();
  await page.keyboard.press("Escape");
  await page.mouse.move(700, 300);
  await page.mouse.click(740, 340);
  await page.mouse.wheel(0, 120);
  await expect(shade).toHaveAttribute("style", "opacity: 0.7;");

  await button(page, "Phát phiên thư giãn").click();
  await expect(main).toHaveAttribute("data-playing", "true");
  await page.mouse.move(720, 320);
  await button(page, "Tạm dừng phiên thư giãn").click();
  await expect(main).toHaveAttribute("data-playing", "false");
  await expect(shade).toHaveAttribute("style", "opacity: 0.7;");

  await favorites(page);
  await page.getByLabel("Lưu cấu hình hiện tại").fill("Phiên tối");
  await button(page, "Lưu").click();
  await page.getByRole("article", { name: "Phiên tối", exact: true }).getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(shade).toHaveAttribute("style", "opacity: 0.7;");
  await options.click();
  await button(page, "Phiên thư giãn").click();
  await page.getByRole("button", { name: "Nghỉ 5 phút", exact: true }).click();
  await expect(shade).toHaveAttribute("style", "opacity: 0.7;");

  await page.reload();
  await page.evaluate(() => (window as any).__emLifecycle.mountApp());
  await expect(shade).toHaveAttribute("style", "opacity: 0.7;");
  await options.click();
  await expect(dim).toBeChecked();
  await dim.click();
  await expect(dim).not.toBeChecked();
  await expect(shade).toHaveAttribute("style", "opacity: 0;");
});

test("the mobile dim switch stays reachable and tap does not clear its setting", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 460 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await load(page);
    const options = button(page, "Tùy chọn");
    const dim = page.getByRole("switch", { name: "Làm tối cảnh", exact: true });
    const shade = page.locator(".sleep-shade");
    await options.tap();
    await dim.tap();
    await expect(dim).toBeChecked();
    await button(page, "Đóng").tap();
    await page.touchscreen.tap(160, 240);
    await expect(shade).toHaveAttribute("style", "opacity: 0.7;");
    await options.tap();
    await expect(dim).toBeChecked();
    await dim.tap();
    await expect(dim).not.toBeChecked();
    await expect(shade).toHaveAttribute("style", "opacity: 0;");
  } finally {
    await context.close();
  }
});

test("mute leaves visual fade intact; end dims only the scene and pointer wakes without restarting",async({page})=>{
  await load(page,true);await custom(page,"1");await page.keyboard.press("Escape");await button(page,"Âm lượng").click();await button(page,"Tắt tiếng").click();await page.keyboard.press("Escape");await button(page,"Phát phiên thư giãn").click();await expect(page.locator("main")).toHaveAttribute("data-playing","true");await page.clock.fastForward(52500);expect(Number(await page.locator("main").getAttribute("data-fade"))).toBeCloseTo(.5,1);const opacity=await page.locator('.sleep-shade').evaluate(el=>Number((el as HTMLElement).style.opacity));expect(opacity).toBeCloseTo(.35,1);
  await page.clock.fastForward(8500);await expect(page.locator("main")).toHaveAttribute("data-playing","false");await expect(page.locator("main")).toHaveAttribute("data-fade","0.000");await expect(page.locator('.sleep-shade')).toHaveAttribute("style","opacity: 0.7;");await expect(page.getByRole("toolbar")).toBeVisible();await page.mouse.move(710,320);await page.clock.runFor(20);await expect(page.locator('.sleep-shade')).toHaveAttribute("style","opacity: 0;");await expect(page.locator("main")).toHaveAttribute("data-playing","false");
});

test("rapid asynchronous mix edits commit only the final enabled channels",async({page})=>{
 await page.addInitScript(()=>{const post=Worker.prototype.postMessage;Worker.prototype.postMessage=function(...args:Parameters<Worker["postMessage"]>){setTimeout(()=>post.apply(this,args),400);};});await load(page);await button(page,"Phát phiên thư giãn").click();await expect(page.locator("main")).toHaveAttribute("data-playing","true");await page.keyboard.press("Tab");await mixer(page);
 for(const label of ["Tiếng suối","Brown noise","Tiếng suối","Mưa nhẹ"])await page.getByRole("switch",{name:label,exact:true}).click();await expect.poll(()=>page.evaluate(()=>(window as any).__emLifecycle.status().audio.activeSounds)).toEqual(["brown"]);await page.waitForTimeout(500);const state=await page.evaluate(()=>(window as any).__emLifecycle.status().audio);expect(state.activeSounds).toEqual(["brown"]);expect(state.voices).toBeLessThanOrEqual(3);expect(state.levels[0]).toBe(0);expect(state.levels[1]).toBe(0);expect(state.levels[2]).toBeCloseTo(.5,4);await expect(page.locator("main")).toHaveAttribute("data-playing","true");
});

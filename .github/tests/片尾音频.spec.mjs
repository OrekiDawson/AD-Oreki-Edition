import { expect, test } from "@playwright/test";

for (const prefix of ["", "/game-preview"]) {
  test(`从 ${prefix || "站点根目录"} 加载片尾和启动音频`, async ({ page }) => {
    if (prefix) {
      // 在同源临时子路径提供真实生产资源，模拟 Pages 项目部署。
      await page.route("**/public/audio/**", route => route.fulfill({ status: 404 }));
      await page.route(`**${prefix}/**`, route => {
        const source = new URL(route.request().url());
        source.pathname = source.pathname.slice(prefix.length);
        return route.continue({ url: source.toString() });
      });
    }

    await page.goto(`${prefix}/`);
    await expect(page.locator("#loading")).toBeHidden();
    await page.evaluate(async () => {
      const { default: Credits } =
        await import("./src/components/tabs/celestial-pelle/CreditsContainer.js");
      const { default: Taskbar } = await import("./src/components/ui-modes/s12/S12Taskbar.js");
      const CreditsWidget = Vue.extend(Credits);
      const credits = new CreditsWidget().$mount();
      GameIntervals.stop();
      document.body.append(credits.$el);
      const trigger = document.createElement("button");
      trigger.textContent = "播放片尾";
      Object.assign(trigger.style, { position: "fixed", inset: "0 auto auto 0", zIndex: 10000 });
      trigger.addEventListener("click", () => { credits.rolling = true; });
      document.body.append(trigger);
      window.creditsAudioProbe = { widget: credits, startup: Taskbar.data().startupSound };
    });
    await page.getByRole("button", { name: "播放片尾" }).click();
    const urls = await page.evaluate(() => {
      const { widget, startup } = window.creditsAudioProbe;
      return [widget.audio.src, startup.src].map(url => new URL(url).pathname);
    });
    expect(urls).toEqual([ `${prefix}/public/audio/credits.mp3`, `${prefix}/public/audio/s12-startup.mp3` ]);
    await expect.poll(() => page.evaluate(() => window.creditsAudioProbe.widget.audio.readyState)).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => window.creditsAudioProbe.widget.audio.paused)).toBe(false);
    const paused = await page.evaluate(() => {
      const { widget } = window.creditsAudioProbe;
      const audio = widget.audio;
      widget.$destroy();
      return audio.paused;
    });
    expect(paused).toBe(true);
  });
}

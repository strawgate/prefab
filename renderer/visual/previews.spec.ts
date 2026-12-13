import { test } from "@visualtests/playwright";
import { loadPreviews } from "./previews";

/**
 * Visual regression tests for the docs' component previews, uploaded to visualtests.
 *
 * - every <ComponentPreview> in docs/ in the default light theme: `previews/<page>/<heading>`
 * - a cross-section of components in every playground theme preset and default dark:
 *   `themes/<theme>/<page>/<heading>`
 */

const previews = loadPreviews();

const THEMED_PAGES = [
  "components/button",
  "components/badge",
  "components/card",
  "components/alert",
  "components/input",
  "components/select",
  "components/checkbox",
  "components/tabs",
  "components/progress",
  "components/data-table",
  "components/bar-chart",
  "components/calendar",
];
const THEMES = [
  "dark",
  "Code",
  "Presentation",
  "Windows 2000",
  "MySpace",
  "Blue",
  "Green",
  "Red",
  "Orange",
  "Violet",
  "Rose",
];

async function shoot(
  page: import("@playwright/test").Page,
  visualtests: {
    screenshot: (name: string, opts?: object) => Promise<unknown>;
  },
  name: string,
  json: string,
  options: { theme?: string; dark?: boolean },
) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/visual/harness.html");
  await page.waitForFunction(() => (window as any).__vtReady);
  await page.evaluate(([j, o]) => (window as any).__vtMount(j, o), [
    json,
    options,
  ] as const);
  // The preview renders inside a shadow root; wait for it to have content.
  await page.waitForFunction(() => {
    const root = document.querySelector("#host")?.shadowRoot;
    const mount = root?.querySelector("[data-prefab-mount]");
    return !!mount && mount.childElementCount > 0;
  });
  await page.evaluate(() => (window as any).__vtSettled());
  await visualtests.screenshot(name, {
    fullPage: true,
    // Media from other sites changes on its own (picsum.photos sends a random photo each time).
    // Playwright locators reach into shadow roots.
    mask: [
      page.locator(
        'video, iframe, audio, img[src^="http"]:not([src*="127.0.0.1"])',
      ),
    ],
    // Auto-advancing carousels move between captures.
    ignore: /"autoAdvance":[1-9]|"continuous":true/.test(json)
      ? [page.locator('[aria-roledescription="slide"]')]
      : [],
  });
}

for (const preview of previews) {
  test(`preview ${preview.name}`, async ({ page, visualtests }) => {
    await shoot(
      page,
      visualtests,
      `previews/${preview.name}`,
      preview.json,
      {},
    );
  });
}

const themed = THEMED_PAGES.map((p) => {
  const first = previews.find((x) => x.name.startsWith(`${p}/`));
  if (!first) throw new Error(`no preview on ${p}`);
  return first;
});

for (const theme of THEMES) {
  for (const preview of themed) {
    test(`theme ${theme} ${preview.name}`, async ({ page, visualtests }) => {
      const options = theme === "dark" ? { dark: true } : { theme };
      const slug = theme.toLowerCase().replace(/\s+/g, "-");
      await shoot(
        page,
        visualtests,
        `themes/${slug}/${preview.name}`,
        preview.json,
        options,
      );
    });
  }
}

import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".near article").first()).toBeVisible();
});
test("map and GPS denial", async ({ page, context }) => {
  await expect(page.locator(".pin").first()).toBeAttached();
  await context.clearPermissions();
  await page.getByLabel("GPS").click();
  await expect(page.getByText("GPS konumu alınamadı")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
test("search and courier filters", async ({ page }) => {
  await page.getByText("Kurye", { exact: true }).click();
  await page.getByPlaceholder("Restoran ara").fill("McDonald’s");
  await page.locator(".results button").first().click();
  await expect(
    page.locator(".leaflet-overlay-pane path").first(),
  ).toBeAttached();
  await page.getByRole("button", { name: "Ücretsiz", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ücretsiz", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.locator(".near article").filter({ hasText: "Ücretli" }),
  ).toHaveCount(0);
});
test("favorites, history and removal", async ({ page }) => {
  await page.locator(".row").first().click();
  await page.getByText("Favorilere ekle").click();
  await page.getByText("Deneyim kaydet").click();
  await page.getByText("Kaydet", { exact: true }).click();
  await expect(page.getByText(/Yetersiz veri/)).toBeVisible();
  await page.locator("nav").getByText("Favoriler").click();
  await page.locator(".row").first().click();
  await page.getByText("Favoriden çıkar").click();
  await page.locator("section .close").click();
  await expect(page.locator("article")).toHaveCount(0);
});
test("private point, edit and delete", async ({ page }) => {
  await page.getByLabel("Park noktası ekle").click();
  await page.locator("[name=name]").fill("Test Sofia");
  await page.getByText("Kaydet", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Test Sofia" })).toBeVisible();
  await page.getByText("Düzenle").click();
  await page.locator("[name=name]").fill("Test edit");
  await page.getByText("Kaydet", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Test edit" })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Sil", { exact: true }).click();
  await expect(page.locator(".near")).toBeVisible();
});
test("locale, theme, Pages refresh", async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 800 });
  await page.locator("nav").getByText("Profil").click();
  await page.getByLabel("Dil", { exact: false }).first().selectOption("1");
  await page.getByText("Dark theme").click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByText("Light theme")).toBeVisible();
  await expect(page).toHaveURL(/ParkingMapSofia\/#profile/);
});
test("API failure keeps map", async ({ page }) => {
  await page.route("**/api/interpreter", (r) => r.fulfill({ status: 429 }));
  await page.getByLabel("Katmanlar").click();
  await page.getByText(/Alanı yenile/).click();
  await expect(page.locator("output")).toContainText("Yerel veri");
  await expect(page.locator(".pin").first()).toBeAttached();
});
test("timer survives reload", async ({ page }) => {
  await page.getByLabel("Sayaç").click();
  await page.getByText("Başlat").click();
  await page.reload();
  await expect(page.locator(".countdown")).toContainText(":");
});
test("offline shell", async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".status")).toContainText("Çevrimdışı");
  await expect(page.locator(".row").first()).toBeVisible();
});
test("analysis opens without fictitious statistics", async ({ page }) => {
  await page.locator("nav").getByText("Analiz").click();
  await expect(page.getByText("Yetersiz veri")).toBeVisible();
  await expect(page.locator("section article").first()).toContainText(
    "Otopark",
  );
});
test("address provider runs on submit only", async ({ page }) => {
  let requests = 0;
  await page.route("https://nominatim.openstreetmap.org/**", async (r) => {
    requests++;
    await r.fulfill({ json: [] });
  });
  let input = page.locator(".search input");
  await input.fill("Студентски град");
  await expect(page.locator(".results button").first()).toBeVisible();
  expect(requests).toBe(0);
  await input.press("Enter");
  await expect(page.locator("output")).toBeVisible();
  expect(requests).toBe(1);
});
test.describe("street taps", () => {
  test.use({ hasTouch: true });
  test("roadside toggle and Tsar Asen", async ({ page }) => {
    await page.getByLabel("Katmanlar").tap();
    const toggle = page.getByRole("button", { name: /Yol kenarı/ });
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toContainText("✓");
    await toggle.tap();
    await page.locator("section .close").tap();
    await page.locator(".search input").fill("Цар Асен");
    await page
      .locator(".results button")
      .filter({ hasText: /^Цар Асен ·/ })
      .first()
      .tap();
    await page.waitForFunction(
      () => !document.querySelector(".leaflet-pan-anim"),
    );
    await page.touchscreen.tap(165, 448);
    await expect(page.getByRole("heading", { name: "Цар Асен" })).toBeVisible({
      timeout: 4000,
    });
    await expect(page.locator(".zone-info")).toContainText(
      "Blue Zone · Alt bölge 10",
    );
    await expect(page.locator('a[href$="/way/255062643"]')).toBeVisible();
    await expect(
      page.getByText("Park bilgisi yok", { exact: true }),
    ).toHaveCount(2);
  });
});
test("paid overlays remain independently switchable after reload", async ({
  page,
}) => {
  await page.getByLabel("Katmanlar").click();
  const blue = page.getByRole("button", { name: /Blue Zone/ });
  await expect(blue).toHaveAttribute("aria-pressed", "true");
  await blue.click();
  await page.reload();
  await page.getByLabel("Katmanlar").click();
  await expect(blue).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", { name: /Green Zone/ }),
  ).toHaveAttribute("aria-pressed", "true");
});

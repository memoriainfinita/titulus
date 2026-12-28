// Capturas para el README y docs/guide, desde el export estático (`EXPORT=true pnpm build`) servido bajo /titulus/.
// Firefox, en español, sin sonido. Se lanza a mano al cambiar la interfaz: `node scripts/screenshots.mjs`.
// Necesita Playwright (no es dependencia del proyecto): PLAYWRIGHT apunta a su index.mjs.

const { firefox } = await import(process.env.PLAYWRIGHT ?? '@playwright/test');

const url = process.env.URL ?? 'http://127.0.0.1:4173/titulus/';
const out = 'docs/guide/img/';
const browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-ES' })).newPage();

// La del README, al doble de resolución con los primeros créditos en pantalla.
const hidpi = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-ES', deviceScaleFactor: 2 });
const demo = await hidpi.newPage();
await demo.goto(url);
await demo.waitForTimeout(3000);
const bar = demo.getByRole('slider', { name: 'Línea de tiempo' });
const box = await bar.boundingBox();
await bar.click({ position: { x: box.width * 0.27, y: box.height / 2 } });
await demo.mouse.move(0, 0);
await demo.waitForTimeout(1000);
await demo.screenshot({ path: 'docs/titulus-demo.png' });
await hidpi.close();

await page.goto(url);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}editor.png` });

// Un ítem seleccionado: el inspector pasa a «Item».
await page.getByText('Juan Pérez').first().click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}item.png` });

await page.getByRole('button', { name: 'Presets', exact: true }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}presets.png` });
await page.keyboard.press('Escape');

await page.getByRole('radio', { name: 'Global' }).click();
await page.getByRole('button', { name: /Aparición/ }).click();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}aparicion.png` });

await page.getByRole('button', { name: 'Exportar vídeo' }).click();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}exportar.png` });

await browser.close();

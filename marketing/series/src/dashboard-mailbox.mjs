// Sets the mailbox up again in the real dashboard, by clicking what a person would click. Prints what the page sends.
//   node dashboard-mailbox.mjs <address of the dashboard> <API key> configure|again <mail port> <new password>
// "configure" uses the button Configure and leaves the port as the form shows it. "again" uses Disable, then Enable, and fills in every field.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, key, way, mailPort, password] = process.argv.slice(2);
const browser = await chromium.launch(), page = await browser.newPage();
const click = (action) => page.click(`[data-action="${action}"][data-id="email"]`);
page.on('dialog', (d) => (d.type() === 'prompt' ? d.accept(key) : d.accept()));   // the key, and "do you agree?"
page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/sources/')) console.log(`sent to ${r.url().split('/').at(-1)}: ${r.postData() ?? ''}`); });
await page.goto(url); await page.waitForTimeout(1500);
await page.click('[data-tab="sources"]'); await page.waitForSelector('[data-id="email"]');
if (way === 'again') { await click('disable-source'); await page.waitForTimeout(1500); await click('enable-source'); } else await click('configure-source');
await page.waitForSelector('#cfg-host');
console.log(`the form shows host "${await page.inputValue('#cfg-host')}" and port ${await page.inputValue('#cfg-port')}`);
for (const [field, value] of [['host', '127.0.0.1'], ['user', 'alex@example.com'], ['pass', password], ...(way === 'again' ? [['port', mailPort]] : [])]) await page.fill(`#cfg-${field}`, value);
await page.click('[data-action="save-config"]'); await page.waitForTimeout(3500); await browser.close();

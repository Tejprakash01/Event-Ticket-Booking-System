#!/usr/bin/env node
/**
 * Captures the README screenshots (light and dark) into docs/screenshots.
 * Needs the app running with demo data (scripts/demo-data.mjs):
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run screenshots --workspace frontend
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { BASE_URL, accounts, launch, openPage, sessionFor } from './browser.mjs';

const OUT = fileURLToPath(new URL('../../docs/screenshots/', import.meta.url));
const DESKTOP = { width: 1280, height: 860 };
const PHONE = { width: 390, height: 844 };

async function main() {
  const user = await sessionFor(accounts.user);
  const admin = await sessionFor(accounts.admin);

  const shots = [
    { name: 'login', path: '/login', viewport: DESKTOP },
    { name: 'events', path: '/', session: user, viewport: DESKTOP },
    {
      name: 'booking',
      path: '/',
      session: user,
      viewport: DESKTOP,
      act: async (page) => {
        await page.getByRole('button', { name: 'Book tickets' }).first().click();
        await page.getByRole('button', { name: 'Add a ticket' }).click();
      },
    },
    { name: 'my-bookings', path: '/bookings', session: user, viewport: DESKTOP },
    { name: 'admin', path: '/admin', session: admin, viewport: DESKTOP },
    {
      name: 'admin-new-event',
      path: '/admin',
      session: admin,
      viewport: DESKTOP,
      act: (page) => page.getByRole('button', { name: /new event/i }).click(),
    },
    { name: 'phone-events', path: '/', session: user, viewport: PHONE },
    {
      name: 'phone-booking',
      path: '/',
      session: user,
      viewport: PHONE,
      act: (page) => page.getByRole('button', { name: 'Book tickets' }).first().click(),
    },
  ];

  await mkdir(OUT, { recursive: true });
  const browser = await launch();
  for (const theme of ['light', 'dark']) {
    for (const shot of shots) {
      const { context, page } = await openPage(browser, { ...shot, theme });
      await page.goto(BASE_URL + shot.path, { waitUntil: 'networkidle' });
      if (shot.act) await shot.act(page);
      await page.waitForTimeout(400); // let transitions settle
      await page.screenshot({ path: `${OUT}${shot.name}-${theme}.png` });
      await context.close();
      console.log(`docs/screenshots/${shot.name}-${theme}.png`);
    }
  }
  await browser.close();
}

// Set the exit code rather than letting the error escape: an uncaught error
// while sockets are open trips a libuv assertion on Windows.
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

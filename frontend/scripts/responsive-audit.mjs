#!/usr/bin/env node
/**
 * Responsive audit: opens every screen and dialog at 360-1536px and reports
 * horizontal overflow and tap targets under 40px (below 1024px). Exits 1 on
 * any finding. Set AUDIT_SCREENSHOTS=<dir> to also save screenshots.
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run audit:responsive --workspace frontend
 */
import { mkdir } from 'node:fs/promises';
import { BASE_URL, accounts, launch, openPage, sessionFor } from './browser.mjs';

const WIDTHS = [360, 390, 768, 1024, 1280, 1536];
const THEME = process.env.AUDIT_THEME ?? 'dark';
const SHOTS = process.env.AUDIT_SCREENSHOTS;

/** Runs in the page: returns human-readable findings. */
function findIssues(width) {
  const issues = [];
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth + 1) {
    issues.push(`page scrolls sideways (${root.scrollWidth}px wide)`);
  }
  if (width < 1024) {
    const small = [...document.querySelectorAll('button, a[href], input, select')]
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      // 1px boxes are visually hidden (sr-only) controls, e.g. the skip link.
      .filter(({ box }) => box.width > 1 && box.height > 1 && (box.width < 40 || box.height < 40))
      .map(({ element, box }) => {
        const label = element.getAttribute('aria-label') || element.textContent.trim();
        return `"${label.slice(0, 30)}" ${Math.round(box.width)}x${Math.round(box.height)}`;
      });
    if (small.length) issues.push(`small tap targets: ${[...new Set(small)].join(', ')}`);
  }
  return issues;
}

async function main() {
  const user = await sessionFor(accounts.user);
  const admin = await sessionFor(accounts.admin);

  const screens = {
    login: { path: '/login' },
    register: { path: '/register' },
    events: { path: '/', session: user },
    filters: {
      path: '/',
      session: user,
      act: async (page) => {
        const toggle = page.getByRole('button', { name: /^filters/i });
        if (await toggle.isVisible()) await toggle.click();
      },
    },
    'no-match': {
      path: '/',
      session: user,
      act: async (page) => {
        await page.getByLabel('Search', { exact: true }).fill('zzzz-no-such-event');
        await page.getByRole('button', { name: 'Search', exact: true }).click();
        await page.getByText(/no events match/i).waitFor();
      },
    },
    'load-error': {
      path: '/',
      session: user,
      route: [
        '**/api/events',
        (route) =>
          route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({
              error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
            }),
          }),
      ],
    },
    booking: {
      path: '/',
      session: user,
      act: (page) => page.getByRole('button', { name: 'Book tickets' }).first().click(),
    },
    'my-bookings': { path: '/bookings', session: user },
    admin: { path: '/admin', session: admin },
    'new-event': {
      path: '/admin',
      session: admin,
      act: (page) => page.getByRole('button', { name: /new event/i }).click(),
    },
    'not-found': { path: '/no-such-page' },
  };

  if (SHOTS) await mkdir(SHOTS, { recursive: true });
  const browser = await launch();
  const findings = [];
  for (const [name, screen] of Object.entries(screens)) {
    for (const width of WIDTHS) {
      const viewport = { width, height: width < 768 ? 800 : 900 };
      const { context, page } = await openPage(browser, { ...screen, theme: THEME, viewport });
      if (screen.route) await page.route(...screen.route);
      await page.goto(BASE_URL + screen.path, { waitUntil: 'networkidle' });
      if (screen.act) await screen.act(page);
      await page.waitForTimeout(300);
      for (const issue of await page.evaluate(findIssues, width))
        findings.push(`${name} @ ${width}px: ${issue}`);
      if (SHOTS)
        await page.screenshot({ path: `${SHOTS}/${name}-${width}-${THEME}.png`, fullPage: true });
      await context.close();
    }
  }
  await browser.close();

  if (findings.length) {
    console.log(findings.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(
      `No issues across ${Object.keys(screens).length} screens at ${WIDTHS.join(', ')}px.`,
    );
  }
}

// Set the exit code rather than letting the error escape: an uncaught error
// while sockets are open trips a libuv assertion on Windows.
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

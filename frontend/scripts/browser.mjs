/**
 * Shared setup for the screenshot and audit scripts. Uses playwright-core
 * with an installed Chrome (or Edge via BROWSER_CHANNEL=msedge), so no
 * browser download is needed.
 */
import { chromium } from 'playwright-core';

export const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
const API_URL = (process.env.API_URL ?? BASE_URL).replace(/\/+$/, '');

export const accounts = {
  user: {
    email: process.env.DEMO_USER_EMAIL ?? 'riya@encore.test',
    password: process.env.DEMO_USER_PASSWORD ?? 'riya-pass-123',
  },
  admin: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
};

export function launch() {
  return chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' });
}

/** Logs in through the API and returns the session the app keeps in localStorage. */
export async function sessionFor({ email, password }) {
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD for admin pages.');
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Login failed for ${email}: ${await response.text()}`);
  return response.json();
}

/** A browser context already signed in (or not) with a fixed theme. */
export async function openPage(browser, { session = null, theme, viewport }) {
  const context = await browser.newContext({ viewport, colorScheme: theme });
  await context.addInitScript(
    ([storedSession, storedTheme]) => {
      if (storedSession) localStorage.setItem('session', JSON.stringify(storedSession));
      localStorage.setItem('theme', storedTheme);
    },
    [session, theme],
  );
  return { context, page: await context.newPage() };
}

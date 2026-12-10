import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// Register jest-dom on this ESM `expect` explicitly. The package's own
// "/vitest" entry require()s vitest, which intermittently extended a
// different instance and left matchers like toBeInTheDocument missing.
expect.extend(matchers);

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = '';
});

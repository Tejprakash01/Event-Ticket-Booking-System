/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  // Load .env.test before any module reads process.env.
  setupFiles: ['<rootDir>/tests/setup/loadEnv.ts'],
  // Apply migrations to the test database once per run.
  globalSetup: '<rootDir>/tests/setup/globalSetup.ts',
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/generated/**'],
  coverageReporters: ['text', 'text-summary', 'html', 'json-summary'],
};

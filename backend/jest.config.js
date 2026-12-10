/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  // Load .env.test before any module reads process.env.
  setupFiles: ['<rootDir>/tests/setup/loadEnv.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts'],
  coverageReporters: ['text', 'text-summary', 'html', 'json-summary'],
};

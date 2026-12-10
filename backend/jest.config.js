/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  // Prisma's generated TypeScript imports siblings as './x.js'; resolve them to the .ts sources.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  // Load .env.test before any module reads process.env.
  setupFiles: ['<rootDir>/tests/setup/loadEnv.ts'],
  // Apply migrations to the test database once per run.
  globalSetup: '<rootDir>/tests/setup/globalSetup.ts',
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/scripts/**', '!src/generated/**'],
  coverageReporters: ['text', 'text-summary', 'html', 'json-summary'],
};

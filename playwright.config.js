const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  fullyParallel: true,
  workers: 3,
  timeout: 15_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  projects: [
    { name: 'browser', testDir: 'test/browser' },
    // The real site can be slow or briefly unavailable.
    {
      name: 'live',
      testDir: 'test/live',
      timeout: 45_000,
      retries: 2,
      expect: { timeout: 20_000 },
    },
  ],
});

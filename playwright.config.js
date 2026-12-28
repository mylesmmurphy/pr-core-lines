const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'test/browser',
  fullyParallel: true,
  workers: 3,
  timeout: 15_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
});

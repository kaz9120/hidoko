import { defineConfig } from "@playwright/test";

const isCI = Boolean(process.env.CI);

export default defineConfig({
	testDir: ".",
	outputDir: "../test-results",
	fullyParallel: true,
	forbidOnly: isCI,
	// たまに落ちる検査を、やり直しで隠さない
	retries: 0,
	reporter: isCI ? [["github"], ["list"]] : "list",
	use: {
		locale: "ja-JP",
		timezoneId: "Asia/Tokyo",
		viewport: { width: 390, height: 844 },
		screenshot: "only-on-failure",
		// 入っている Chromium を使うとき
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
	},
	webServer: {
		command: "bun serve.ts",
		wait: { stdout: /^ready$/m },
		gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
		timeout: 120_000,
	},
});

import { defineConfig } from "vitest/config";

// The web app's tests, next to the file they test. Their own config, so the app's Vite plugins (the router
// generator, Sentry) don't run for tests.
// - `*.test.ts`: pure logic (formatting, parsing, maths), in Node.
// - `*.test.tsx`: components, rendered in a simulated DOM (happy-dom) with the API faked (src/testing/), driven as a
//   person would with Testing Library. What needs a real browser (layout, scrolling, media, a journey across pages
//   and the real server) is proved in e2e/.
export default defineConfig({
	test: {
		projects: [
			{
				test: {
					name: "unit",
					include: ["src/**/*.test.ts"],
					environment: "node",
				},
			},
			{
				test: {
					name: "component",
					include: ["src/**/*.test.tsx"],
					environment: "happy-dom",
					setupFiles: ["src/testing/setup.ts"],
				},
			},
		],
	},
});

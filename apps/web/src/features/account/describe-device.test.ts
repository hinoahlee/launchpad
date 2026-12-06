import { describe, expect, it } from "vitest";
import { describeDevice } from "./describe-device.ts";

describe("describeDevice", () => {
	it.each([
		[
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
			"Chrome on macOS",
		],
		// Edge's header also names Chrome and Safari.
		[
			"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
			"Edge on Windows",
		],
		[
			"Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
			"Firefox on Android",
		],
		[
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
			"Safari on iPhone",
		],
		[
			"Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
			"Safari on iPad",
		],
		[
			"Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
			"Firefox on Linux",
		],
	])("%s", (userAgent, text) => {
		expect(describeDevice(userAgent)).toBe(text);
	});

	it("names what it can when only the browser or only the system is known", () => {
		expect(describeDevice("Mozilla/5.0 (X11; Linux x86_64)")).toBe("Linux");
		expect(describeDevice("SomeBot Chrome/1.0")).toBe("Chrome");
	});

	it.each([null, "", "curl/8.5.0"])("%j is an unknown device", (userAgent) => {
		expect(describeDevice(userAgent)).toBe("Unknown device");
	});
});

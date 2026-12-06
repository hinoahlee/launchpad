import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { safeRedirectPath } from "#lib/redirect-path.ts";

// safeRedirectPath resolves against the page's origin.
beforeAll(() => {
	vi.stubGlobal("window", { location: { origin: "https://launchpad.test" } });
});
afterAll(() => {
	vi.unstubAllGlobals();
});

describe("safeRedirectPath", () => {
	it("keeps a path on this site, with its search and hash", () => {
		expect(safeRedirectPath("/account")).toBe("/account");
		expect(safeRedirectPath("/privacy?x=1#y")).toBe("/privacy?x=1#y");
		expect(safeRedirectPath("/account?billing=success")).toBe(
			"/account?billing=success",
		);
	});

	it("resolves dot segments that stay on this site", () => {
		expect(safeRedirectPath("/a/../account")).toBe("/account");
	});

	it.each([
		"//evil.example",
		"/\\evil.example",
		"https://evil.example",
		"javascript:alert(1)",
		// Browsers strip the tab, which would make it `//evil.example`.
		"/\t/evil.example",
		"/ /evil",
		// A backslash or control character further in, on a path that would otherwise be fine.
		"/account\\x",
		"/account\nx",
		"/account\u0000x",
		"/account\u007fx",
		// Dot segments that URL parsing normalises to `//evil.example` (`%2e` counts as a dot).
		"/..//evil.example",
		"/.//evil.example",
		"/%2e%2e//evil.example",
		"/a/..//evil.example",
	])("refuses %j", (value) => {
		expect(safeRedirectPath(value)).toBeUndefined();
	});

	it.each([
		["a relative path", "account"],
		["an empty string", ""],
		["a number", 42],
		["undefined", undefined],
		["an array", ["/account"]],
	])("refuses %s", (_name, value) => {
		expect(safeRedirectPath(value)).toBeUndefined();
	});
});

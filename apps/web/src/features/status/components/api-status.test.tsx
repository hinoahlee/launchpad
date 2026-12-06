import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi, refusal } from "#testing/fake-api.ts";
import { renderInApp } from "#testing/render.tsx";
import { ApiStatus } from "./api-status.tsx";

type Answer = Parameters<ReturnType<typeof fakeApi>["on"]>[2];

const SHA = "abc1234def5678900112233445566778899aabbc";
const healthy: Answer = { status: 200, json: { status: "ok" } };
const build: Answer = { status: 200, json: { sha: SHA } };

function renderStatus(health: Answer, version: Answer) {
	const api = fakeApi()
		.on("GET", "/health", health)
		.on("GET", "/version", version);
	const view = renderInApp(<ApiStatus />);
	const status = () =>
		view.container
			.querySelector<HTMLElement>('[aria-live="polite"]')
			?.textContent?.trim();
	return { ...view, api, status };
}

describe("ApiStatus", () => {
	it("says Checking… while health is loading", () => {
		const { status } = renderStatus(healthy, build);
		expect(status()).toBe("Checking…");
	});

	it("says OK with the build's first 7 characters when healthy", async () => {
		const { status } = renderStatus(healthy, build);
		await vi.waitFor(() => expect(status()).toBe("OK · build abc1234"));
	});

	it("says Unreachable when health fails", async () => {
		const { status } = renderStatus(
			refusal(503, "unavailable"),
			refusal(503, "unavailable"),
		);
		await vi.waitFor(() => expect(status()).toBe("Unreachable"));
	});

	it("Check again asks the API again", async () => {
		const { user, api, status } = renderStatus(healthy, build);
		await vi.waitFor(() => expect(status()).toBe("OK · build abc1234"));
		await user.click(screen.getByRole("button", { name: "Check again" }));
		await vi.waitFor(() =>
			expect(
				api.requests("GET").filter((r) => r.path === "/health"),
			).toHaveLength(2),
		);
	});
});

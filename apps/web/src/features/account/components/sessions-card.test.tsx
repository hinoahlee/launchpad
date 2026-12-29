import type { AccountSession } from "@launchpad/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi, refusal } from "#testing/fake-api.ts";
import { renderInApp } from "#testing/render.tsx";
import { SessionsCard } from "./sessions-card.tsx";

const SESSIONS = "/account/sessions";
const PHONE_ID = "22222222-2222-4222-8222-222222222222";

const thisDevice: AccountSession = {
	id: "11111111-1111-4111-8111-111111111111",
	createdAt: "2025-03-14T12:00:00.000Z",
	lastActiveAt: "2026-11-20T12:00:00.000Z",
	userAgent:
		"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
	ipAddress: "203.0.113.5",
	current: true,
};
const phone: AccountSession = {
	id: PHONE_ID,
	createdAt: "2024-06-15T12:00:00.000Z",
	lastActiveAt: "2025-09-15T12:00:00.000Z",
	userAgent:
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
	ipAddress: null,
	current: false,
};

// The phone leaves the list once the test signs it out.
function renderCard() {
	const api = fakeApi();
	let phoneSignedOut = false;
	api.on("GET", SESSIONS, () => ({
		status: 200,
		json: { sessions: phoneSignedOut ? [thisDevice] : [thisDevice, phone] },
	}));
	const view = renderInApp(<SessionsCard />);
	const signOutPhone = () => {
		phoneSignedOut = true;
	};
	return { ...view, api, signOutPhone };
}

const rowOf = async (device: string) =>
	(await screen.findByText(device)).closest("li") as HTMLElement;

describe("SessionsCard", () => {
	it("lists each device; the current one says This device and has no Sign out", async () => {
		renderCard();
		const mac = await rowOf("Chrome on macOS");
		const iphone = await rowOf("Safari on iPhone");
		expect(within(mac).getByText("This device")).toBeTruthy();
		expect(within(mac).queryByRole("button")).toBeNull();
		expect(
			within(iphone).getByRole("button", { name: "Sign out" }),
		).toBeTruthy();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("signing out another device sends DELETE and the list reloads without it", async () => {
		const { user, api, signOutPhone } = renderCard();
		api.on("DELETE", `${SESSIONS}/${PHONE_ID}`, () => {
			signOutPhone();
			return { status: 204 };
		});
		const iphone = await rowOf("Safari on iPhone");
		await user.click(within(iphone).getByRole("button", { name: "Sign out" }));

		await vi.waitFor(() =>
			expect(screen.queryByText("Safari on iPhone")).toBeNull(),
		);
		expect(api.requests("DELETE").map((r) => r.path)).toEqual([
			`${SESSIONS}/${PHONE_ID}`,
		]);
		expect(screen.getByText("Chrome on macOS")).toBeTruthy();
	});

	it("a list that couldn't be loaded says so as an alert", async () => {
		fakeApi().on("GET", SESSIONS, refusal(500, "internal_error"));
		renderInApp(<SessionsCard />);
		expect((await screen.findByRole("alert")).textContent).toContain(
			"We couldn't load your devices. Refresh to try again.",
		);
		expect(screen.queryByRole("listitem")).toBeNull();
	});

	it("a device that couldn't be signed out says so as an alert and stays listed", async () => {
		const { user, api } = renderCard();
		api.on("DELETE", `${SESSIONS}/${PHONE_ID}`, refusal(500, "internal_error"));
		const iphone = await rowOf("Safari on iPhone");
		await user.click(within(iphone).getByRole("button", { name: "Sign out" }));

		expect((await screen.findByRole("alert")).textContent).toContain(
			"That device couldn't be signed out. Please try again.",
		);
		expect(screen.getByText("Safari on iPhone")).toBeTruthy();
	});
});

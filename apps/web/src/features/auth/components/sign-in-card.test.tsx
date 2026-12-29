import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi, refusal } from "#testing/fake-api.ts";
import { renderInApp } from "#testing/render.tsx";
import { SignInCard } from "./sign-in-card.tsx";

async function renderCard({
	google = false,
	callbackError = undefined as string | undefined,
} = {}) {
	const api = fakeApi().on("GET", "/sign-in-methods", {
		status: 200,
		json: { google },
	});
	const view = renderInApp(
		<SignInCard redirectTo="/account" callbackError={callbackError} />,
	);
	// Wait for the server's answer, so a missing Google button means "not offered", not "not loaded yet".
	await waitFor(() =>
		expect(view.queryClient.getQueryState(["sign-in-methods"])?.status).toBe(
			"success",
		),
	);
	return { ...view, api };
}

describe("SignInCard", () => {
	it("is titled Sign in and offers an Email field with Email me a code", async () => {
		await renderCard();
		expect(
			screen.getByRole("heading", { level: 1, name: "Sign in" }),
		).toBeTruthy();
		expect(screen.getByLabelText("Email")).toBeTruthy();
		expect(
			screen.getByRole("button", { name: "Email me a code" }),
		).toBeTruthy();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("has no Google button when the server doesn't offer it", async () => {
		await renderCard({ google: false });
		expect(
			screen.queryByRole("button", { name: "Continue with Google" }),
		).toBeNull();
	});

	it("starting Google sign-in sends where to return, and a refusal shows as an alert", async () => {
		const { user, api } = await renderCard({ google: true });
		api.on("POST", "/auth/sign-in/social", refusal(429, "rate_limited"));
		await user.click(
			screen.getByRole("button", { name: "Continue with Google" }),
		);

		expect((await screen.findByRole("alert")).textContent).toContain(
			"Too many sign-in attempts. Wait a minute, then try again.",
		);
		expect(api.requests("POST").map((r) => r.json)).toEqual([
			{
				provider: "google",
				callbackURL: "/account",
				errorCallbackURL: "/sign-in?redirect=%2Faccount",
			},
		]);
	});

	it("a callback error shows its message as an alert", async () => {
		await renderCard({ callbackError: "access_denied" });
		expect(screen.getByRole("alert").textContent).toContain(
			"Sign-in was cancelled. Try again when you're ready.",
		);
	});

	it("an unknown callback error shows the generic message", async () => {
		await renderCard({ callbackError: "constructor" });
		expect(screen.getByRole("alert").textContent).toContain(
			"Something went wrong while signing in. Please try again.",
		);
	});
});

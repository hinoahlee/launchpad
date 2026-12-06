import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi, refusal } from "#testing/fake-api.ts";
import { renderInApp } from "#testing/render.tsx";
import { DeleteAccountCard } from "./delete-account-card.tsx";

const DELETE_USER = "/auth/delete-user";

async function openConfirm() {
	const api = fakeApi();
	const onDeleted = vi.fn(async () => {});
	const onSignInAgain = vi.fn();
	const view = renderInApp(
		<DeleteAccountCard onDeleted={onDeleted} onSignInAgain={onSignInAgain} />,
	);
	await view.user.click(screen.getByRole("button", { name: "Delete account" }));
	const dialog = () => within(screen.getByRole("alertdialog"));
	const confirm = () =>
		view.user.click(dialog().getByRole("button", { name: "Delete account" }));
	return { ...view, api, onDeleted, onSignInAgain, dialog, confirm };
}

describe("DeleteAccountCard", () => {
	it("confirming deletes the account and hands over", async () => {
		const { api, onDeleted, dialog, confirm } = await openConfirm();
		api.on("POST", DELETE_USER, {
			status: 200,
			json: { success: true, message: "User deleted" },
		});
		expect(dialog().getByText("Delete your account?")).toBeTruthy();
		await confirm();

		await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
		expect(api.requests("POST").map((r) => r.path)).toEqual([DELETE_USER]);
	});

	it("after an old sign-in, asks to sign in again first", async () => {
		const { user, api, onDeleted, onSignInAgain, dialog, confirm } =
			await openConfirm();
		api.on("POST", DELETE_USER, {
			status: 403,
			json: { code: "SESSION_EXPIRED", message: "Session expired" },
		});
		await confirm();

		expect(await dialog().findByText("Sign in again first")).toBeTruthy();
		await user.click(dialog().getByRole("button", { name: "Sign in again" }));
		expect(onSignInAgain).toHaveBeenCalledOnce();
		expect(onDeleted).not.toHaveBeenCalled();
	});

	it("any other failure says so as an alert and lets you try again", async () => {
		const { api, onDeleted, dialog, confirm } = await openConfirm();
		api.on("POST", DELETE_USER, refusal(500, "internal_error"));
		await confirm();

		expect((await dialog().findByRole("alert")).textContent).toContain(
			"Your account couldn't be deleted. Please try again.",
		);
		expect(
			dialog().getByRole("button", { name: "Delete account" }),
		).toHaveProperty("disabled", false);
		expect(onDeleted).not.toHaveBeenCalled();
	});
});

import { describe, expect, it } from "vitest";
import { signInErrorMessage } from "./sign-in-error.ts";

describe("signInErrorMessage", () => {
	it.each([
		["access_denied", "Sign-in was cancelled. Try again when you're ready."],
		["state_mismatch", "That sign-in link expired. Please try again."],
		["state_not_found", "That sign-in link expired. Please try again."],
		[
			"please_restart_the_process",
			"That sign-in link expired. Please try again.",
		],
		[
			"email_not_verified",
			"Google hasn't verified this account's email address, so we can't sign you in with it.",
		],
		[
			"email_not_found",
			"Google didn't share an email address for this account.",
		],
		[
			"account_already_linked_to_different_user",
			"This Google account is already linked to a different user.",
		],
		[
			"unable_to_link_account",
			"We couldn't link this Google account to your existing account.",
		],
	])("%s", (code, message) => {
		expect(signInErrorMessage(code)).toBe(message);
	});

	// Names every object has, which must not read as known codes.
	it.each([
		"something_new",
		"",
		"constructor",
		"toString",
		"__proto__",
		"hasOwnProperty",
	])("an unknown code %j is the generic message", (code) => {
		expect(signInErrorMessage(code)).toBe(
			"Something went wrong while signing in. Please try again.",
		);
	});
});

import { describe, expect, it } from "vitest";
import { USER_NAME_MAX } from "./constants.ts";
import { newUserFields } from "./new-user.ts";

describe("newUserFields", () => {
	it("an email-code sign-up keeps no name or image", () => {
		expect(
			newUserFields(
				{ name: "Maya", image: "https://evil.example/a.png" },
				"/sign-in/email-otp",
			),
		).toEqual({ name: "", image: null });
	});

	it("an unknown path keeps no name or image (fails closed)", () => {
		expect(newUserFields({ name: "Maya", image: "x" }, undefined)).toEqual({
			name: "",
			image: null,
		});
	});

	it("Google's callback keeps the name and picture, without invisible characters", () => {
		expect(
			newUserFields(
				{
					name: "  Ma​ya‮ Rivera ",
					image: "https://lh3.googleusercontent.com/a/x",
				},
				"/callback/:id",
			),
		).toEqual({
			name: "Maya Rivera",
			image: "https://lh3.googleusercontent.com/a/x",
		});
	});

	it(`Google's name is cut to ${USER_NAME_MAX} characters`, () => {
		const { name } = newUserFields(
			{ name: "x".repeat(200), image: null },
			"/callback/:id",
		);
		expect(name).toHaveLength(USER_NAME_MAX);
	});
});

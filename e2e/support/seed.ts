import type { Page } from "@playwright/test";
import { type Plan, sentSignInCode, setPlan } from "./database.ts";
import { expect, test } from "./fixtures.ts";
import { clientHeaders, newEmail } from "./sign-in.ts";

// Setup through the API instead of the UI. Every test that is not about signing in starts here, so it doesn't
// spend seconds typing a code; auth.spec.ts (and steps that are about the sign-in page) still go through the UI.
// `page.request` shares the page's cookies, so a sign-in here signs the page in too.

// Better Auth checks a cookie-carrying POST's Origin against the app's own.
function authHeaders(page: Page) {
	const origin = test.info().project.use.baseURL;
	if (!origin) throw new Error("the Playwright project has no baseURL");
	return { ...clientHeaders(page.context()), origin };
}

export type Person = { email: string; organizationId: string };

// Signs `page` in with an email code (a new address unless one is given), as the sign-in page would. `plan` puts
// their organization on that plan (Free, the default, needs nothing).
export async function seedSignIn(
	page: Page,
	email = newEmail(),
	{ plan }: { plan?: Plan } = {},
): Promise<Person> {
	const sent = await page.request.post(
		"/api/auth/email-otp/send-verification-otp",
		{ data: { email, type: "sign-in" }, headers: authHeaders(page) },
	);
	expect(sent.status(), "sending the sign-in code").toBe(200);
	const signedIn = await page.request.post("/api/auth/sign-in/email-otp", {
		data: { email, otp: await sentSignInCode(email) },
		headers: authHeaders(page),
	});
	expect(signedIn.status(), "signing in with the code").toBe(200);
	const session = await page.request.get("/api/auth/get-session", {
		headers: clientHeaders(page.context()),
	});
	const organizationId = (await session.json())?.session
		?.activeOrganizationId as string | undefined;
	if (!organizationId) throw new Error(`${email} has no active organization`);
	if (plan) await setPlan(email, plan);
	return { email, organizationId };
}

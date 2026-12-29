import { randomInt, randomUUID } from "node:crypto";
import {
	type BrowserContext,
	expect,
	type Page,
	type Route,
} from "@playwright/test";
import { type Plan, sentSignInCode, setPlan } from "./database.ts";

// Sent as X-Forwarded-For (the e2e server trusts one hop): each test gets its own per-IP sign-in budget.
export const clientIp = () =>
	`10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

// One client IP per browser context. Its pages get it from a route (`routeClientIp`); calls through
// `context.request` / `page.request` don't go through routes, so they send `clientHeaders(context)` themselves.
// Without it they all come from 127.0.0.1 and share one per-IP rate limit across every worker (429s).
const contextIps = new WeakMap<BrowserContext, string>();
function clientIpOf(context: BrowserContext) {
	let ip = contextIps.get(context);
	if (!ip) {
		ip = clientIp();
		contextIps.set(context, ip);
	}
	return ip;
}
export const clientHeaders = (context: BrowserContext) => ({
	"x-forwarded-for": clientIpOf(context),
});

// `route.fetch` from a page route: that route runs instead of the context's, so the client IP is added here.
// A page route that lets the request through calls `route.fallback()` (which reaches the context's route), never
// `route.continue()` (which skips it).
export function fetchAsClient(
	route: Route,
	options: { url?: string; method?: string } = {},
) {
	const request = route.request();
	return route.fetch({
		...options,
		headers: {
			...request.headers(),
			...clientHeaders(request.frame().page().context()),
		},
	});
}

// Sends the context's client IP with its pages' requests, only to our origin: the bucket's CORS refuses the header.
export async function routeClientIp(context: BrowserContext, baseURL: string) {
	const ip = clientIpOf(context);
	await context.route(`${baseURL}/**`, (route) =>
		route.continue({
			headers: { ...route.request().headers(), "x-forwarded-for": ip },
		}),
	);
	return ip;
}

// A fresh address per test, so tests never share a user.
export const newEmail = () => `e2e-${randomUUID()}@example.com`;

// On a page already showing the sign-in card. No worker runs in e2e: the code is read from the queued job.
// `plan` puts the person's organization on that plan once signed in (Free, the default, needs nothing).
export async function signInWithCode(
	page: Page,
	email: string,
	{ plan }: { plan?: Plan } = {},
) {
	await page.getByLabel("Email").fill(email);
	await page.getByRole("button", { name: "Email me a code" }).click();
	await expect(
		page.getByText(`We sent a 6-digit code to ${email}`),
	).toBeVisible();
	await page.getByLabel("Code").fill(await sentSignInCode(email));
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	if (plan) await setPlan(email, plan);
}

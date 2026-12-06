import { createDb } from "@launchpad/db";

// Its own database: not your dev data, and not launchpad_test (which `pnpm test` wipes, maybe concurrently).
// compose.dev.yml's Postgres by default; E2E_DATABASE_URL points it elsewhere (another port, a CI container).
export const E2E_DATABASE_URL =
	process.env.E2E_DATABASE_URL ??
	"postgres://launchpad:launchpad@localhost:5433/launchpad_e2e";

// Read from the queued send_email job (no worker runs in e2e). Polls: the click queues it asynchronously.
export async function sentSignInCode(email: string): Promise<string> {
	const db = createDb(E2E_DATABASE_URL);
	try {
		for (let tries = 0; tries < 50; tries++) {
			const [job] = await db.$client<{ code: string }[]>`
				select payload->'props'->>'code' as code from jobs
				where type = 'send_email' and payload->>'template' = 'sign-in-code' and payload->>'to' = ${email}
				order by created_at desc limit 1`;
			if (job) return job.code;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		throw new Error(`no sign-in code was queued for ${email}`);
	} finally {
		await db.$client.end();
	}
}

// Pretends every session of `email` started `minutes` ago (actions that need a recent sign-in refuse them).
export async function ageSessions(email: string, minutes: number) {
	const db = createDb(E2E_DATABASE_URL);
	try {
		await db.$client`
			update sessions set created_at = now() - make_interval(mins => ${minutes})
			where user_id = (select id from users where email = ${email})`;
	} finally {
		await db.$client.end();
	}
}

export type Plan = "free" | "pro";

// Puts the organization of `email` (one per person) on `plan`. E2E runs without Stripe: Pro is an active
// subscription row, Free a canceled one. Polls: right after a first sign-in the organization may not exist yet.
export async function setPlan(email: string, plan: Plan) {
	const db = createDb(E2E_DATABASE_URL);
	try {
		const status = plan === "pro" ? "active" : "canceled";
		for (let tries = 0; tries < 50; tries++) {
			const updated = await db.$client`
				insert into billing_subscriptions (organization_id, stripe_subscription_id, status, price_id,
					current_period_end, cancel_at_period_end)
				select m.organization_id, 'sub_' || replace(m.organization_id::text, '-', ''), ${status}, 'price_e2e',
					now() + interval '30 days', false
				from members m join users u on u.id = m.user_id
				where u.email = ${email}
				on conflict (organization_id) do update set status = excluded.status, updated_at = now()`;
			if (updated.count > 0) return;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		throw new Error(`${email} has no organization`);
	} finally {
		await db.$client.end();
	}
}

// Whether an account exists for `email`.
export async function userExists(email: string): Promise<boolean> {
	const db = createDb(E2E_DATABASE_URL);
	try {
		const rows = await db.$client`select 1 from users where email = ${email}`;
		return rows.length > 0;
	} finally {
		await db.$client.end();
	}
}

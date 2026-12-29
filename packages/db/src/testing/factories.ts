import type { Database, Transaction } from "../client.ts";
import {
	type BillingSubscription,
	billingSubscriptions,
} from "../schema/billing.ts";
import { type NewUser, type User, users } from "../schema/users.ts";

// An active subscription (Pro, as a webhook leaves it after Checkout) for the organization, with a unique Stripe
// id. Override `status` for other states.
let subscriptionSequence = 0;
export async function insertSubscription(
	db: Database | Transaction,
	organizationId: string,
	overrides: Partial<typeof billingSubscriptions.$inferInsert> = {},
): Promise<BillingSubscription> {
	subscriptionSequence += 1;
	const [subscription] = await db
		.insert(billingSubscriptions)
		.values({
			organizationId,
			stripeSubscriptionId: `sub_test_${subscriptionSequence}`,
			status: "active",
			priceId: "price_test",
			currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
			cancelAtPeriodEnd: false,
			...overrides,
		})
		.returning();
	if (!subscription) throw new Error("insert returned no row");
	return subscription;
}

// A valid user with unique defaults: pass only the fields the test is about.
let sequence = 0;
export async function insertUser(
	db: Database | Transaction,
	overrides: Partial<NewUser> = {},
): Promise<User> {
	sequence += 1;
	const [user] = await db
		.insert(users)
		.values({
			email: `user${sequence}@example.test`,
			name: `User ${sequence}`,
			...overrides,
		})
		.returning();
	if (!user) throw new Error("insert returned no row");
	return user;
}

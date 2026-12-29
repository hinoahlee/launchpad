import { USER_NAME_MAX } from "./constants.ts";

// Better Auth fills a new user's name and image from the request that creates it, and the email-code sign-in takes
// them from the client's body. Only the OAuth callback's come from the provider (Google), so only those are kept;
// any other path, including one Better Auth adds later, stores none.
const PROVIDER_CALLBACK = "/callback/:id";

export function newUserFields(
	incoming: { name: string; image?: string | null | undefined },
	path: string | undefined,
): { name: string; image: string | null } {
	if (path !== PROVIDER_CALLBACK) return { name: "", image: null };
	// No control or format characters (RTL overrides, zero-width), at most USER_NAME_MAX.
	const name = incoming.name
		.replace(/[\p{Cc}\p{Cf}]/gu, "")
		.trim()
		.slice(0, USER_NAME_MAX)
		.trim();
	return { name, image: incoming.image ?? null };
}

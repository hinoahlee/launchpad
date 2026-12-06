import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { sessionQuery } from "#features/auth/api.ts";
import { SignInCard } from "#features/auth/components/sign-in-card.tsx";
import { safeRedirectPath } from "#lib/redirect-path.ts";
import { pageTitle } from "#lib/site/utils.ts";

const text = z.string().optional().catch(undefined);

// `redirect`: where to go after signing in, once safeRedirectPath has checked it.
export const Route = createFileRoute("/sign-in")({
	validateSearch: z.object({
		error: z.string().optional(),
		redirect: text,
	}),
	component: SignIn,
});

function SignIn() {
	const { error, redirect: redirectParam } = Route.useSearch();
	const redirect = safeRedirectPath(redirectParam) ?? "/";
	const session = useQuery(sessionQuery);

	const router = useRouter();
	const signedIn = Boolean(session.data);

	// Signed in (just now, or already): on to where they were going.
	useEffect(() => {
		if (signedIn) router.history.replace(redirect);
	}, [signedIn, redirect, router]);
	if (signedIn) return null;

	return (
		<div className="flex flex-col items-center pt-4 sm:pt-10">
			<title>{pageTitle("Sign in")}</title>
			<SignInCard callbackError={error} redirectTo={redirect} />
		</div>
	);
}

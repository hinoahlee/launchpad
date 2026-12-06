import { vi } from "vitest";

// The API as a component test sees it: `fetch` answers from the test, so a component's requests and the server's
// answers (a refusal, a failure, data) are set per test. Any request the test didn't answer fails the test, so
// nothing reaches the network or passes by accident.

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type Answer = { status: number; json?: unknown };
type Request = { method: Method; path: string; json: unknown };
type Route = {
	method: Method;
	path: string | RegExp;
	answer: Answer | ((request: Request) => Answer);
};

export function fakeApi() {
	const routes: Route[] = [];
	const requests: Request[] = [];

	vi.stubGlobal(
		"fetch",
		async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(String(input), "http://localhost");
			const path = `${url.pathname.replace(/^\/api/, "")}${url.search}`;
			const method = (init.method ?? "GET").toUpperCase() as Method;
			const json =
				typeof init.body === "string" ? JSON.parse(init.body) : undefined;
			const request = { method, path, json };
			requests.push(request);
			// The last route that matches wins, so a test can change an answer partway through.
			const route = routes.findLast(
				(r) =>
					r.method === method &&
					(typeof r.path === "string" ? r.path === path : r.path.test(path)),
			);
			if (!route) throw new Error(`no answer for ${method} ${path}`);
			const answer =
				typeof route.answer === "function"
					? route.answer(request)
					: route.answer;
			return new Response(
				answer.json === undefined ? null : JSON.stringify(answer.json),
				{
					status: answer.status,
					headers: { "content-type": "application/json" },
				},
			);
		},
	);

	return {
		on(
			method: Method,
			path: string | RegExp,
			answer: Answer | ((request: Request) => Answer),
		) {
			routes.push({ method, path, answer });
			return this;
		},
		// Requests made, oldest first, optionally only one method.
		requests: (method?: Method) =>
			requests.filter((request) => !method || request.method === method),
	};
}

// An error answer as the API sends it: `{ error }` with its status.
export const refusal = (status: number, error: string): Answer => ({
	status,
	json: { error },
});

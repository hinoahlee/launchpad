import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";

// Renders a component as the app does (React Query) and returns a user to drive it with. Queries don't retry, so a
// refused request shows at once; data a component reads from a query can be set first with `queryClient.setQueryData`.
export function renderInApp(
	ui: ReactElement,
	queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	}),
) {
	const user = userEvent.setup();
	const view = render(
		<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
	);
	return { ...view, user, queryClient };
}

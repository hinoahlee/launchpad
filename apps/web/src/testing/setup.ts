import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Each component test starts from an empty page with the real fetch and timers back.
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

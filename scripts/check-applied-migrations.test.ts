import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { onlyAppends, outOfOrder } from "./check-applied-migrations.ts";

const journal = (...whens: number[]) =>
	JSON.stringify({
		entries: whens.map((when, idx) => ({ idx, when, tag: `000${idx}_m` })),
	});

describe("onlyAppends", () => {
	test("allows appending to the journal, not rewriting or removing entries", () => {
		assert.equal(onlyAppends(journal(1), journal(1, 2)), true);
		assert.equal(onlyAppends(journal(1), journal(9)), false);
		assert.equal(onlyAppends(journal(1, 2), journal(1)), false);
	});
});

describe("outOfOrder", () => {
	test("accepts entries in time order", () => {
		assert.deepEqual(outOfOrder(journal(1, 2, 3)), []);
	});

	test("flags an entry not newer than the one before it", () => {
		assert.deepEqual(outOfOrder(journal(1, 3, 2)), ["0002_m"]);
		assert.deepEqual(outOfOrder(journal(1, 1)), ["0001_m"]);
	});
});

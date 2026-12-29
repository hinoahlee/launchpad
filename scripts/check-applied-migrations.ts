// `pnpm lint` runs this: a migration already on main may have run against a database, so it never changes.
// Compares the branch (committed and uncommitted) with origin/main.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const DIR = "packages/db/migrations/";
// The one file in DIR that may change, by appending entries.
const JOURNAL = `${DIR}meta/_journal.json`;

type Entry = { when: number; tag: string };
const entriesOf = (journal: string): Entry[] => JSON.parse(journal).entries;

// Drizzle's migrator runs only entries newer than the newest one a database has applied, so an entry older than
// the one before it (two branches generating migrations, merged in the other order) is skipped in production
// while a fresh test database still runs it. Returns the tags of such entries.
export function outOfOrder(journal: string): string[] {
	return entriesOf(journal)
		.filter((entry, i, all) => i > 0 && entry.when <= (all[i - 1]?.when ?? 0))
		.map((entry) => entry.tag);
}

export function onlyAppends(before: string, after: string): boolean {
	const next = entriesOf(after);
	return entriesOf(before).every(
		(entry, i) => JSON.stringify(entry) === JSON.stringify(next[i]),
	);
}

function fail(problem: string, files: string[], fix: string): never {
	console.error(`${problem}:\n  ${files.join("\n  ")}\n${fix}`);
	process.exit(1);
}

function main() {
	const git = (...args: string[]) =>
		execFileSync("git", args, {
			encoding: "utf8",
			maxBuffer: 64 * 1024 * 1024,
		});
	const journal = readFileSync(JOURNAL, "utf8");

	// Needs no origin/main, so it runs in a shallow CI checkout too.
	const late = outOfOrder(journal);
	if (late.length > 0) {
		fail(
			"Migrations older than the one before them (a database that ran the newer one would skip them)",
			late,
			"Delete each one's SQL, snapshot and journal entry, then run `pnpm db:generate` again on top of main.",
		);
	}

	let base: string;
	try {
		base = git("merge-base", "origin/main", "HEAD").trim();
	} catch {
		console.log("applied migrations: skipped (no origin/main to compare with)");
		return;
	}

	// Modified or deleted; a rename counts as a delete.
	const edited = git(
		...["diff", "--no-renames", "--name-only", "--diff-filter=MD", base],
		...["--", DIR],
	)
		.split("\n")
		.filter(Boolean)
		.filter(
			(file) =>
				file !== JOURNAL ||
				!onlyAppends(git("show", `${base}:${JOURNAL}`), journal),
		);
	if (edited.length > 0) {
		fail(
			"Migrations already on main were changed",
			edited,
			"Restore each with `git checkout origin/main -- <file>` and put the change in a new migration.",
		);
	}
	console.log("applied migrations ok");
}

if (import.meta.main) main();

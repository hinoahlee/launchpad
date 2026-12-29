import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { describe, expect, it } from "vitest";
import { createStorageDriver } from "#lib/storage/driver/create.ts";
import { loadConfig } from "./load.ts";

const read = (path: string) =>
	readFileSync(new URL(path, import.meta.url), "utf8");
const example = parseEnv(read("../../.env.example"));
const compose = read("../../../../compose.dev.yml");

// Every value of `name: value` in compose.dev.yml (the storage service and the init container both set them).
function composeValues(name: string): string[] {
	return [...compose.matchAll(new RegExp(`^\\s+${name}: (\\S+)$`, "gm"))].map(
		(match) => match[1] as string,
	);
}

describe(".env.example", () => {
	it("turns storage on with the local bucket from compose.dev.yml", () => {
		const config = loadConfig(example);
		expect(config).toMatchObject({
			S3_ENDPOINT: "http://localhost:9000",
			S3_BUCKET: "launchpad",
		});
		expect(createStorageDriver(config)?.origin).toBe("http://localhost:9000");
		expect(compose).toContain('"127.0.0.1:9000:9000"');
		expect(compose).toContain("--bucket launchpad");
	});

	it("has the keys and region compose.dev.yml gives the bucket", () => {
		const config = loadConfig(example);
		const expected = {
			S3_ACCESS_KEY_ID: ["RUSTFS_ACCESS_KEY", "AWS_ACCESS_KEY_ID"],
			S3_SECRET_ACCESS_KEY: ["RUSTFS_SECRET_KEY", "AWS_SECRET_ACCESS_KEY"],
			S3_REGION: ["RUSTFS_REGION", "AWS_DEFAULT_REGION"],
		} as const;
		for (const [setting, names] of Object.entries(expected)) {
			const values = names.flatMap(composeValues);
			expect(values, setting).toHaveLength(names.length);
			for (const value of values) {
				expect(value, setting).toBe(config[setting as keyof typeof expected]);
			}
		}
	});
});

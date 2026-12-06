// A path on this site, or nothing. Sign-in sends people to `redirect`, so anything another site could read is refused:
// "//evil.example" and "/\evil.example" are other sites to a browser, and browsers drop tabs and newlines from a URL
// before reading it, so "/\t/evil.example" is "//evil.example" too. Hence no whitespace, control character or
// backslash anywhere, and the parsed origin must still be ours.
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this refuses
const FORBIDDEN = /[\s\\\u0000-\u001f\u007f]/;

export function safeRedirectPath(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	if (!value.startsWith("/") || value.startsWith("//")) return undefined;
	if (FORBIDDEN.test(value)) return undefined;
	let url: URL;
	try {
		url = new URL(value, window.location.origin);
	} catch {
		return undefined;
	}
	if (url.origin !== window.location.origin) return undefined;
	// Parsing resolves dot segments: "/..//evil.example" comes back as "//evil.example", so check the result too.
	const path = url.pathname + url.search + url.hash;
	return path.startsWith("/") && !path.startsWith("//") ? path : undefined;
}

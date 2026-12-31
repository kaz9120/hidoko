import { describe, expect, test } from "bun:test";
import { isMeasuredCountry, isMeasuredHost } from "./analytics";

describe("isMeasuredHost", () => {
	test("本番の URL だけを計測する", () => {
		expect(isMeasuredHost("y-kaz.com")).toBe(true);
		expect(isMeasuredHost("snapcrop.y-kaz.com")).toBe(true);
		expect(isMeasuredHost("localhost")).toBe(false);
		expect(isMeasuredHost("hidoko-snapcrop.example.workers.dev")).toBe(false);
		expect(isMeasuredHost("not-y-kaz.com")).toBe(false);
	});
});

describe("isMeasuredCountry", () => {
	const trace = (loc: string) =>
		`fl=1\nip=192.0.2.1\nloc=${loc}\ntls=TLSv1.3\n`;

	test("同意が要る地域では計測しない", () => {
		expect(isMeasuredCountry(trace("JP"))).toBe(true);
		expect(isMeasuredCountry(trace("US"))).toBe(true);
		for (const country of ["DE", "NO", "GB", "CH", "RE"]) {
			expect(isMeasuredCountry(trace(country))).toBe(false);
		}
	});

	test("国が分からなければ計測しない", () => {
		// XX は不明、T1 は Tor
		for (const text of [trace("XX"), trace("T1"), "", "<!doctype html>"]) {
			expect(isMeasuredCountry(text)).toBe(false);
		}
	});
});

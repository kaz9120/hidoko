import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	DUMMY_PASSWORD_HASH,
	EXTERNAL_ONLY_PASSWORD_HASH,
	hashPassword,
	isAcceptablePassword,
	needsRehash,
	verifyPassword,
} from "../password";
import { scryptCost } from "./scrypt";

const PASSWORD = "correct horse 1";

beforeAll(() => {
	scryptCost.real = true;
});
afterAll(() => {
	scryptCost.real = false;
});

test("作ったハッシュで確かめられる", async () => {
	const current = await hashPassword(PASSWORD);
	expect(current).toStartWith("scrypt$32768$8$3$");
	expect(await verifyPassword(PASSWORD, current)).toBe(true);
	expect(await verifyPassword("wrong", current)).toBe(false);
	expect(needsRehash(current)).toBe(false);
	expect(await hashPassword(PASSWORD)).not.toBe(current);
});

// 本番の DB に残っている値の形。読めなくなると、その人はログインできなくなる。
test.each([
	[
		"いまの形",
		"scrypt$32768$8$3$AAECAwQFBgcICQoLDA0ODw$Y8zrYzMN5KEEfESxo7oIVLi59CMGef8FZZHMpZiOsU8",
		false,
	],
	[
		"p = 1 だった頃の @noble/hashes",
		"scrypt$32768$8$1$gcLrCX0e7MbhlsePmTEAug$Hko5JcnAG83xOYN37bHhNZbDhOtJhCmugLi8yF-d8VY",
		true,
	],
	[
		"PBKDF2 だった頃",
		"pbkdf2$100000$AAECAwQFBgcICQoLDA0ODw$ecl4blu17pBoxkrH63Kux00yUmxC0OKrKmdgPsjX0-A",
		true,
	],
])("%s の保存済みのハッシュも確かめられる", async (_name, stored, isOld) => {
	expect(await verifyPassword(PASSWORD, stored)).toBe(true);
	expect(await verifyPassword(`${PASSWORD} `, stored)).toBe(false);
	expect(needsRehash(stored)).toBe(isOld);
});

test.each([
	EXTERNAL_ONLY_PASSWORD_HASH,
	DUMMY_PASSWORD_HASH,
	"",
	"scrypt$32768$8$3$AAAA",
	"scrypt$3$8$1$AAAA$AAAA",
	"scrypt$x$8$1$AAAA$AAAA",
	"scrypt$32768$0$1$AAAA$AAAA",
	"pbkdf2$1$AAAA$AAAA",
	"pbkdf2$x$AAAA$AAAA",
	"pbkdf2$100000$AAAA",
])(
	"パスワードのない人の印や壊れた値（%s）は、何を入れても通さない",
	async (stored) => {
		expect(await verifyPassword("", stored)).toBe(false);
		expect(await verifyPassword(stored, stored)).toBe(false);
		expect(await verifyPassword(PASSWORD, stored)).toBe(false);
	},
);

test.each([
	[`${"a".repeat(11)}1`, true],
	[`${"a".repeat(10)}1`, false],
	[`${"a".repeat(199)}1`, true],
	[`${"a".repeat(200)}1`, false],
	["aaaaaaaaaaaaaa", false],
	["11111111111111", false],
])("使えるパスワードの条件（%s）", (password, ok) => {
	expect(isAcceptablePassword(password)).toBe(ok);
});

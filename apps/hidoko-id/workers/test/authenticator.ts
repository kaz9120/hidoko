// パスキーを持つ端末の代わり。鍵を作り、ブラウザが返すのと同じ形の応答を組み立てる。

import {
	isoBase64URL,
	isoCBOR,
	isoUint8Array,
} from "@simplewebauthn/server/helpers";
import { ORIGIN } from "./harness";

const UP_UV = 0b0000_0101;
const UP_ONLY = 0b0000_0001;
const ATTESTED = 0b0100_0000;

interface Overrides {
	origin?: string;
	userVerified?: boolean;
	userHandle?: string;
}

async function sha256(data: Uint8Array<ArrayBuffer>) {
	return new Uint8Array(await crypto.subtle.digest("SHA-256", data));
}

function clientData(type: string, challenge: string, origin = ORIGIN) {
	return isoUint8Array.fromUTF8String(
		JSON.stringify({ type, challenge, origin, crossOrigin: false }),
	);
}

/** r と s を並べた署名を、WebAuthn が使う DER の形にする。 */
function toDer(raw: Uint8Array): Uint8Array<ArrayBuffer> {
	const int = (bytes: Uint8Array) => {
		let start = 0;
		while (start < bytes.length - 1 && bytes[start] === 0) start++;
		const body = [...bytes.slice(start)];
		if ((body[0] ?? 0) & 0x80) body.unshift(0);
		return [0x02, body.length, ...body];
	};
	const seq = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
	return new Uint8Array([0x30, seq.length, ...seq]);
}

export class Authenticator {
	private counter = 0;
	private userHandle = "";
	readonly id = isoBase64URL.fromBuffer(
		crypto.getRandomValues(new Uint8Array(16)),
	);
	private constructor(private keys: CryptoKeyPair) {}

	static async create(): Promise<Authenticator> {
		return new Authenticator(
			(await crypto.subtle.generateKey(
				{ name: "ECDSA", namedCurve: "P-256" },
				true,
				["sign", "verify"],
			)) as CryptoKeyPair,
		);
	}

	private async authData(flags: number, attested = new Uint8Array()) {
		const counter = new Uint8Array(4);
		new DataView(counter.buffer).setUint32(0, ++this.counter);
		return isoUint8Array.concat([
			await sha256(isoUint8Array.fromUTF8String(new URL(ORIGIN).hostname)),
			new Uint8Array([flags]),
			counter,
			attested,
		]);
	}

	async register(
		options: { challenge: string; user: { id: string } },
		{ origin, userVerified = true }: Overrides = {},
	) {
		this.userHandle = options.user.id;
		const jwk = await crypto.subtle.exportKey("jwk", this.keys.publicKey);
		const publicKey = isoCBOR.encode(
			new Map<number, number | Uint8Array>([
				[1, 2],
				[3, -7],
				[-1, 1],
				[-2, isoBase64URL.toBuffer(jwk.x ?? "")],
				[-3, isoBase64URL.toBuffer(jwk.y ?? "")],
			]),
		);
		const id = isoBase64URL.toBuffer(this.id);
		const authData = await this.authData(
			ATTESTED | (userVerified ? UP_UV : UP_ONLY),
			isoUint8Array.concat([
				new Uint8Array(16),
				new Uint8Array([0, id.length]),
				id,
				publicKey,
			]),
		);
		return {
			id: this.id,
			rawId: this.id,
			type: "public-key",
			clientExtensionResults: {},
			response: {
				clientDataJSON: isoBase64URL.fromBuffer(
					clientData("webauthn.create", options.challenge, origin),
				),
				attestationObject: isoBase64URL.fromBuffer(
					isoCBOR.encode(
						new Map<string, unknown>([
							["fmt", "none"],
							["attStmt", new Map()],
							["authData", authData],
						]) as never,
					),
				),
				transports: ["internal"],
			},
		};
	}

	async sign(
		options: { challenge: string },
		{ origin, userVerified = true, userHandle }: Overrides = {},
	) {
		const authData = await this.authData(userVerified ? UP_UV : UP_ONLY);
		const client = clientData("webauthn.get", options.challenge, origin);
		const signature = await crypto.subtle.sign(
			{ name: "ECDSA", hash: "SHA-256" },
			this.keys.privateKey,
			isoUint8Array.concat([authData, await sha256(client)]),
		);
		return {
			id: this.id,
			rawId: this.id,
			type: "public-key",
			clientExtensionResults: {},
			response: {
				clientDataJSON: isoBase64URL.fromBuffer(client),
				authenticatorData: isoBase64URL.fromBuffer(authData),
				signature: isoBase64URL.fromBuffer(toDer(new Uint8Array(signature))),
				userHandle: userHandle ?? this.userHandle,
			},
		};
	}
}

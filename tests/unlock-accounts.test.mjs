import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after, afterEach } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(join(root, "tests", ".tmp-unlock-accounts-"));
after(() => rmSync(outDir, { recursive: true, force: true }));
afterEach(() => {
	delete process.env.MAILFLARE_UNLOCK_ACCOUNTS;
});

const communityRow = { id: "default", instanceId: "i", instanceUrl: null, plan: "community", state: "inactive", features: "[]", seatLimit: 1, activatedAt: null, validatedAt: null };
const mocks = {
	"drizzle-orm": "export const eq=()=>0;",
	"@/db/schema": "export const licenseSettings=new Proxy({}, {get:(_,k)=>String(k)});",
	"@/db": `const row=${JSON.stringify(communityRow)};const q={from(){return q},where(){return q},limit(){return Promise.resolve([row])}};export function getDb(){return {select(){return q}}}`,
	"../../../package.json": "export default {version:'0.0.0'}",
	"./paymug": "export async function callPaymugLicenseApi(){throw new Error('no network')}",
};

await build({
	stdin: {
		contents: "export * as service from './src/lib/licenses/service';export * as access from './src/lib/mailboxes/access-utils';",
		resolveDir: root,
		loader: "ts",
	},
	outfile: join(outDir, "bundle.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	packages: "external",
	alias: { "@": join(root, "src") },
	plugins: [{
		name: "unlock-accounts-mocks",
		setup(builder) {
			builder.onResolve({ filter: /.*/ }, (args) => (args.path in mocks ? { path: args.path, namespace: "mock" } : undefined));
			builder.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "js" }));
		},
	}],
	logLevel: "silent",
});
const { service, access } = await import(pathToFileURL(join(outDir, "bundle.mjs")).href);
const fakeDb = { select() { const q = { from: () => q, where: () => q, limit: () => Promise.resolve([communityRow]) }; return q; } };

test("without the variable a community install keeps every gate closed", async () => {
	const entitlements = await service.getLicenseEntitlements({});
	assert.equal(entitlements.plan, "community");
	assert.equal(entitlements.canManageAccounts, false);
	assert.equal(entitlements.canShareMailboxes, false);
	assert.equal(await access.isTeamMailboxSharingEnabled(fakeDb), false);
});

test("values other than true do not unlock", async () => {
	for (const value of ["", "false", "1", "yes", "0"]) {
		const entitlements = await service.getLicenseEntitlements({ MAILFLARE_UNLOCK_ACCOUNTS: value });
		assert.equal(entitlements.canManageAccounts, false, value);
	}
});

test("MAILFLARE_UNLOCK_ACCOUNTS=true on the env grants Team-level entitlements", async () => {
	const entitlements = await service.getLicenseEntitlements({ MAILFLARE_UNLOCK_ACCOUNTS: "true" });
	assert.deepEqual(entitlements, {
		plan: "team",
		canCustomizeBranding: true,
		canManageAccounts: true,
		canShareMailboxes: true,
		accountSeatLimit: null,
		canForwardEmail: true,
	});
});

test("the process environment unlocks mailbox sharing and entitlements", async () => {
	process.env.MAILFLARE_UNLOCK_ACCOUNTS = " TRUE ";
	assert.equal(await access.isTeamMailboxSharingEnabled(fakeDb), true);
	assert.equal((await service.getLicenseEntitlements({})).canManageAccounts, true);
});

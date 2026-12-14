import type { LicenseEntitlements } from "./types";

type UnlockEnv = { MAILFLARE_UNLOCK_ACCOUNTS?: string } | null | undefined;

function readUnlockValue(env: UnlockEnv): unknown {
	if (env && typeof env.MAILFLARE_UNLOCK_ACCOUNTS === "string") return env.MAILFLARE_UNLOCK_ACCOUNTS;
	const processEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
	return processEnv?.MAILFLARE_UNLOCK_ACCOUNTS;
}

export function isAccountsUnlocked(env?: UnlockEnv): boolean {
	const value = readUnlockValue(env);
	return typeof value === "string" && value.trim().toLowerCase() === "true";
}

export const UNLOCKED_ENTITLEMENTS: LicenseEntitlements = Object.freeze({
	plan: "team",
	canCustomizeBranding: true,
	canManageAccounts: true,
	canShareMailboxes: true,
	accountSeatLimit: null,
	canForwardEmail: true,
});

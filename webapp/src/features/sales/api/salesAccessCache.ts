// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

// meet-app's last answer to "what may this person do in Sales", remembered in
// this browser so the next visit can open Sales at once instead of waiting on
// /user-info.
//
// Why: that one request decides what the Sales rail shows, and meet-app's
// gateway holds about every other request for up to 15 s before answering. A
// remembered answer lets the page open straight away while the same question
// is asked again in the background (see useSalesUserInfo).
//
// It is still meet-app's answer, never one worked out here. The rule that turns
// Asgardeo groups into meet-app privileges lives in meet-app and is not copied
// into the client. And nothing is granted by it: meet-app checks every request
// itself, so a stale or edited entry can only show a screen whose requests are
// refused. A 403 on /user-info erases it (forgetSalesAccess); a 403 from any
// other Sales request does not, but the next /user-info re-check will.
//
// Only what the screens read is kept: the privilege numbers and the work email
// (for "is this your meeting"). Not the name, employee id or photo /user-info
// also returns. Kept for one account at a time (the signed-in user's `sub`):
// reading or saving for one account removes every other account's entry, so on
// a shared browser the next person's first visit to Sales clears the previous
// person's, even when that person never signed out deliberately. Unused after
// MAX_AGE_DAYS, and removed for every account on a deliberate sign-out, as
// pinnedStore.ts and noveraHistory.ts do for their own per-browser state.

import { SIGNING_OUT_EVENT } from "@constants/appEvents";
import type { SalesAccess } from "./salesTypes";

export const SALES_ACCESS_KEY_PREFIX = "one.sales.access.v1";
const KEY_PREFIX = SALES_ACCESS_KEY_PREFIX;
const keyFor = (sub: string) => `${KEY_PREFIX}.${sub}`;

/**
 * How long a remembered answer may be used at all. It is re-asked in the
 * background whenever it is older than the query's staleTime (five minutes);
 * this is the limit past which it is not shown even while that check runs.
 */
export const MAX_AGE_DAYS = 14;
const MAX_AGE_MS = MAX_AGE_DAYS * 86_400_000;

export interface RememberedSalesAccess {
  access: SalesAccess;
  /** When meet-app gave this answer, in ms since the epoch. */
  savedAt: number;
}

// Failures are logged with the operation and the error's type only: never an
// account id or what was stored.
function warn(operation: string, error: unknown) {
  const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : typeof error;
  console.warn(`Sales access cache: ${operation} failed`, name);
}

// Stored values are input like any other: another build, an extension or a
// hand edit can leave anything under the key, so each is checked in full.
function isRemembered(value: unknown): value is RememberedSalesAccess {
  if (typeof value !== "object" || value === null) return false;
  const { access, savedAt } = value as Partial<RememberedSalesAccess>;
  if (typeof savedAt !== "number" || !Number.isFinite(savedAt)) return false;
  if (typeof access !== "object" || access === null) return false;
  const { privileges, workEmail } = access;
  return (
    Array.isArray(privileges) &&
    privileges.every((p) => typeof p === "number" && Number.isInteger(p)) &&
    typeof workEmail === "string"
  );
}

/** Every remembered answer's key in this browser, any account. */
function accessKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key?.startsWith(`${KEY_PREFIX}.`)) keys.push(key);
  }
  return keys;
}

/** Remove every other account's entry: only the signed-in account's is kept. */
function removeOtherAccounts(sub: string): void {
  try {
    accessKeys()
      .filter((key) => key !== keyFor(sub))
      .forEach((key) => window.localStorage.removeItem(key));
  } catch (error) {
    warn("removing other accounts", error);
  }
}

/**
 * The answer remembered for this account, or undefined when there is none,
 * it is older than MAX_AGE_DAYS, or it cannot be read. An entry that is too old
 * or unreadable is removed on the way, and so is every other account's.
 */
export function readSalesAccess(sub: string, now = Date.now()): RememberedSalesAccess | undefined {
  removeOtherAccounts(sub);
  try {
    const raw = window.localStorage.getItem(keyFor(sub));
    if (raw === null) return undefined;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    // A savedAt in the future is a clock change or an edit; treat it as unreadable.
    if (!isRemembered(parsed) || parsed.savedAt > now || now - parsed.savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(keyFor(sub));
      return undefined;
    }
    const { privileges, workEmail } = parsed.access;
    return { access: { privileges: [...privileges], workEmail }, savedAt: parsed.savedAt };
  } catch (error) {
    warn("reading", error);
    return undefined;
  }
}

// Set by a deliberate sign-out: from then on nothing is saved again, so an
// answer that arrives between the sign-out and the redirect cannot write the
// entry back after it was removed.
let signedOut = false;

/** Remember meet-app's answer for this account, in place of any other account's. */
export function saveSalesAccess(sub: string, access: SalesAccess, now = Date.now()): void {
  if (signedOut) return;
  removeOtherAccounts(sub);
  const entry: RememberedSalesAccess = {
    access: { privileges: [...access.privileges], workEmail: access.workEmail },
    savedAt: now,
  };
  try {
    window.localStorage.setItem(keyFor(sub), JSON.stringify(entry));
  } catch (error) {
    warn("saving", error);
  }
}

/** Forget this account's answer: meet-app has refused it. */
export function forgetSalesAccess(sub: string): void {
  try {
    window.localStorage.removeItem(keyFor(sub));
  } catch (error) {
    warn("forgetting", error);
  }
}

/** Remove every account's remembered answer from this browser. */
export function clearSalesAccess(): void {
  signedOut = true;
  try {
    accessKeys().forEach((key) => window.localStorage.removeItem(key));
  } catch (error) {
    warn("clearing on sign-out", error);
  }
}

// Registered at module load, as pinnedStore.ts does, so it fires wherever
// sign-out is triggered from; the event is never dispatched by a silent re-auth.
if (typeof window !== "undefined") {
  window.addEventListener(SIGNING_OUT_EVENT, clearSalesAccess);
}

/** Test seam: undo a sign-out so later tests can save again. */
export function __resetForTests(): void {
  signedOut = false;
}

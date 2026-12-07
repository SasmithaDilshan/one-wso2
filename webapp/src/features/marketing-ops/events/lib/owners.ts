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

// Who a list's leads belong to, given as WSO2 email addresses:
//
//   Lead Owner  who owns the new leads in Salesforce: the push makes them Lead Owner.
//               Required — automatic review refuses a list without one.
//   SDR owner   the sales development rep who follows them up. Optional, and kept on the
//               list only: it isn't sent to Salesforce.
//
// The server is the authority (invariants.lead_owner_problems and sdr_owner_problems,
// whose domains come from EVENTS_SDR_EMAIL_DOMAINS). This mirrors it so each field can
// say so as it is typed; keep the two in step.

import { EMAIL_RE } from "../rules/validate";

export const OWNER_DOMAINS = ["wso2.com", "choreolabs.com"] as const;

const DOMAINS_TEXT = OWNER_DOMAINS.map((d) => `@${d}`).join(" or ");

/** The address as it will be stored. */
export function normaliseOwner(value: string): string {
  return value.trim().toLowerCase();
}

function wso2AddressProblem(v: string, whose: string): string | null {
  const domain = v.split("@").pop() ?? "";
  if (!EMAIL_RE.test(v) || !(OWNER_DOMAINS as readonly string[]).includes(domain)) {
    return `“${v}” isn’t a WSO2 address. Use the ${whose} ${DOMAINS_TEXT} email.`;
  }
  return null;
}

/** Why this can't be the Lead Owner, worded as the server words it; null when it can. */
export function leadOwnerProblem(value: string | null | undefined): string | null {
  const v = normaliseOwner(value ?? "");
  if (!v) return "Add the Lead Owner — who owns these leads in Salesforce.";
  return wso2AddressProblem(v, "Lead Owner’s");
}

/** Why this can't be the SDR owner; null when it can, or when there is none. */
export function sdrOwnerProblem(value: string | null | undefined): string | null {
  const v = normaliseOwner(value ?? "");
  return v ? wso2AddressProblem(v, "SDR’s") : null;
}

export type OwnerHint = { tone: "plain" | "ok" | "error"; text: string };

/** The line under the Lead Owner field: a prompt while it's empty, the problem once typed. */
export function leadOwnerHint(value: string): OwnerHint {
  if (!value.trim()) {
    return { tone: "plain", text: `Required. Who owns these leads in Salesforce — an ${DOMAINS_TEXT} address.` };
  }
  const problem = leadOwnerProblem(value);
  return problem
    ? { tone: "error", text: problem }
    : { tone: "ok", text: "They’ll be Lead Owner of the new leads in Salesforce." };
}

/** The line under the SDR owner field. */
export function sdrOwnerHint(value: string): OwnerHint {
  if (!value.trim()) {
    return { tone: "plain", text: "Optional. The sales development rep who follows up these leads. Kept with the list, not sent to Salesforce." };
  }
  const problem = sdrOwnerProblem(value);
  return problem ? { tone: "error", text: problem } : { tone: "ok", text: "Kept with the list." };
}

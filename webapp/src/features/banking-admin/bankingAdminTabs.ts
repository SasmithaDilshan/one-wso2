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

// Banking's admin/lead screens — Change Requests, Report, Employee
// Operations, and Admin views. Reachable
// from both the People Ops and Finance perspectives (see BANKING_ADMIN_PATH
// in perspectives.ts), because the tabs split across both admin types:
// Change Requests is People-Ops-only (the backend's own approve/reject
// action refuses anything but a Salary request); Employee Operations and
// Admin are open to either admin; Report is open to both admins AND to the
// read-only report viewer role, which is not an admin at all. So not
// everyone who gets past BankingAdminRoute is an admin — a control that only
// an admin may use needs its own flag check, not just the section gate. Same
// shape of problem Claim Approval's own tabs/gateId already solve for
// Finance, just with several gate ids instead of one.
//
// Report has a gate of its own because it is the only screen a read-only
// report viewer may open: People Ops needs to check an employee's bank
// account changes against their salary undertaking letter without also
// being handed approve/reject, filing accounts on an employee's behalf,
// or the thresholds.

/** Permissions, resolved from GET /employee-privileges. */
export type BankingAdminGateId = "people-ops-admin" | "either-admin" | "report";

export interface BankingAdminTabDef {
  segment: string;
  label: string;
  gateId: BankingAdminGateId;
}

export const BANKING_ADMIN_PATH = "/banking/admin";

/**
 * The one place a tab's segment is mapped to its gate. The tab bar
 * (BankingAdminPage), the index redirect and every tab route
 * (BankingAdminTabRoute, which takes a segment and looks the gate up here)
 * all read this table, so there is no second copy to drift from it.
 *
 * `satisfies` rather than a plain annotation, so the segments keep their
 * literal types and BankingAdminSegment below can be derived from them: a
 * route that names a segment this table doesn't have is then a compile
 * error rather than a tab that silently refuses everyone.
 */
export const BANKING_ADMIN_TABS = [
  { segment: "change-requests", label: "Change Requests", gateId: "people-ops-admin" },
  { segment: "report", label: "Report", gateId: "report" },
  { segment: "employee-operations", label: "Employee Operations", gateId: "either-admin" },
  { segment: "admin", label: "Admin", gateId: "either-admin" },
] as const satisfies readonly BankingAdminTabDef[];

/**
 * A segment this section actually has — the URL piece after /banking/admin.
 * Read off the table rather than written out again, so the two cannot differ.
 * BankingAdminTabDef itself keeps `segment: string`, since the table has to
 * satisfy that interface before this type can be derived from it.
 */
export type BankingAdminSegment = (typeof BANKING_ADMIN_TABS)[number]["segment"];

/** The gate a segment is behind, per BANKING_ADMIN_TABS. */
export function bankingAdminGateFor(segment: BankingAdminSegment): BankingAdminGateId {
  // The lookup cannot miss: BankingAdminSegment is derived from this very
  // table. The fallback is here only so the return type needs no assertion,
  // and it is the strictest gate rather than the loosest.
  return BANKING_ADMIN_TABS.find((t) => t.segment === segment)?.gateId ?? "people-ops-admin";
}

export interface BankingAdminPrivilegeFlags {
  isPeopleOperationsAdmin: boolean;
  isFinanceAdmin: boolean;
  /** Read-only, and never implies either admin flag above. */
  isReportViewer: boolean;
}

export function canSeeBankingAdminTab(
  gateId: BankingAdminGateId,
  flags: BankingAdminPrivilegeFlags,
): boolean {
  if (gateId === "people-ops-admin") return flags.isPeopleOperationsAdmin;
  const isAdmin = flags.isPeopleOperationsAdmin || flags.isFinanceAdmin;
  // Both admins keep the Report tab; the viewer role only adds to them.
  if (gateId === "report") return isAdmin || flags.isReportViewer;
  return isAdmin;
}

/**
 * The first tab this person may open, or undefined when they may open none.
 * Drives the index redirect, and a direct link to a tab they can't see.
 * A report viewer lands on Report, the only tab they can see.
 */
export function firstAllowedBankingAdminTab(
  flags: BankingAdminPrivilegeFlags,
): (typeof BANKING_ADMIN_TABS)[number] | undefined {
  return BANKING_ADMIN_TABS.find((t) => canSeeBankingAdminTab(t.gateId, flags));
}

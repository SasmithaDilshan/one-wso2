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

// Who the Procurement team's screens are for, and the rail's view of it.
// Nothing here is access control: the backend checks the role on every call.

import { describeError } from "@api/errors";
import type { VisibilityAnswer } from "@components/side-rail/visibilityFold";
import { PROCUREMENT_WORKSPACE_ITEM } from "@constants/procurementApps";
import { useProcurementMe } from "../api/useProcurement";
import { isProcurementAvailable } from "../api/procurementApi";

const ADMIN_ROLE = "procurement_admin";
const TEAM_ROLES = ["procurement_user", ADMIN_ROLE];

/** Whether a person's roles let them handle requests. */
export const hasTeamRole = (roles: readonly string[]): boolean => roles.some((role) => TEAM_ROLES.includes(role));

/** Whether a person's roles let them change Procurement's settings. */
export const hasAdminRole = (roles: readonly string[]): boolean => roles.includes(ADMIN_ROLE);

export interface ProcurementRailGate {
  canSee: boolean;
  /** Whether the person holds the Procurement admin role. */
  isAdmin: boolean;
  /** Whether Approvals is meant for the person: the backend's answer, or true when the read failed. */
  isApprover: boolean;
  isResolving: boolean;
  error: string | undefined;
  retry: () => void;
}

/**
 * The team and admin rows are hidden while the roles are in flight, so a row never flashes in for someone
 * without a role, and when they could not be read (reported through `error`). Approvals is hidden while they
 * are in flight and shown when they could not be read.
 *
 * @param enabled - Whether the Procurement perspective is the open one
 */
export function useProcurementRailGate(enabled: boolean): ProcurementRailGate {
  const active = enabled && isProcurementAvailable();
  const me = useProcurementMe(active);
  return {
    canSee: active && !me.isError && Boolean(me.data) && hasTeamRole(me.data?.roles ?? []),
    isAdmin: active && !me.isError && Boolean(me.data) && hasAdminRole(me.data?.roles ?? []),
    isApprover: active && (me.isError || Boolean(me.data?.isApprover)),
    isResolving: active && me.isPending,
    error: active && me.isError ? describeError(me.error) : undefined,
    retry: () => void me.refetch(),
  };
}

export function procurementRailVisibility(gate: ProcurementRailGate): VisibilityAnswer {
  const canSee = (sectionId: string) => {
    if (sectionId === PROCUREMENT_WORKSPACE_ITEM.settings) return gate.isAdmin;
    if (sectionId === PROCUREMENT_WORKSPACE_ITEM.approvals) return gate.isApprover;
    return gate.canSee;
  };
  return gate.error
    ? { canSee, resolving: gate.isResolving, error: gate.error, retry: gate.retry }
    : { canSee, resolving: gate.isResolving, retry: () => undefined };
}

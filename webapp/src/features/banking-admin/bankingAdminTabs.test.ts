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

import { describe, expect, it } from "vitest";
import {
  BANKING_ADMIN_TABS,
  bankingAdminGateFor,
  canSeeBankingAdminTab,
  firstAllowedBankingAdminTab,
} from "./bankingAdminTabs";

const peopleOpsOnly = { isPeopleOperationsAdmin: true, isFinanceAdmin: false, isReportViewer: false };
const financeOnly = { isPeopleOperationsAdmin: false, isFinanceAdmin: true, isReportViewer: false };
const neither = { isPeopleOperationsAdmin: false, isFinanceAdmin: false, isReportViewer: false };
const reportViewerOnly = {
  isPeopleOperationsAdmin: false,
  isFinanceAdmin: false,
  isReportViewer: true,
};

describe("canSeeBankingAdminTab", () => {
  it("shows a people-ops-admin tab only to a People Ops admin", () => {
    expect(canSeeBankingAdminTab("people-ops-admin", peopleOpsOnly)).toBe(true);
    expect(canSeeBankingAdminTab("people-ops-admin", financeOnly)).toBe(false);
  });

  it("shows an either-admin tab to a People Ops admin or a Finance admin", () => {
    expect(canSeeBankingAdminTab("either-admin", peopleOpsOnly)).toBe(true);
    expect(canSeeBankingAdminTab("either-admin", financeOnly)).toBe(true);
    expect(canSeeBankingAdminTab("either-admin", neither)).toBe(false);
  });

  it("still shows the report tab to both admins", () => {
    expect(canSeeBankingAdminTab("report", peopleOpsOnly)).toBe(true);
    expect(canSeeBankingAdminTab("report", financeOnly)).toBe(true);
    expect(canSeeBankingAdminTab("report", neither)).toBe(false);
  });

  it("shows the report tab, and only that tab, to a read-only report viewer", () => {
    expect(canSeeBankingAdminTab("report", reportViewerOnly)).toBe(true);
    expect(canSeeBankingAdminTab("either-admin", reportViewerOnly)).toBe(false);
    expect(canSeeBankingAdminTab("people-ops-admin", reportViewerOnly)).toBe(false);
  });
});

describe("bankingAdminGateFor", () => {
  it("answers with the gate the tab table itself carries", () => {
    for (const tab of BANKING_ADMIN_TABS) {
      expect(bankingAdminGateFor(tab.segment)).toBe(tab.gateId);
    }
  });
});

// The invariant that broke once already: the tab bar offered Report while
// Report's own route was still gated as either-admin, so a report viewer was
// shown a tab their route refused, and the index redirect was sent back into
// it forever. BankingAdminTabRoute now resolves its gate through
// bankingAdminGateFor, which is what this asserts for every flag
// combination — the landing tab is always one the route will let through.
describe("the index redirect always settles", () => {
  it.each([
    ["a People Ops admin", peopleOpsOnly],
    ["a Finance admin", financeOnly],
    ["a read-only report viewer", reportViewerOnly],
    ["both admins at once", { isPeopleOperationsAdmin: true, isFinanceAdmin: true, isReportViewer: false }],
    ["an admin who also holds the viewer role", { isPeopleOperationsAdmin: true, isFinanceAdmin: false, isReportViewer: true }],
  ])("lands %s on a tab whose own route admits them", (_label, flags) => {
    const landing = firstAllowedBankingAdminTab(flags);
    expect(landing).toBeDefined();
    expect(canSeeBankingAdminTab(bankingAdminGateFor(landing!.segment), flags)).toBe(true);
  });

  it("offers no tab the caller's own route would refuse", () => {
    for (const flags of [peopleOpsOnly, financeOnly, reportViewerOnly, neither]) {
      const shown = BANKING_ADMIN_TABS.filter((t) => canSeeBankingAdminTab(t.gateId, flags));
      for (const tab of shown) {
        expect(canSeeBankingAdminTab(bankingAdminGateFor(tab.segment), flags)).toBe(true);
      }
    }
  });
});

describe("firstAllowedBankingAdminTab", () => {
  it("is Change Requests for a People Ops admin, the first tab they can see", () => {
    expect(firstAllowedBankingAdminTab(peopleOpsOnly)?.segment).toBe("change-requests");
  });

  it("is Report for a Finance-only admin, since Change Requests is People-Ops-only", () => {
    expect(firstAllowedBankingAdminTab(financeOnly)?.segment).toBe("report");
  });

  it("is Report for a read-only report viewer, the only tab they can see", () => {
    expect(firstAllowedBankingAdminTab(reportViewerOnly)?.segment).toBe("report");
  });

  it("is undefined for a caller with no banking admin flag at all", () => {
    expect(firstAllowedBankingAdminTab(neither)).toBeUndefined();
  });
});

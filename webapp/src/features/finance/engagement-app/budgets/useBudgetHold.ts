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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { useCallback, useState } from "react";

/**
 * What a dialog does with the Travel Budget card's report: the card says the save must wait (no budget line yet, or the budget is still being checked) and
 * why. `note` is the short reason to show beside the disabled button.
 */
export function useBudgetHold(): { readonly blocked: boolean; readonly note: string | undefined; readonly onBlockedChange: (blocked: boolean, checking?: boolean) => void } {
  const [hold, setHold] = useState({ blocked: false, checking: false });
  const onBlockedChange = useCallback((blocked: boolean, checking = false) => setHold((h) => (h.blocked === blocked && h.checking === checking ? h : { blocked, checking })), []);
  return { blocked: hold.blocked, note: hold.blocked ? (hold.checking ? "Checking the budget line…" : "A budget line is needed first.") : undefined, onBlockedChange };
}

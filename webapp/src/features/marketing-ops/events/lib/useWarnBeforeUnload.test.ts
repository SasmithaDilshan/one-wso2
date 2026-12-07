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

import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useWarnBeforeUnload } from "./useWarnBeforeUnload";

/** Whether the browser would ask before leaving: the page cancelled beforeunload. */
const asks = () => {
  const e = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

describe("useWarnBeforeUnload", () => {
  it("asks only while something is being sent", () => {
    const { rerender, unmount } = renderHook(({ on }) => useWarnBeforeUnload(on), {
      initialProps: { on: false },
    });
    expect(asks()).toBe(false);
    rerender({ on: true });
    expect(asks()).toBe(true);
    rerender({ on: false });
    expect(asks()).toBe(false);
    rerender({ on: true });
    unmount();
    expect(asks()).toBe(false);
  });
});

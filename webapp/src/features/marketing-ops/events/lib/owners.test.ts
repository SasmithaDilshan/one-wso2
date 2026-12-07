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

// The browser's copy of the owner rules — worded exactly as the server's
// (invariants.lead_owner_problems and sdr_owner_problems), so nothing changes when
// review runs.

import { describe, expect, it } from "vitest";
import { leadOwnerHint, leadOwnerProblem, normaliseOwner, sdrOwnerHint, sdrOwnerProblem } from "./owners";

const BAD = ["nadia@gmail.com", "nadia@wso2.com.evil.io", "nadia@mail.wso2.com", "nadia@wso2", "Nadia <nadia@wso2.com>"];

describe("Lead Owner", () => {
  it.each(["nadia.owner@wso2.com", " Nadia.Owner@ChoreoLabs.com ", "a.b+c@wso2.com"])("accepts %s", (v) => {
    expect(leadOwnerProblem(v)).toBeNull();
  });

  it.each(BAD)("refuses %s", (v) => {
    expect(leadOwnerProblem(v)).toBe(
      `“${normaliseOwner(v)}” isn’t a WSO2 address. Use the Lead Owner’s @wso2.com or @choreolabs.com email.`,
    );
  });

  it("is required", () => {
    expect(leadOwnerProblem("  ")).toBe("Add the Lead Owner — who owns these leads in Salesforce.");
    expect(leadOwnerHint("").text).toMatch(/^Required\./);
  });
});

describe("SDR owner", () => {
  it("is optional", () => {
    expect(sdrOwnerProblem("")).toBeNull();
    expect(sdrOwnerProblem(null)).toBeNull();
    expect(sdrOwnerHint("")).toEqual({ tone: "plain", text: expect.stringMatching(/^Optional\./) });
  });

  it.each(BAD)("refuses %s when given", (v) => {
    expect(sdrOwnerProblem(v)).toBe(
      `“${normaliseOwner(v)}” isn’t a WSO2 address. Use the SDR’s @wso2.com or @choreolabs.com email.`,
    );
  });
});

it("stores lower-case and trimmed", () => {
  expect(normaliseOwner(" Nadia@WSO2.com ")).toBe("nadia@wso2.com");
});

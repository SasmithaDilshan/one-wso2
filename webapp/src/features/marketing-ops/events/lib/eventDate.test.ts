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
import { eventDateProblem, localToday } from "./eventDate";

const TODAY = "2026-12-01";

describe("eventDateProblem", () => {
  it("asks for the date when there is none", () => {
    expect(eventDateProblem("", TODAY)).toMatch(/Add the event date/);
    expect(eventDateProblem(null, TODAY)).toMatch(/Add the event date/);
  });

  it("refuses something that isn't a date", () => {
    expect(eventDateProblem("2026-02-30", TODAY)).toMatch(/isn’t a date/);
    expect(eventDateProblem("22/10/2026", TODAY)).toMatch(/isn’t a date/);
  });

  it("refuses a date after today: the list comes after the event", () => {
    expect(eventDateProblem("2026-12-02", TODAY)).toMatch(/in the future/);
  });

  it("takes today or any day before", () => {
    expect(eventDateProblem(TODAY, TODAY)).toBeNull();
    expect(eventDateProblem("2026-10-22", TODAY)).toBeNull();
  });
});

describe("localToday", () => {
  it("is the local calendar day, not UTC's", () => {
    expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

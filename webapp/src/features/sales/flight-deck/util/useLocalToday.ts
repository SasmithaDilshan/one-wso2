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


import { useEffect, useState } from "react";
import { localToday } from "../layout/homeLayout";

/** Today's date where the person is, kept right while the page stays open: it changes at local midnight and when a sleeping page wakes. */
export function useLocalToday(): string {
  const [day, setDay] = useState(() => localToday());
  useEffect(() => {
    const refresh = () => setDay(localToday());
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = new Date();
      // The date is read from the same moment as the deadline, so a midnight that passed since the first render is not missed.
      setDay(localToday(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      // A second past midnight, so the clock has certainly changed day.
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, Math.max(1000, midnight - now.getTime() + 1000));
    };
    const onWake = () => {
      if (document.visibilityState === "visible") {
        refresh();
        clearTimeout(timer);
        schedule();
      }
    };
    schedule();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, []);
  return day;
}

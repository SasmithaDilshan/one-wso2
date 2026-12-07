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

import { createContext, useContext, useEffect, type MutableRefObject } from "react";
import type { Granularity } from "./insightsMath";
import type { ContentSort, LeaderSort, RegionSort } from "./insightsTypes";
import type { MetricId } from "./trendMetrics";

export interface ExportView {
  trend?: { granularity: Granularity; metrics: MetricId[] };
  content?: ContentSort;
  leaders?: LeaderSort;
  regions?: RegionSort;
}

export const ViewReportContext = createContext<MutableRefObject<ExportView> | null>(null);

/** A card says what it is showing, so the file can say the same. Does nothing outside the Insights page. */
export function useReportView<K extends keyof ExportView>(key: K, value: ExportView[K]) {
  const ref = useContext(ViewReportContext);
  const signature = JSON.stringify(value);
  useEffect(() => {
    if (ref) ref.current[key] = JSON.parse(signature) as ExportView[K];
  }, [ref, key, signature]);
}

export type ExportCardKey = "views" | "visitors" | "time" | "actions" | "average" | "trend" | "content" | "leaders" | "regions" | "peak" | "heatmap" | "searches";

export function markerNumbers(showTime: boolean): Record<ExportCardKey, number> {
  const order: ExportCardKey[] = ["views", "visitors", ...(showTime ? (["time"] as const) : []), "actions", "average", "trend", "content", "leaders", "regions", "heatmap", "peak", "searches"];
  const numbers = {} as Record<ExportCardKey, number>;
  order.forEach((key, i) => { numbers[key] = i + 1; });
  return numbers;
}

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

import { CHART_ENTITY_SERIES, CHART_SERIES_1, CHART_SERIES_2, type ChartSeriesColor } from "@components/charts/chartPalette";
import { formatAverage, formatCount, formatDuration, type TrendPoint } from "./insightsMath";

export type MetricId = "views" | "visitors" | "time" | "actions" | "average";

export interface Metric {
  id: MetricId;
  label: string;
  pick: (p: TrendPoint) => number | null;
  show: (n: number) => string;
  /** The right axis, which can't show seconds as they are. */
  axis: (n: number) => string;
  whole: boolean;
  slot: ChartSeriesColor;
  right?: boolean;
}

export const METRICS: Metric[] = [
  { id: "views", label: "Total views", pick: (p) => p.views, show: formatCount, axis: formatCount, whole: true, slot: CHART_SERIES_1 },
  { id: "visitors", label: "Unique visitors", pick: (p) => p.visitors, show: formatCount, axis: formatCount, whole: true, slot: CHART_SERIES_2 },
  { id: "time", label: "Time spent", pick: (p) => p.timeSeconds, show: formatDuration, axis: (n) => (n >= 3600 ? `${Math.round((n / 3600) * 10) / 10}h` : `${Math.round(n / 60)}m`), whole: false, slot: CHART_ENTITY_SERIES[1], right: true },
  { id: "actions", label: "Total actions", pick: (p) => p.actions, show: formatCount, axis: formatCount, whole: true, slot: CHART_ENTITY_SERIES[0] },
  { id: "average", label: "Actions per visit", pick: (p) => p.avgActions, show: (n) => formatAverage(n), axis: (n) => formatAverage(n), whole: false, slot: CHART_ENTITY_SERIES[2] },
];

export const DEFAULT_METRICS: MetricId[] = ["views", "visitors"];


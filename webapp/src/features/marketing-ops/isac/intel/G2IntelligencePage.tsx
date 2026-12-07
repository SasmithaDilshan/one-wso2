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

import { useSearchParams } from "react-router";
import { Box, MenuItem, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup } from "@wso2/oxygen-ui";
import IsacShell from "../components/IsacShell";
import CompetitiveIntel from "./CompetitiveIntel";
import { G2_INTEL_PRODUCTS, TIME_WINDOWS } from "./intelFormat";
import SignalOverview from "./SignalOverview";

const DEFAULT_DAYS = 30;

export default function IsacG2IntelligencePage() {
  return (
    <IsacShell
      title="G2 Intelligence"
      subtitle="Which companies are evaluating competitors on G2, prioritised by risk, and how companies engage with WSO2 and the category there."
    >
      <G2Intelligence />
    </IsacShell>
  );
}

function G2Intelligence() {
  const [sp, setSp] = useSearchParams();
  const view = sp.get("view") === "overview" ? "overview" : "competitive";
  const product = G2_INTEL_PRODUCTS.some((p) => p.value === sp.get("product")) ? sp.get("product")! : "";
  const daysParam = Number(sp.get("days"));
  const days = TIME_WINDOWS.includes(daysParam) ? daysParam : DEFAULT_DAYS;

  const set = (patch: { view?: string; product?: string; days?: number }) => {
    const next = { view, product, days, ...patch };
    const p = new URLSearchParams();
    if (next.view !== "competitive") p.set("view", next.view);
    if (next.product) p.set("product", next.product);
    if (next.days !== DEFAULT_DAYS) p.set("days", String(next.days));
    setSp(p, { replace: true });
  };

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", justifyContent: "space-between", mb: 2 }}>
        <Tabs value={view} onChange={(_e, v: string) => set({ view: v })}>
          <Tab value="competitive" label="Competitive intelligence" />
          <Tab value="overview" label="Signal overview" />
        </Tabs>
        <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
          <TextField
            select
            size="small"
            label="Product"
            value={product}
            onChange={(e) => set({ product: e.target.value })}
            sx={{ minWidth: 190 }}
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          >
            {G2_INTEL_PRODUCTS.map((p) => (
              <MenuItem key={p.value} value={p.value}>
                {p.label}
              </MenuItem>
            ))}
          </TextField>
          {view === "competitive" && (
            <ToggleButtonGroup
              size="small"
              exclusive
              value={days}
              onChange={(_e, v: number | null) => v && set({ days: v })}
              aria-label="Time window"
            >
              {TIME_WINDOWS.map((d) => (
                <ToggleButton key={d} value={d} aria-label={`Last ${d} days`}>
                  {d}d
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
        </Box>
      </Box>
      {view === "competitive" ? <CompetitiveIntel days={days} product={product} /> : <SignalOverview product={product} />}
    </Box>
  );
}

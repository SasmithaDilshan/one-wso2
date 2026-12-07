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

import { Box, IconButton, MenuItem, TextField, Tooltip, Typography } from "@wso2/oxygen-ui";
import { ArrowLeftIcon } from "@wso2/oxygen-ui-icons-react";
import type { FlightDeckRoute } from "../api/flightDeckTypes";
import { drillView } from "./drillView";

export default function PageDrill({ tree, value, onChange }: { tree: readonly FlightDeckRoute[] | undefined; value: string; onChange: (path: string) => void }) {
  const view = drillView(tree, value);
  const pathOf = (id: string, options: FlightDeckRoute[]) => options.find((r) => String(r.routeId) === id)?.path;
  const up = view.history[view.history.length - 1];
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      {view.history.length > 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Tooltip title="Back up one level"><IconButton size="small" aria-label="Back up one level" onClick={() => onChange(up.path)} sx={{ p: 0.25 }}><ArrowLeftIcon size={16} /></IconButton></Tooltip>
          <Typography variant="caption" color="text.secondary" noWrap>In: {view.history.map((h) => h.menuItem).join(" › ")}</Typography>
        </Box>
      )}
      <Box sx={{ display: "flex", gap: 1.5 }}>
        <TextField
          select
          size="small"
          value={view.first ? String(view.first.routeId) : ""}
          onChange={(e) => onChange(pathOf(e.target.value, view.firstOptions) ?? up?.path ?? "")}
          sx={{ minWidth: 200 }}
          slotProps={{ htmlInput: { "aria-label": "Area" } }}
          SelectProps={{ displayEmpty: true }}
        >
          <MenuItem value="">{up ? `All of ${up.menuItem}` : "All areas"}</MenuItem>
          {view.firstOptions.map((r) => <MenuItem key={r.routeId} value={String(r.routeId)}>{r.menuItem}</MenuItem>)}
        </TextField>
        {view.secondOptions.length > 0 && view.first && (
          <TextField
            select
            size="small"
            value={view.second ? String(view.second.routeId) : ""}
            onChange={(e) => onChange(pathOf(e.target.value, view.secondOptions) ?? view.first?.path ?? "")}
            sx={{ minWidth: 200 }}
            slotProps={{ htmlInput: { "aria-label": "Pages under the area" } }}
            SelectProps={{ displayEmpty: true }}
          >
            <MenuItem value="">{`All of ${view.first.menuItem}`}</MenuItem>
            {view.secondOptions.map((r) => <MenuItem key={r.routeId} value={String(r.routeId)}>{r.menuItem}</MenuItem>)}
          </TextField>
        )}
      </Box>
    </Box>
  );
}

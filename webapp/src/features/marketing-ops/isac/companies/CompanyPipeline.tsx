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

import { Box, ButtonBase, Chip, Paper, Stack, Tooltip, Typography } from "@wso2/oxygen-ui";
import { ArrowRight } from "@wso2/oxygen-ui-icons-react";
import { COMPANY_STAGES } from "../dashboard/dashboardFormat";
import { STAGE_TIPS, conversion } from "./companyFormat";

const tone = (stage: string) => {
  const c = COMPANY_STAGES[stage]?.color ?? "default";
  return c === "default" ? "text.secondary" : `${c}.main`;
};

/** The buying-journey pipeline. A stage card filters the list to it; a second click clears it. */
export default function CompanyPipeline({
  counts,
  loading,
  selected,
  onSelect,
}: {
  counts: Partial<Record<string, number>> | undefined;
  loading: boolean;
  selected: string;
  onSelect: (stage: string) => void;
}) {
  const n = (s: string) => counts?.[s] ?? 0;
  const signals = n("research") + n("engage");
  const card = (stage: string, sub?: string) => (
    <StageCard
      stage={stage}
      count={counts ? n(stage) : null}
      sub={sub}
      selected={selected === stage}
      onClick={() => onSelect(selected === stage ? "" : stage)}
    />
  );

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2, opacity: loading ? 0.6 : 1 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
        <Typography component="h2" variant="subtitle2">
          Buying journey pipeline
        </Typography>
        <Stack direction="row" spacing={0.75}>
          {["unqualified", "restricted"].map(
            (s) =>
              (n(s) > 0 || selected === s) && (
                <Tooltip key={s} title={STAGE_TIPS[s]} describeChild>
                  <Chip
                    size="small"
                    variant={selected === s ? "filled" : "outlined"}
                    label={`+ ${n(s).toLocaleString()} ${s}`}
                    onClick={() => onSelect(selected === s ? "" : s)}
                  />
                </Tooltip>
              ),
          )}
        </Stack>
      </Box>
      <Box sx={{ overflowX: "auto" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 640 }}>
          {card("known")}
          <Arrow label={conversion(signals, n("known"))} tip="Known companies that show buying behaviour (G2 intent or 1st-party engagement)" />
          <Stack spacing={1} sx={{ flex: 1 }}>
            {card("research", "3rd party · G2 intent")}
            {card("engage", "1st party · ads and leads")}
          </Stack>
          <Arrow label={conversion(n("pursue"), signals)} tip="Research and Engage companies that qualify with multi-source signals" />
          {card("pursue")}
          <Arrow label={conversion(n("activate"), n("pursue"))} tip="Pursue companies that also meet every Activate condition" />
          {card("activate")}
        </Box>
      </Box>
    </Paper>
  );
}

function StageCard({
  stage,
  count,
  sub,
  selected,
  onClick,
}: {
  stage: string;
  count: number | null;
  sub?: string;
  selected: boolean;
  onClick: () => void;
}) {
  const meta = COMPANY_STAGES[stage];
  return (
    <Tooltip title={STAGE_TIPS[stage]} describeChild>
      <ButtonBase
        onClick={onClick}
        aria-pressed={selected}
        sx={{
          flex: 1,
          display: "block",
          textAlign: "center",
          p: 1.25,
          borderRadius: 1.5,
          border: 1,
          borderColor: selected ? tone(stage) : "divider",
          bgcolor: selected ? "action.selected" : undefined,
          "&:hover": { bgcolor: "action.hover" },
        }}
      >
        <Typography variant="h6" sx={{ color: tone(stage), lineHeight: 1.2 }}>
          {count === null ? "—" : count.toLocaleString()}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, display: "block" }}>
          {meta.label}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          {sub ?? meta.action}
        </Typography>
      </ButtonBase>
    </Tooltip>
  );
}

function Arrow({ label, tip }: { label: string; tip: string }) {
  return (
    <Tooltip title={tip} describeChild>
      <Stack sx={{ alignItems: "center", color: "text.secondary", flexShrink: 0 }}>
        <Typography variant="caption">{label}</Typography>
        <ArrowRight size={16} aria-hidden />
      </Stack>
    </Tooltip>
  );
}

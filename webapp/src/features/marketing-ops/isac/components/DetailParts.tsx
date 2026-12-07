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


import type { ReactNode } from "react";
import { Box, Link, Paper, Typography } from "@wso2/oxygen-ui";

export function Metric({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
      <Typography variant="h6" noWrap sx={{ lineHeight: 1.2 }}>
        {value === null || value === undefined || value === "" ? "—" : value}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.disabled">
          {sub}
        </Typography>
      )}
    </Paper>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography component="h2" variant="subtitle2" sx={{ mb: 1 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  );
}

export function Row({ label, value, empty, extra }: { label: string; value: ReactNode; empty?: string; extra?: ReactNode }) {
  const missing = value === null || value === undefined || value === "" || value === false;
  if (missing && !empty) return null;
  return (
    <Box sx={{ display: "flex", gap: 1, py: 0.5, alignItems: "center", borderBottom: 1, borderColor: "divider", "&:last-child": { borderBottom: 0 } }}>
      <Typography variant="body2" color="text.secondary" sx={{ width: 120, flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        component="div"
        sx={{ flex: 1, minWidth: 0, wordBreak: "break-word" }}
        color={missing ? "text.disabled" : "text.primary"}
      >
        {missing ? empty : value}
      </Typography>
      {!missing && extra}
    </Box>
  );
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" underline="hover">
      {children}
    </Link>
  );
}

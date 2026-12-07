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
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@wso2/oxygen-ui";
import { MARKETING_OPS_EYEBROW } from "@constants/marketingOpsApps";
import IsacShell from "../components/IsacShell";
import { useIsIsacAdmin } from "./useIsacAdmin";

/**
 * An ISAC admin screen under Marketing Admin. Marketing Admin's own gate has already
 * admitted the caller; ISAC still decides for itself, so someone it doesn't treat as an
 * admin gets told why instead of a page of refusals.
 */
export function IsacAdminPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <IsacShell eyebrow={MARKETING_OPS_EYEBROW.admin} title={title} subtitle={subtitle}>
      <IsacAdminOnly>{children}</IsacAdminOnly>
    </IsacShell>
  );
}

function IsacAdminOnly({ children }: { children: ReactNode }) {
  const isAdmin = useIsIsacAdmin();
  if (!isAdmin) {
    return (
      <Alert severity="info" sx={{ mt: 1.5 }}>
        ISAC hasn't given you its admin role, so it refuses everything on this page. Ask an ISAC administrator to grant it.
      </Alert>
    );
  }
  return <>{children}</>;
}

export function AdminCard({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Box component="section" aria-label={title} sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 1.5 }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { md: "flex-start" } }}>
        <Box sx={{ maxWidth: 760 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {description}
          </Typography>
        </Box>
        {actions && <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: "wrap" }}>{actions}</Stack>}
      </Stack>
      {children}
    </Box>
  );
}

/** For actions that spend credits, write elsewhere or email people. */
export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  busy = false,
  onCancel,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onClose={busy ? undefined : onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" component="div">
          {children}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="contained" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <Box sx={{ minWidth: 90 }}>
      <Typography variant="h6" sx={{ fontWeight: 600, color, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>
        {value.toLocaleString()}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
    </Box>
  );
}

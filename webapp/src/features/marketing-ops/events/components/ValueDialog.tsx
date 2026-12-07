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

import { useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tooltip,
  Typography,
} from "@wso2/oxygen-ui";
import { Check, X } from "@wso2/oxygen-ui-icons-react";
import type { PendingValue } from "../rules/model";
import { MULTI_SEPARATOR } from "../rules/schema";
import { primaryBtn, quietBtn } from "./eventsStyles";

// Values in a multi-select column that aren't on the list, one at a time — the same
// shape as the job-title dialog (TitleDialog).
//
// Each distinct value ("API Management") is shown with what it probably means already
// picked (APIM), and answered on its own: those values, others from the list, or drop
// it. One answer covers every row with that value, on every tab, and the next one comes
// up. Separators and capitals never get here: those are tidied on load (tidyMulti).

export default function ValueDialog({
  open,
  label,
  options,
  pending,
  onAnswer,
  onClose,
}: {
  open: boolean;
  /** The column, as the grid names it. */
  label: string;
  /** The list's values, in its order. */
  options: string[];
  /** What is still unanswered, live — an answered value drops out, which is how the
   *  dialog moves on. */
  pending: PendingValue[];
  /** `values` empty: drop it from every cell that holds it. */
  onAnswer: (key: string, values: string[]) => void;
  onClose: () => void;
}) {
  // Skipping moves past a value without answering it; it comes round again at the end.
  const [skipped, setSkipped] = useState<string[]>([]);
  // The values picked for the current one, or null for its guess.
  const [picked, setPicked] = useState<string[] | null>(null);
  const [answered, setAnswered] = useState(0);

  if (!open) return null;

  const order = [
    ...pending.filter((p) => !skipped.includes(p.key)),
    ...skipped.map((k) => pending.find((p) => p.key === k)).filter((p): p is PendingValue => !!p),
  ];
  const current = order[0];
  const chosen = options.filter((o) => (picked ?? current?.guess ?? []).includes(o));

  const answer = (values: string[]) => {
    if (!current) return;
    onAnswer(current.key, values);
    setSkipped((s) => s.filter((k) => k !== current.key));
    setPicked(null);
    setAnswered((n) => n + 1);
  };
  const skip = () => {
    if (!current) return;
    setSkipped((s) => [...s.filter((k) => k !== current.key), current.key]);
    setPicked(null);
  };
  const toggle = (o: string) =>
    setPicked(chosen.includes(o) ? chosen.filter((c) => c !== o) : [...chosen, o]);
  const close = () => {
    setSkipped([]);
    setPicked(null);
    setAnswered(0);
    onClose();
  };

  return (
    <Dialog open onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
        {label} values not on the list
        {/* Closing answers nothing: whatever is left stays flagged, and reopening picks up
            where the list stands. */}
        <Tooltip title="Close — anything not answered stays flagged" arrow>
          <IconButton
            size="small"
            onClick={close}
            aria-label="Close"
            sx={{ ml: "auto", mr: -1, color: "text.secondary", "&:hover": { color: "text.primary" } }}
          >
            <X size={18} />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        {!current ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 2 }}>
            <Box sx={{ color: "success.main", display: "inline-flex" }}>
              <Check size={18} />
            </Box>
            <Typography sx={{ fontSize: 14 }}>
              {answered
                ? `Done — ${answered} ${answered === 1 ? "value" : "values"} answered. Every ${label} value is on the list.`
                : `Every ${label} value is on the list.`}
            </Typography>
          </Box>
        ) : (
          <>
            <Typography sx={{ fontSize: 12, color: "text.secondary", mb: 2 }}>
              {order.length} {order.length === 1 ? "value" : "values"} left · each answer applies to every row
              with that value, on every tab
            </Typography>

            <Typography sx={LABEL_SX}>
              In the list · {current.rows} {current.rows === 1 ? "row" : "rows"}
            </Typography>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 2, wordBreak: "break-word" }}>
              {current.value}
            </Typography>

            <Typography sx={LABEL_SX}>
              {current.guess.length && picked === null ? "Suggested — change it if it's wrong" : "Use instead"}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }} role="group" aria-label="Use instead">
              {options.map((o) => {
                const on = chosen.includes(o);
                return (
                  <Chip
                    key={o}
                    label={o}
                    size="small"
                    clickable
                    aria-pressed={on}
                    color={on ? "success" : "default"}
                    variant={on ? "filled" : "outlined"}
                    icon={on ? <Check size={12} /> : undefined}
                    onClick={() => toggle(o)}
                  />
                );
              })}
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
        {!current ? (
          <Button variant="contained" sx={primaryBtn} onClick={close}>
            Close
          </Button>
        ) : (
          <>
            {order.length > 1 && (
              <Button sx={{ ...quietBtn, mr: "auto" }} onClick={skip}>
                Skip for now
              </Button>
            )}
            <Tooltip title={`Take “${current.value}” out of every cell that has it`} arrow>
              <Button sx={quietBtn} onClick={() => answer([])}>
                Remove it
              </Button>
            </Tooltip>
            <Button variant="contained" sx={primaryBtn} disabled={!chosen.length} onClick={() => answer(chosen)}>
              {chosen.length ? `Use ${chosen.join(MULTI_SEPARATOR)}` : "Pick a value"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

const LABEL_SX = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.14em",
  textTransform: "uppercase" as const,
  color: "text.disabled",
  mb: 0.6,
};

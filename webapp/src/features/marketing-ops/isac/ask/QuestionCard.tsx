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

import { Box, ButtonBase, Chip, IconButton, Paper, Typography } from "@wso2/oxygen-ui";
import { Sparkles, X } from "@wso2/oxygen-ui-icons-react";
import type { Question, QuestionOption } from "./askTypes";

const OPTION_SX = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "flex-start",
  gap: 1.25,
  width: "100%",
  textAlign: "left",
  px: 1.25,
  py: 0.9,
  borderRadius: 1.5,
  border: 1,
  borderColor: "divider",
  "&:hover": { bgcolor: "action.hover", borderColor: "primary.main" },
} as const;

/** A question the agent asked, docked above the composer until it's answered. */
export default function QuestionCard({
  question,
  onPick,
  onOther,
  otherActive = false,
  onDismiss,
  isDisabled,
}: {
  question: Question;
  onPick: (o: QuestionOption) => void;
  onOther?: () => void;
  otherActive?: boolean;
  /** Absent for a card that stays in its message, like the contact-source choice. */
  onDismiss?: () => void;
  isDisabled?: (o: QuestionOption) => boolean;
}) {
  return (
    <Paper variant="outlined" role="group" aria-label={question.question} sx={{ p: 1.5, mb: 1.25, borderColor: "primary.main" }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 1 }}>
        <Box component="span" sx={{ color: "primary.main", mt: "2px" }}>
          <Sparkles size={16} />
        </Box>
        <Typography variant="subtitle2" sx={{ flex: 1 }}>
          {question.question}
        </Typography>
        {onDismiss && (
          <IconButton size="small" aria-label="Close question" onClick={onDismiss}>
            <X size={16} />
          </IconButton>
        )}
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        {question.options.map((o, i) => (
          <ButtonBase
            key={i}
            disabled={isDisabled?.(o)}
            onClick={() => onPick(o)}
            sx={{ ...OPTION_SX, ...(o.recommended && { borderColor: "primary.main" }), "&.Mui-disabled": { opacity: 0.5 } }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, minWidth: 16 }}>
              {i + 1}
            </Typography>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {o.label}
                </Typography>
                {o.recommended && <Chip size="small" color="primary" variant="outlined" label="Recommended" />}
              </Box>
              {o.description && (
                <Typography variant="caption" color="text.secondary">
                  {o.description}
                </Typography>
              )}
            </Box>
          </ButtonBase>
        ))}
        {onOther && (
          <ButtonBase onClick={onOther} sx={{ ...OPTION_SX, borderStyle: "dashed", ...(otherActive && { borderColor: "primary.main" }) }}>
            <Typography variant="caption" sx={{ fontWeight: 700, minWidth: 16 }}>
              …
            </Typography>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                Something else
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {otherActive ? "Type your answer in the box below." : "Tell me in your own words."}
              </Typography>
            </Box>
          </ButtonBase>
        )}
      </Box>
    </Paper>
  );
}

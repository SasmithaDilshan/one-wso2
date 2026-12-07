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
import type { JSX } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { MenuItem, Stack, TextField, Typography } from "@wso2/oxygen-ui";
import { CalendarClockIcon } from "@wso2/oxygen-ui-icons-react";
import SectionCard from "@features/sales/cado2/components/section-card/SectionCard";
import { PAYMENT_TERMS_DAYS, type DraftFormValues } from "@features/sales/cado2/quotes/form/draftForm";

/**
 * How many days the customer has to pay each invoice (D86: its own card on Commercials, every quote).
 * "See Special Terms" (D186) points at the special terms, on the Legal step; the CFO approves it.
 */
export default function PaymentTermsCard(): JSX.Element {
  const { control } = useFormContext<DraftFormValues>();
  const terms = useWatch({ control, name: "netTermsDays" });
  return (
    <SectionCard title="Payment Terms" icon={<CalendarClockIcon size={18} />}>
      <Stack spacing={1}>
        <Controller
          name="netTermsDays"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              select
              label="Payment terms"
              size="small"
              sx={{ minWidth: 200, alignSelf: "flex-start" }}
              required
              helperText="Days the customer has to pay each invoice"
            >
              {PAYMENT_TERMS_DAYS.map((d) => (
                <MenuItem key={d} value={d}>
                  {d} days
                </MenuItem>
              ))}
              <MenuItem value="SPECIAL_TERMS">See Special Terms</MenuItem>
            </TextField>
          )}
        />
        {terms === "SPECIAL_TERMS" ? (
          <Typography variant="body2" color="text.secondary">
            Describe the payment terms in the special terms, on the Legal step.
          </Typography>
        ) : null}
      </Stack>
    </SectionCard>
  );
}

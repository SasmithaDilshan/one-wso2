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
import { Accordion, AccordionDetails, AccordionSummary, Stack, Typography } from "@wso2/oxygen-ui";
import { ChevronDown } from "@wso2/oxygen-ui-icons-react";
import IsacShell from "../components/IsacShell";
import CsvUpload from "./CsvUpload";
import { useCsvUploadState } from "./csvUploadState";
import DailySync from "./DailySync";
import ManualSync from "./ManualSync";
import { useIsacIsAdmin } from "./useIngestion";

export default function IsacIngestionPage() {
  return (
    <IsacShell
      title="Data Ingestion"
      subtitle="Keep ISAC's data current: the daily sync, a sync of one source on demand, and CSV upload when a source's API is unavailable."
    >
      <Ingestion />
    </IsacShell>
  );
}

function Ingestion() {
  const isAdmin = useIsacIsAdmin();
  const csv = useCsvUploadState();
  return (
    <Stack spacing={2}>
      <DailySync isAdmin={isAdmin} />
      <Fold title="Manual sync" hint="Use when the daily sync fails, or to refresh one source now.">
        <ManualSync isAdmin={isAdmin} />
      </Fold>
      <Fold title="CSV upload" hint="Last resort: upload a CSV when a source's API sync is unavailable.">
        <CsvUpload state={csv} />
      </Fold>
    </Stack>
  );
}

// Closed sections aren't mounted, so they don't poll; what must outlive a collapse lives above.
function Fold({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <Accordion variant="outlined" disableGutters slotProps={{ transition: { unmountOnExit: true } }}>
      <AccordionSummary expandIcon={<ChevronDown size={18} />}>
        <Typography component="h2" variant="subtitle1">
          {title}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {hint}
        </Typography>
        {children}
      </AccordionDetails>
    </Accordion>
  );
}

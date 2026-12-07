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

import { Stack } from "@wso2/oxygen-ui";
import { IsacAdminPage } from "./AdminParts";
import EnrichBackfillCard from "./EnrichBackfillCard";
import LeadBackfillCard from "./LeadBackfillCard";
import LeadSyncCard from "./LeadSyncCard";
import StageAlertsCard from "./StageAlertsCard";

/** ISAC's admin data tasks: the Maintenance tab of ISAC's Data Management. */
export default function IsacDataManagementPage() {
  return (
    <IsacAdminPage
      title="ISAC Data Management"
      subtitle="ISAC's data maintenance: lead backfill, enrichment, the Salesforce sync and stage alerts. Every task is safe to re-run; none overwrites existing data."
    >
      <Stack spacing={2}>
        <LeadBackfillCard />
        <EnrichBackfillCard />
        <LeadSyncCard />
        <StageAlertsCard />
      </Stack>
    </IsacAdminPage>
  );
}

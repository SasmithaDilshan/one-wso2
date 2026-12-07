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

import { useState, type ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import { Box, Tab, Tabs } from "@wso2/oxygen-ui";
import RoutedTabs from "@components/routed-tabs/RoutedTabs";
import { isacServiceUrls as urls } from "@config/apiConfig";
import IsacShell from "../components/IsacShell";
import { G2_PRODUCTS } from "../ingestion/syncFormat";
import LinkedInCampaigns from "./LinkedInCampaigns";
import LinkedInStats from "./LinkedInStats";
import {
  CERTIFICATION_COLUMNS,
  G2_INTENT_COLUMNS,
  PARDOT_LEAD_COLUMNS,
  PARDOT_SNAPSHOT_COLUMNS,
  SF_ACCOUNT_COLUMNS,
  type SignalRow,
} from "./signalColumns";
import SignalTable from "./SignalTable";

const SIGNALS_PATH = "/marketing-ops/isac/signals";

const SOURCES: { segment: string; label: string; view: () => ReactNode }[] = [
  {
    segment: "sf-accounts",
    label: "SF Accounts",
    view: () => (
      <SignalTable<SignalRow>
        label="Salesforce accounts"
        url={urls.signals.sfAccounts}
        columns={SF_ACCOUNT_COLUMNS}
        defaultSort={{ field: "raw_company_name", dir: "asc" }}
        searchPlaceholder="Search account name or Salesforce ID"
        region
      />
    ),
  },
  {
    segment: "certifications",
    label: "Certifications",
    view: () => (
      <SignalTable<SignalRow>
        label="certifications"
        url={urls.signals.certifications}
        columns={CERTIFICATION_COLUMNS}
        defaultSort={{ field: "awarded_date", dir: "desc" }}
        region
      />
    ),
  },
  {
    segment: "pardot-leads",
    label: "Pardot Leads",
    view: () => (
      <SignalTable<SignalRow>
        label="Pardot leads"
        url={urls.signals.pardotLeads}
        columns={PARDOT_LEAD_COLUMNS}
        defaultSort={{ field: "last_activity_at", dir: "desc" }}
        region
      />
    ),
  },
  {
    segment: "pardot-snapshots",
    label: "Pardot Snapshots",
    view: () => (
      <SignalTable<SignalRow>
        label="Pardot snapshots"
        url={urls.signals.pardotSnapshots}
        columns={PARDOT_SNAPSHOT_COLUMNS}
        defaultSort={{ field: "snapshot_date", dir: "desc" }}
        region
      />
    ),
  },
  { segment: "linkedin-campaigns", label: "LinkedIn Campaigns", view: () => <LinkedInCampaigns /> },
  { segment: "linkedin-stats", label: "LinkedIn Stats", view: () => <LinkedInStats /> },
  { segment: "g2-signals", label: "G2 Signals", view: () => <G2Signals /> },
];

export default function IsacSignalDataPage() {
  const { source } = useParams();
  const current = SOURCES.find((s) => s.segment === source);
  if (!current) return <Navigate to={`${SIGNALS_PATH}/${SOURCES[0].segment}`} replace />;

  return (
    <IsacShell
      title="Signal Data"
      subtitle="The raw records ISAC ingests from each source, as they were synced or uploaded."
    >
      <Box sx={{ mb: 2 }}>
        <RoutedTabs basePath={SIGNALS_PATH} tabs={SOURCES} ariaLabel="Signal sources" scrollable />
      </Box>
      {/* A new source starts with fresh sorting and filters. */}
      <Box key={current.segment}>{current.view()}</Box>
    </IsacShell>
  );
}

function G2Signals() {
  const [product, setProduct] = useState(G2_PRODUCTS[0]);
  return (
    <Box>
      <Tabs value={product} onChange={(_e, v: string) => setProduct(v)} sx={{ mb: 2 }}>
        {G2_PRODUCTS.map((p) => (
          <Tab key={p} value={p} label={p.replace("WSO2 ", "")} />
        ))}
      </Tabs>
      <SignalTable<SignalRow>
        key={product}
        label={`G2 intent signals for ${product}`}
        url={urls.signals.g2Intent}
        columns={G2_INTENT_COLUMNS}
        defaultSort={{ field: "last_seen", dir: "desc" }}
        params={{ cf_wso2_product: product }}
        region
      />
    </Box>
  );
}

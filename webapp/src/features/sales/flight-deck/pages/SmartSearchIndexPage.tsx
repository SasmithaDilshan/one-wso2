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

import { useState } from "react";
import { Alert, Box, Button, Skeleton, Stack, Tab, Tabs, Typography } from "@wso2/oxygen-ui";
import { DatabaseIcon } from "@wso2/oxygen-ui-icons-react";
import { useFlightDeckBasis } from "../api/useFlightDeckHome";
import IndexExistingTab from "../admin/IndexExistingTab";
import UnindexedContentTab from "../admin/UnindexedContentTab";
import { useFlightDeckAdminGate } from "../admin/useFlightDeckAdminGate";

type TabId = "unindexed" | "existing";

export default function SmartSearchIndexPage() {
  const { configured } = useFlightDeckBasis();
  const gate = useFlightDeckAdminGate(true);
  const [tab, setTab] = useState<TabId>("unindexed");

  let body: React.ReactNode;
  if (!configured) {
    body = (
      <Alert severity="info">
        Flight Deck isn&apos;t connected yet. Set <code>ONE_WSO2_SMART_SEARCH_BACKEND_URL</code> in <code>public/config.js</code> and reload.
      </Alert>
    );
  } else if (gate.isResolving) {
    body = <Box aria-busy="true" aria-label="Checking your access"><Skeleton variant="rectangular" height={160} sx={{ borderRadius: 1.5 }} /></Box>;
  } else if (gate.isError) {
    body = <Alert severity="warning" action={<Button color="inherit" size="small" onClick={gate.retry}>Retry</Button>}>Couldn&apos;t check your access to this screen.</Alert>;
  } else if (!gate.isAdmin) {
    body = <Alert severity="info">This screen is for Flight Deck admins.</Alert>;
  } else {
    body = (
      <>
        <Tabs value={tab} onChange={(_, v: TabId) => setTab(v)} aria-label="Smart Search Index" sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}>
          <Tab value="unindexed" label="Unindexed Content" />
          <Tab value="existing" label="Index Existing Content" />
        </Tabs>
        {tab === "unindexed" ? <UnindexedContentTab /> : <IndexExistingTab />}
      </>
    );
  }

  return (
    <Box sx={{ width: "100%", maxWidth: 1100, mx: "auto" }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 3 }}>
        <Box sx={{ width: 48, height: 48, borderRadius: "14px", display: "grid", placeItems: "center", color: "info.main", bgcolor: "action.hover", flexShrink: 0 }}>
          <DatabaseIcon size={24} aria-hidden />
        </Box>
        <Box>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>Smart Search Index</Typography>
          <Typography color="text.secondary">See what Smart Search couldn&apos;t read, and have it read the content it hasn&apos;t indexed yet.</Typography>
        </Box>
      </Stack>
      {body}
    </Box>
  );
}

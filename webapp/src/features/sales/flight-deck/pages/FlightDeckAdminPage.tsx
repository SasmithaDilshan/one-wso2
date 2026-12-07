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

import ScrollToTop from "../components/ScrollToTop";
import { useState } from "react";
import { Alert, Box, Button, Skeleton, Snackbar, Stack, Tab, Tabs, Typography } from "@wso2/oxygen-ui";
import { LayoutDashboardIcon } from "@wso2/oxygen-ui-icons-react";
import { useFlightDeckBasis } from "../api/useFlightDeckHome";
import AdminLibraryTab from "../admin/AdminLibraryTab";
import PagesAdminTab from "../admin/PagesAdminTab";
import FlightDeckLayoutTab from "../admin/FlightDeckLayoutTab";
import SectionsAdminTab from "../admin/SectionsAdminTab";
import TestimonialsAdminTab from "../admin/TestimonialsAdminTab";
import { useFlightDeckAdminGate } from "../admin/useFlightDeckAdminGate";

type TabId = "layout" | "content" | "pages" | "sections" | "testimonials";

export default function FlightDeckAdminPage() {
  const { configured } = useFlightDeckBasis();
  const gate = useFlightDeckAdminGate(true);
  const [message, setMessage] = useState<{ text: string; severity: "success" | "error" } | null>(null);
  const [tab, setTab] = useState<TabId>("layout");

  const notify = (text: string, severity: "success" | "error") => setMessage({ text, severity });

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
        <Tabs value={tab} onChange={(_, v: TabId) => setTab(v)} aria-label="Flight Deck" variant="scrollable" scrollButtons="auto" sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}>
          <Tab value="layout" label="Flight Deck layout" />
          <Tab value="content" label="Content" />
          <Tab value="pages" label="Pages" />
          <Tab value="sections" label="Sections" />
          <Tab value="testimonials" label="Customer testimonials" />
        </Tabs>
        {tab === "layout" && <FlightDeckLayoutTab onMessage={notify} />}
        {tab === "content" && <AdminLibraryTab onMessage={notify} />}
        {tab === "pages" && <PagesAdminTab onMessage={notify} />}
        {tab === "sections" && <SectionsAdminTab onMessage={notify} />}
        {tab === "testimonials" && <TestimonialsAdminTab onMessage={notify} />}
      </>
    );
  }

  return (
    <Box sx={{ width: "100%", maxWidth: 1400, mx: "auto" }}>
      <ScrollToTop />
      <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 3 }}>
        <Box sx={{ width: 48, height: 48, borderRadius: "14px", display: "grid", placeItems: "center", color: "info.main", bgcolor: "action.hover", flexShrink: 0 }}>
          <LayoutDashboardIcon size={24} aria-hidden />
        </Box>
        <Box>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>Flight Deck Editor</Typography>
          <Typography color="text.secondary">Add and change what Flight Deck shows: its Home layout, contents, pages, sections and customer testimonials.</Typography>
        </Box>
      </Stack>
      {body}
      <Snackbar open={message !== null} autoHideDuration={5000} onClose={() => setMessage(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {message ? <Alert severity={message.severity} variant="filled" onClose={() => setMessage(null)}>{message.text}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}

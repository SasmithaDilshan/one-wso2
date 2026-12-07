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
import { Box } from "@wso2/oxygen-ui";
import { FlightScene } from "../flight/art";
import type { FlightDeckContent } from "../api/flightDeckTypes";
import { pictureOf } from "../util/contentPicture";
import { lookOf } from "../util/contentLook";

/** The item itself isn't framed here: at this size it could not be read. */
export default function MiniCover({ item }: { item: FlightDeckContent }) {
  const picture = pictureOf(item);
  const [failed, setFailed] = useState<string | null>(null);
  if (picture.kind === "scene") return <FlightScene scene={picture.scene} pick={String(item.contentId)} />;
  if (picture.kind === "image" && failed !== picture.url) {
    return <Box component="img" src={picture.url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(picture.url)} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
  }
  const { scene, accent } = lookOf(item);
  return <FlightScene scene={scene} accent={accent} pick={String(item.contentId)} />;
}

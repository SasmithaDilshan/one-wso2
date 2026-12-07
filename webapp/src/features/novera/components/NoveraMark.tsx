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
import { Box } from "@wso2/oxygen-ui";

/** Novera's colours: the orange gradient of its mark and its send button. */
export const NOVERA_GRADIENT = "linear-gradient(135deg, #ff7300 0%, #ff9a6e 55%, #ffb88c 100%)";

/** Novera's mark: a round orange gradient, with an optional glow. */
export default function NoveraMark({ size, glow = false }: { size: number; glow?: boolean }): JSX.Element {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        flexShrink: 0,
        background: NOVERA_GRADIENT,
        boxShadow: glow ? "0 0 0 3px rgba(255,115,0,.12), 0 4px 14px rgba(255,115,0,.35)" : "none",
      }}
    />
  );
}

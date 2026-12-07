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


import { useCallback, useState } from "react";
import { CSV_SOURCES, G2_PRODUCTS } from "./syncFormat";

export interface CsvState {
  key: string;
  product: string;
  importId: number | null;
  uploading: boolean;
  uploadError: unknown;
}

export interface CsvStateHandle {
  value: CsvState;
  update: (patch: Partial<CsvState>) => void;
}

// Owned by the page, so collapsing the section can't lose an accepted import.
export function useCsvUploadState(): CsvStateHandle {
  const [value, setValue] = useState<CsvState>({
    key: CSV_SOURCES[0].key,
    product: G2_PRODUCTS[0],
    importId: null,
    uploading: false,
    uploadError: null,
  });
  const update = useCallback((patch: Partial<CsvState>) => setValue((prev) => ({ ...prev, ...patch })), []);
  return { value, update };
}

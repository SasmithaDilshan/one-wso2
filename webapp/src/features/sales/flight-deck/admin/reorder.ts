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

import { arrayMove } from "@dnd-kit/sortable";

/** The ids with `activeId` moved to where `overId` is, or null when nothing moves: either id is not in the list, or they are the same. */
export function movedOrder(ids: readonly number[], activeId: number, overId: number): number[] | null {
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return null;
  return arrayMove([...ids], from, to);
}

/** For pages: numbered upwards from 1, so the top page is 1. */
export const pageOrderPayload = (ids: readonly number[]): Record<string, unknown> => ({ reorderRoutes: ids.map((routeId, i) => ({ routeId, routeOrder: i + 1 })) });

/** For the sections of one page: numbered downwards from the count less one to 0, so the top section has the biggest number. */
export const sectionOrderPayload = (ids: readonly number[]): Record<string, unknown> => ({ reorderSections: ids.map((sectionId, i) => ({ sectionId, sectionOrder: ids.length - 1 - i })) });

/** For the contents of one section or one page (`scope`): numbered downwards from the count to 1, so the top content has the biggest number. */
export const contentOrderPayload = (ids: readonly number[], scope: { sectionId: number } | { routeId: number }): Record<string, unknown> => ({
  reorderContents: ids.map((contentId, i) => ({ contentId, contentOrder: ids.length - i })),
  ...scope,
});

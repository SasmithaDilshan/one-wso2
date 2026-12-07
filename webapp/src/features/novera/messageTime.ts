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

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const dateYearFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

/**
 * When a chat message was sent: the time for today, and the date too for an
 * older one (chats are kept for 30 days, so "09:15" alone could be weeks ago).
 */
export function messageTime(at: string, now = new Date()): string {
  const d = new Date(at);
  const time = timeFormat.format(d);
  if (d.toDateString() === now.toDateString()) return time;
  const date = (d.getFullYear() === now.getFullYear() ? dateFormat : dateYearFormat).format(d);
  return `${date}, ${time}`;
}

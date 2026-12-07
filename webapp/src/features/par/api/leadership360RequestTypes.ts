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

// PAR admins asking for Leadership 360° feedback on the leadership team in
// bulk, during a PAR 2.0 cycle's 360° window. Mirrors the backend's
// Leadership360Request* types.

/** The most leaders one send asks for: PAR admins go through the leadership team ten at a time. */
export const LEADERS_PER_SEND = 10;

/** Someone who may be asked about a leader. */
export interface Leadership360Candidate {
  workEmail: string;
  employeeName: string;
  jobRole?: string | null;
  employeeThumbnail?: string | null;
  /** Asked already in the cycle (whatever the request's status or who asked), or already gave the leader named
   * feedback: listed, never asked again. */
  alreadyAsked: boolean;
}

/** One of the leader's leadership groups: its other members. */
export interface Leadership360GroupCandidates {
  title: string;
  people: Leadership360Candidate[];
}

/** A member of the leadership team and the people to ask about them. Nobody is listed twice, and never the leader,
 * their PAR lead or the PAR admin asking. */
export interface Leadership360RequestLeader {
  workEmail: string;
  employeeName: string;
  jobRole?: string | null;
  employeeThumbnail?: string | null;
  managerEmail?: string | null;
  managerName?: string | null;
  /** Their PAR lead in the cycle (lower case), who can't be asked. */
  parLeadEmail?: string | null;
  /** One list per leadership group they're in, most senior first. */
  groups: Leadership360GroupCandidates[];
  peerLeads: Leadership360Candidate[];
  directReports: Leadership360Candidate[];
  /** Some peer leads are in the group lists instead. */
  peerLeadsInGroups: boolean;
  /** Some direct reports are in the group lists instead. */
  directReportsInGroups: boolean;
}

/** GET .../leadership-360-requests */
export interface Leadership360RequestList {
  leaders: Leadership360RequestLeader[];
}

/** GET .../leadership-360-requests/{leaderEmail}/calendar-suggestions: the first 8, anyone already asked marked. */
export interface Leadership360CalendarSuggestions {
  /** The first day of the meetings counted (YYYY-MM-DD). */
  meetingsSince: string;
  people: Leadership360Candidate[];
}

/** One leader in POST .../leadership-360-requests. */
export interface Leadership360RequestBatchItem {
  leaderEmail: string;
  reviewerEmails: string[];
}

/** What one leader's requests came to. */
export interface Leadership360RequestResult {
  leaderEmail: string;
  /** How many people were asked about the leader in this send. */
  requested: number;
  /** The people sent for the leader who were left out because they had been asked already. */
  alreadyAsked: string[];
  /** Why none were asked, when the leader's requests couldn't be made. */
  error?: string;
}

/** What a send came to: one result per leader sent, a leader's error never stopping the others. */
export interface Leadership360RequestResults {
  results: Leadership360RequestResult[];
}

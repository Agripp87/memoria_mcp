/**
 * Google Gmail adapter — reads email via the Gmail API.
 *
 * Advantages over generic IMAP:
 *   - Uses Google OAuth 2.0 (no app-specific passwords)
 *   - Access to Gmail labels, categories, importance markers
 *   - Shared auth with Calendar and Drive adapters
 *   - Better structured data (envelope, headers, snippets)
 *
 * Requires: googleapis npm package (auto-installed)
 */

import type { SourceAdapter, AdapterInfo, AdapterConfig, RawEvent } from "./base.js";
import { estimateImportance, classifyPrivacy, firstValidIso } from "./base.js";
import { getGoogleAuth, extractGoogleAuthConfig } from "./google-auth.js";
import { importDependency } from "../deps.js";

export class GoogleGmailAdapter implements SourceAdapter {
  readonly info: AdapterInfo = {
    id: "google-gmail",
    name: "Gmail (Google)",
    description:
      "Collects email from Gmail using the Google API. Reads subjects, snippets, and labels. Supports label filtering.",
    platforms: ["macos", "linux", "windows"],
    dependencies: ["googleapis"],
    requiredPermissions: [
      "Google OAuth 2.0 credentials (client_id, client_secret, refresh_token)",
      "Gmail API enabled in Google Cloud Console",
    ],
    builtIn: true,
    shownSettings: ["google_client_id", "labels", "excludeLabels"],
    defaultConfig: {
      enabled: false,
      pollIntervalSec: 300, // 5 minutes
      importanceThreshold: 3,
      settings: {
        google_client_id: "",
        google_client_secret: "",
        google_refresh_token: "",
        labels: ["INBOX"], // Gmail labels to poll
        excludeLabels: ["SPAM", "TRASH", "CATEGORY_PROMOTIONS"],
        maxResults: 50,
        includeSpamTrash: false,
      },
    },
  };

  private gmail: any = null;
  /** Label name or id, lower-cased → label id; null until first loaded. */
  private labelIndex: Map<string, string> | null = null;
  private checkpoint: string = ""; // historyId for incremental sync
  private config!: AdapterConfig;

  async init(config: AdapterConfig): Promise<void> {
    this.config = config;
    const authConfig = extractGoogleAuthConfig(config.settings as Record<string, any>);
    const auth = await getGoogleAuth(authConfig);

    const { google } = await importDependency<typeof import("googleapis")>("googleapis");
    this.gmail = google.gmail({ version: "v1", auth });

    // Get initial historyId if no checkpoint
    if (!this.checkpoint) {
      try {
        const profile = await this.gmail.users.getProfile({ userId: "me" });
        this.checkpoint = String(profile.data.historyId || "");
      } catch (err: any) {
        throw new Error(
          `Gmail API connection failed: ${err.message}. ` +
            "Ensure the Gmail API is enabled in your Google Cloud Console.",
          { cause: err },
        );
      }
    }
  }

  async poll(): Promise<RawEvent[]> {
    if (!this.gmail) return [];

    // Names for the list fallback (Gmail search takes names), ids for history.
    const labelNames = (this.config.settings?.labels as string[]) ?? ["INBOX"];
    const labels = await this.resolveLabels(labelNames);
    const excludeLabels = normalizeExcludeLabels(
      (this.config.settings?.excludeLabels as string[]) ?? ["SPAM", "TRASH", "CATEGORY_PROMOTIONS"],
    );
    const maxResults = (this.config.settings?.maxResults as number) ?? 50;
    const events: RawEvent[] = [];

    try {
      // Use history-based incremental sync if we have a checkpoint
      if (this.checkpoint) {
        const historyEvents = await this.pollHistory(
          this.checkpoint,
          labels,
          excludeLabels,
          maxResults,
        );
        events.push(...historyEvents);
      } else {
        // Fallback: list recent messages
        const listEvents = await this.pollList(labelNames, excludeLabels, maxResults);
        events.push(...listEvents);
      }
    } catch (err: any) {
      // historyId expired — fall back to list
      if (err.code === 404 || err.message?.includes("historyId")) {
        process.stderr.write("Memoria: Gmail historyId expired, falling back to list\n");
        const listEvents = await this.pollList(labelNames, excludeLabels, maxResults);
        events.push(...listEvents);
      } else {
        // Propagate: the daemon backs off, surfaces the error and restores
        // the cursor, instead of this poll reporting "no new mail".
        throw new Error(`Gmail poll failed: ${err.message}`, { cause: err });
      }
    }

    return events;
  }

  /**
   * Configured labels as Gmail label ids. Users write label names ("Work"),
   * but history records and the history filter carry ids ("Label_12"), so a
   * name matched nothing. System labels (INBOX, STARRED) are their own ids.
   * A label that cannot be resolved is kept as written.
   */
  private async resolveLabels(labels: string[]): Promise<string[]> {
    if (!this.labelIndex) {
      try {
        const res = await this.gmail.users.labels.list({ userId: "me" });
        const index = new Map<string, string>();
        for (const l of res.data.labels || []) {
          if (!l?.id) continue;
          index.set(String(l.id).toLowerCase(), l.id);
          if (l.name) index.set(String(l.name).toLowerCase(), l.id);
        }
        this.labelIndex = index;
      } catch (err: any) {
        // Not cached: retried next poll.
        process.stderr.write(`Memoria Gmail: could not list labels: ${err.message}\n`);
        return labels;
      }
    }
    return labels.map((l) => this.labelIndex!.get(String(l).toLowerCase()) ?? l);
  }

  // ── History-based incremental sync ─────────────────────────

  private async pollHistory(
    startHistoryId: string,
    labels: string[],
    excludeLabels: string[],
    maxResults: number,
  ): Promise<RawEvent[]> {
    const events: RawEvent[] = [];
    const messageIds: string[] = [];

    // The cursor only moves past history records whose messages were all
    // taken. It used to jump to response.historyId (the mailbox's CURRENT
    // history id) after the first page, and messages beyond maxResults
    // were sliced off, so 120 mails arriving during a laptop sleep lost 70
    // for good. Records come oldest first, and startHistoryId is exclusive.
    let cursor = startHistoryId;
    let pageToken: string | undefined;
    let full = false;
    let currentHistoryId: string | undefined;
    do {
      const response = await this.gmail.users.history.list({
        userId: "me",
        startHistoryId,
        // The API filters by one label at most; with several, the filter
        // below keeps a message carrying any of them. It used to keep
        // every message in the mailbox.
        labelId: labels.length === 1 ? labels[0] : undefined,
        historyTypes: ["messageAdded"],
        maxResults: Math.min(maxResults, 100),
        pageToken,
      });

      for (const record of response.data.history || []) {
        const ids: string[] = [];
        for (const msg of record.messagesAdded || []) {
          if (!msg.message?.id) continue;
          const msgLabels = (msg.message.labelIds || []).map((l: string) =>
            String(l).toUpperCase(),
          );
          // One label is filtered by the API itself.
          const wanted =
            labels.length <= 1 || labels.some((l) => msgLabels.includes(l.toUpperCase()));
          const excluded = msgLabels.some((l: string) => excludeLabels.includes(l));
          if (wanted && !excluded) ids.push(msg.message.id);
        }
        // Never split a record: take all of it, or stop before it so the
        // next poll starts here. A single record larger than the batch is
        // taken whole rather than stalling the cursor on it forever.
        if (messageIds.length > 0 && messageIds.length + ids.length > maxResults) {
          full = true;
          break;
        }
        messageIds.push(...ids);
        if (record.id) cursor = String(record.id);
      }

      currentHistoryId = response.data.historyId ? String(response.data.historyId) : undefined;
      pageToken = response.data.nextPageToken;
    } while (!full && pageToken);

    // Fetch message details. A failure throws (see fetchMessage) so the
    // daemon restores the cursor and the batch is retried.
    for (const msgId of messageIds) {
      const event = await this.fetchMessage(msgId);
      if (event) events.push(event);
    }

    // Everything up to the mailbox's current state was consumed: jump the
    // cursor there, past records that matched no message at all.
    this.checkpoint = !full && !pageToken && currentHistoryId ? currentHistoryId : cursor;
    return events;
  }

  // ── List-based fallback ────────────────────────────────────

  private async pollList(
    labels: string[],
    excludeLabels: string[],
    maxResults: number,
  ): Promise<RawEvent[]> {
    const events: RawEvent[] = [];

    // Take the mailbox's history id BEFORE listing, so mail that arrives
    // while the list is fetched is picked up by the next history poll
    // rather than skipped by a cursor taken afterwards.
    const profile = await this.gmail.users.getProfile({ userId: "me" });
    const historyIdBeforeList = profile.data.historyId ? String(profile.data.historyId) : "";

    // Build query to exclude unwanted labels
    const excludeQuery = excludeLabels
      .map((l) =>
        l.startsWith("CATEGORY_")
          ? `-category:${l.slice("CATEGORY_".length).toLowerCase()}`
          : `-label:${l.toLowerCase()}`,
      )
      .join(" ");
    const labelQuery = labels.map((l) => `label:${l.toLowerCase()}`).join(" OR ");
    const query = `(${labelQuery}) ${excludeQuery} newer_than:1d`;

    const response = await this.gmail.users.messages.list({
      userId: "me",
      q: query,
      maxResults,
    });

    const messages = response.data.messages || [];

    for (const msg of messages) {
      const event = await this.fetchMessage(msg.id);
      if (event) events.push(event);
    }

    if (historyIdBeforeList) this.checkpoint = historyIdBeforeList;

    return events;
  }

  // ── Fetch individual message ───────────────────────────────

  private async fetchMessage(messageId: string): Promise<RawEvent | null> {
    let msg: any;
    try {
      msg = await this.gmail.users.messages.get({
        userId: "me",
        id: messageId,
        format: "metadata",
        metadataHeaders: ["From", "To", "Subject", "Date"],
      });
    } catch (err: any) {
      // A message deleted since its history record was written is gone for
      // good; skip it. Anything else fails the poll so the cursor is
      // restored and the message retried, rather than silently lost.
      if (err.code === 404) return null;
      throw new Error(`Gmail fetch failed for ${messageId}: ${err.message}`, { cause: err });
    }
    // What the message itself holds is sender-controlled (a Date header
    // like "... CEST" does not parse). A problem there skips this message;
    // it used to fail every poll on it, stalling the source for good.
    try {
      return this.toEvent(messageId, msg);
    } catch (err: any) {
      process.stderr.write(`Memoria Gmail: skipped message ${messageId}: ${err.message}\n`);
      return null;
    }
  }

  private toEvent(messageId: string, msg: any): RawEvent | null {
    const headers = msg.data.payload?.headers || [];
    const getHeader = (name: string): string =>
      headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

    const from = getHeader("From");
    const to = getHeader("To");
    const subject = getHeader("Subject") || "(no subject)";
    const date = getHeader("Date");
    const snippet = msg.data.snippet || "";
    const labelIds = msg.data.labelIds || [];

    const timestamp = firstValidIso(date, msg.data.internalDate);

    // Extract sender name/address
    const fromMatch = from.match(/^(?:"?(.+?)"?\s)?<?([^>]+)>?$/);
    const fromName = fromMatch?.[1] || fromMatch?.[2] || from;
    const fromAddress = fromMatch?.[2] || from;

    const content = snippet ? `${subject} — ${snippet.slice(0, 300)}` : subject;

    const meta: Record<string, unknown> = {
      from: fromName,
      fromAddress,
      to,
      subject,
      labels: labelIds,
      isAutomated: /no-?reply|automated|noreply|mailer-daemon/i.test(fromAddress),
      isImportant: labelIds.includes("IMPORTANT"),
      isStarred: labelIds.includes("STARRED"),
      category: labelIds.find((l: string) => l.startsWith("CATEGORY_")) ?? null,
    };

    const importance = estimateImportance(content, meta);
    if (importance < this.config.importanceThreshold) return null;

    // Boost for Gmail importance markers
    let adjustedImportance = importance;
    if (meta.isImportant) adjustedImportance = Math.min(10, adjustedImportance + 1);
    if (meta.isStarred) adjustedImportance = Math.min(10, adjustedImportance + 2);

    const privacy = classifyPrivacy(content, meta);
    if (privacy === "local-only") return null;

    return {
      id: `gmail-${messageId}`,
      source: "google-gmail",
      eventType: "email_received",
      content: privacy === "summarize" ? `${subject} (from ${fromName})` : content,
      timestamp,
      meta,
      importanceEstimate: adjustedImportance,
      privacyTier: privacy,
    };
  }

  getCheckpoint(): string {
    return this.checkpoint;
  }

  setCheckpoint(cursor: string): void {
    this.checkpoint = cursor;
  }

  async destroy(): Promise<void> {
    this.gmail = null;
    // Don't clear shared auth — other Google adapters may be using it
  }
}

/**
 * Exclude labels as Gmail label ids, upper-cased. The inbox tabs are the
 * system labels CATEGORY_PROMOTIONS etc.; the default was "PROMOTIONS",
 * which no message carries, so promotional mail was collected. Configs
 * saved with the tab names keep working.
 */
const CATEGORY_TABS = new Set(["PROMOTIONS", "SOCIAL", "UPDATES", "FORUMS", "PERSONAL"]);
export function normalizeExcludeLabels(labels: unknown[]): string[] {
  return labels
    .map((l) => String(l).trim().toUpperCase())
    .filter(Boolean)
    .map((l) => (CATEGORY_TABS.has(l) ? `CATEGORY_${l}` : l));
}

export interface RawGmailMessage {
  id: string;
  senderName: string;
  sender: string;
  subject: string;
  preview: string;
  body: string;
  receivedAt: string;
  isRead: boolean;
  labelIds?: string[];
}

export type GmailSyncErrorCode =
  | 'MISSING_TOKEN'
  | 'TOKEN_EXPIRED'
  | 'MISSING_GMAIL_SCOPE'
  | 'API_DISABLED'
  | 'RATE_LIMITED'
  | 'UNKNOWN';

export interface GmailSyncError {
  code: GmailSyncErrorCode;
  status: number;
  message: string;
  details?: string;
  activationUrl?: string;
}

export interface GmailPageResult {
  messages: RawGmailMessage[];
  nextPageToken: string | null;
  resultSizeEstimate: number;
}

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

/**
 * Properly decodes Gmail's base64url strings as UTF-8 in both browser and Node environments,
 * preserving international currency symbols (e.g. ₹) and emojis (e.g. 😱).
 */
export function decodeBase64UrlUtf8(input: string): string {
  if (!input) return '';
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);

    if (typeof atob === 'function') {
      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    }

    // Node fallback for unit tests
    return Buffer.from(padded, 'base64').toString('utf-8');
  } catch {
    return '';
  }
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

export function extractBodyFromGmailPayload(payload: any): string {
  if (!payload) return '';

  const findPartByMime = (node: any, targetMime: string): string => {
    if (!node) return '';
    if (node.mimeType === targetMime && node.body?.data) {
      return decodeBase64UrlUtf8(node.body.data);
    }
    if (Array.isArray(node.parts)) {
      for (const part of node.parts) {
        const found = findPartByMime(part, targetMime);
        if (found) return found;
      }
    }
    return '';
  };

  const plainText = findPartByMime(payload, 'text/plain');
  if (plainText.trim()) return plainText.trim();

  const htmlText = findPartByMime(payload, 'text/html');
  if (htmlText.trim()) {
    return decodeHtmlEntities(
      htmlText
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
  }

  if (payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }

  return '';
}

export function parseSenderHeader(rawFrom: string): { senderName: string; sender: string } {
  const cleaned = (rawFrom || '').trim();
  const match = cleaned.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const cleanName = match[1].replace(/^["']|["']$/g, '').trim();
    return {
      senderName: cleanName || match[2].trim(),
      sender: match[2].trim(),
    };
  }
  return {
    senderName: cleaned || 'Unknown Sender',
    sender: cleaned || 'unknown@example.com',
  };
}

/**
 * Classifies Google Gmail API HTTP errors into actionable user-facing diagnostics.
 */
export function parseGmailApiError(status: number, rawBody: string): GmailSyncError {
  let parsed: any = null;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    // Non-JSON response
  }

  const errObj = parsed?.error || {};
  const errMessage: string = errObj.message || rawBody || `Gmail API error ${status}`;
  const errStatus: string = errObj.status || '';
  const reasons: string[] = Array.isArray(errObj.errors)
    ? errObj.errors.map((e: any) => String(e?.reason || ''))
    : [];
  const detailReasons: string[] = Array.isArray(errObj.details)
    ? errObj.details.map((d: any) => String(d?.reason || ''))
    : [];
  const allReasons = [...reasons, ...detailReasons, errStatus].join(' ').toLowerCase();
  const activationUrlMatch = errMessage.match(/https:\/\/console\.developers\.google\.com\/apis\/api\/gmail\.googleapis\.com[^\s"']*/i) ||
    rawBody.match(/https:\/\/console\.cloud\.google\.com\/apis\/library\/gmail\.googleapis\.com[^\s"']*/i);
  const activationUrl =
    errObj.details?.find((d: any) => d?.metadata?.activationUrl)?.metadata?.activationUrl ||
    activationUrlMatch?.[0];

  if (status === 401) {
    return {
      code: 'TOKEN_EXPIRED',
      status,
      message: 'Your Google OAuth session token expired. Click "Authorize Gmail" to reconnect.',
      details: errMessage,
    };
  }

  if (
    allReasons.includes('access_token_scope_insufficient') ||
    allReasons.includes('insufficientpermissions') ||
    errMessage.toLowerCase().includes('insufficient authentication scopes') ||
    errMessage.toLowerCase().includes('insufficient permission')
  ) {
    return {
      code: 'MISSING_GMAIL_SCOPE',
      status,
      message:
        'Google Sign-In succeeded, but Gmail read permission was not granted. Click "Grant Gmail Permission" and check the "View your email messages and settings" checkbox in the Google popup.',
      details: errMessage,
    };
  }

  if (
    allReasons.includes('service_disabled') ||
    allReasons.includes('accessnotconfigured') ||
    errMessage.toLowerCase().includes('has not been used in project') ||
    errMessage.toLowerCase().includes('it is disabled')
  ) {
    return {
      code: 'API_DISABLED',
      status,
      message:
        'The Gmail API is currently disabled on the linked Google Cloud project. Enable Gmail API in Google Cloud Console and retry.',
      details: errMessage,
      activationUrl,
    };
  }

  if (
    status === 429 ||
    allReasons.includes('ratelimitexceeded') ||
    allReasons.includes('userratelimitexceeded')
  ) {
    return {
      code: 'RATE_LIMITED',
      status,
      message: 'Gmail API rate limit reached momentarily. Wait a few seconds and try syncing again.',
      details: errMessage,
    };
  }

  return {
    code: 'UNKNOWN',
    status,
    message: `Gmail API returned HTTP ${status}: ${errMessage.slice(0, 240)}`,
    details: errMessage,
  };
}

/**
 * Verifies whether the current Google OAuth access token actually includes the gmail.readonly scope.
 */
export async function verifyGmailTokenScope(
  accessToken: string
): Promise<{ valid: boolean; hasGmailScope: boolean; scopes: string[]; error?: GmailSyncError }> {
  try {
    const resp = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!resp.ok) {
      if (resp.status === 400 || resp.status === 401) {
        return {
          valid: false,
          hasGmailScope: false,
          scopes: [],
          error: {
            code: 'TOKEN_EXPIRED',
            status: resp.status,
            message: 'Your Google access token is no longer active. Please re-authorize Gmail access.',
          },
        };
      }
      // If tokeninfo is temporarily unreachable, allow the Gmail API call itself to validate
      return { valid: true, hasGmailScope: true, scopes: [] };
    }

    const data = (await resp.json()) as { scope?: string };
    const scopes = (data.scope || '').split(/\s+/).filter(Boolean);
    const hasGmailScope = scopes.some(
      (s) =>
        s.includes('gmail.readonly') ||
        s.includes('gmail.modify') ||
        s.includes('mail.google.com')
    );

    if (!hasGmailScope) {
      return {
        valid: true,
        hasGmailScope: false,
        scopes,
        error: {
          code: 'MISSING_GMAIL_SCOPE',
          status: 403,
          message:
            'Your Google login did not include Gmail read permission. Click "Grant Gmail Permission" and check the "View your email messages and settings" box in the Google popup.',
          details: `Granted scopes: ${scopes.join(', ') || 'none'}`,
        },
      };
    }

    return { valid: true, hasGmailScope: true, scopes };
  } catch {
    return { valid: true, hasGmailScope: true, scopes: [] };
  }
}

async function fetchSingleGmailMessage(
  messageId: string,
  accessToken: string,
  attempt = 0
): Promise<RawGmailMessage | null> {
  const resp = await fetch(`${GMAIL_API_BASE}/messages/${messageId}?format=full`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if ((resp.status === 429 || resp.status === 403) && attempt < 3) {
    const text = await resp.text();
    const lower = text.toLowerCase();
    if (resp.status === 429 || lower.includes('ratelimit') || lower.includes('quota')) {
      const backoffMs = 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
      await new Promise((r) => setTimeout(r, backoffMs));
      return fetchSingleGmailMessage(messageId, accessToken, attempt + 1);
    }
    return null;
  }

  if (!resp.ok) return null;

  const msg = (await resp.json()) as any;
  const headers: { name: string; value: string }[] = msg.payload?.headers || [];
  const getHeader = (name: string) =>
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

  const rawFrom = getHeader('From');
  const { senderName, sender } = parseSenderHeader(rawFrom);
  const subject = decodeHtmlEntities((getHeader('Subject') || '(No Subject)').trim()) || '(No Subject)';
  const dateHeader = getHeader('Date');
  const parsedDate = dateHeader ? new Date(dateHeader) : null;
  const receivedAt =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : new Date(Number(msg.internalDate) || Date.now()).toISOString();

  const snippet = decodeHtmlEntities((msg.snippet || '').trim());
  const extractedBody = (extractBodyFromGmailPayload(msg.payload) || snippet || subject).trim();

  return {
    id: `gmail_${msg.id}`,
    senderName: (senderName || 'Campus Sender').slice(0, 200),
    sender: (sender || 'no-reply@campus.edu').slice(0, 256),
    subject: subject.slice(0, 500),
    preview: (snippet || extractedBody.slice(0, 220)).slice(0, 1000),
    body: (extractedBody || subject).slice(0, 15000),
    receivedAt,
    isRead: !(Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD')),
    labelIds: Array.isArray(msg.labelIds) ? msg.labelIds : [],
  };
}

/**
 * Fetches a page of up to 100 messages directly from Gmail API in browser,
 * streaming batches of ~18 messages to `onBatch` as they arrive so the user sees
 * their real Gmail inbox immediately without waiting 20+ seconds.
 */
export async function fetchGmailMessagesDirect(options: {
  accessToken: string;
  maxResults?: number;
  pageToken?: string | null;
  inboxOnly?: boolean;
  query?: string;
  onBatch?: (
    cumulativeMessages: RawGmailMessage[],
    progress: { fetched: number; totalInPage: number; resultSizeEstimate: number }
  ) => void;
}): Promise<GmailPageResult> {
  const {
    accessToken,
    maxResults = 100,
    pageToken,
    inboxOnly = true,
    query,
    onBatch,
  } = options;

  const params = new URLSearchParams();
  params.set('maxResults', String(Math.min(Math.max(maxResults, 1), 100)));
  if (inboxOnly) {
    params.set('labelIds', 'INBOX');
  }
  if (pageToken) {
    params.set('pageToken', pageToken);
  }
  if (query && query.trim()) {
    params.set('q', query.trim());
  }

  const listResp = await fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listResp.ok) {
    const errText = await listResp.text();
    throw parseGmailApiError(listResp.status, errText);
  }

  const listData = (await listResp.json()) as {
    messages?: { id: string }[];
    nextPageToken?: string;
    resultSizeEstimate?: number;
  };

  const messageRefs = listData.messages || [];
  const resultSizeEstimate = listData.resultSizeEstimate || messageRefs.length;

  if (messageRefs.length === 0) {
    return {
      messages: [],
      nextPageToken: listData.nextPageToken || null,
      resultSizeEstimate,
    };
  }

  // Fetch in safe waves of 6 concurrent requests (stays under Gmail's 250 quota units/sec limit)
  const orderedResults: Array<RawGmailMessage | null> = new Array(messageRefs.length).fill(null);
  const concurrency = 6;
  let nextIdx = 0;
  let completedCount = 0;
  let lastReportedCount = 0;

  const emitProgress = () => {
    if (!onBatch) return;
    const ready = orderedResults.filter((m): m is RawGmailMessage => m !== null);
    onBatch(ready, {
      fetched: completedCount,
      totalInPage: messageRefs.length,
      resultSizeEstimate,
    });
  };

  async function worker() {
    while (nextIdx < messageRefs.length) {
      const idx = nextIdx++;
      const ref = messageRefs[idx];
      try {
        orderedResults[idx] = await fetchSingleGmailMessage(ref.id, accessToken);
      } catch {
        orderedResults[idx] = null;
      }
      completedCount++;
      // Emit after first 12 messages (instant UI feedback!) and then every 20 messages
      if (
        onBatch &&
        (completedCount === 12 ||
          completedCount - lastReportedCount >= 20 ||
          completedCount === messageRefs.length)
      ) {
        lastReportedCount = completedCount;
        emitProgress();
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, messageRefs.length) }, () => worker()));

  const finalMessages = orderedResults.filter((m): m is RawGmailMessage => m !== null);
  return {
    messages: finalMessages,
    nextPageToken: listData.nextPageToken || null,
    resultSizeEstimate,
  };
}

/**
 * Lightweight incremental delta check for background auto-sync.
 * Checks only the newest `maxResults` message IDs (1 cheap Gmail list call)
 * and fetches full payloads ONLY for IDs not already present in `knownIds`.
 */
export async function fetchLatestGmailDelta(options: {
  accessToken: string;
  knownIds: Set<string>;
  maxResults?: number;
  inboxOnly?: boolean;
}): Promise<{ newMessages: RawGmailMessage[]; resultSizeEstimate: number }> {
  const { accessToken, knownIds, maxResults = 30, inboxOnly = true } = options;

  const params = new URLSearchParams();
  params.set('maxResults', String(Math.min(Math.max(maxResults, 5), 50)));
  if (inboxOnly) {
    params.set('labelIds', 'INBOX');
  }

  const listResp = await fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listResp.ok) {
    const errText = await listResp.text();
    throw parseGmailApiError(listResp.status, errText);
  }

  const listData = (await listResp.json()) as {
    messages?: { id: string }[];
    resultSizeEstimate?: number;
  };

  const messageRefs = listData.messages || [];
  const resultSizeEstimate = listData.resultSizeEstimate || messageRefs.length;

  const unseenRefs = messageRefs.filter((ref) => !knownIds.has(`gmail_${ref.id}`));
  if (unseenRefs.length === 0) {
    return { newMessages: [], resultSizeEstimate };
  }

  const fetched: RawGmailMessage[] = [];
  const concurrency = 4;
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < unseenRefs.length) {
      const idx = nextIdx++;
      const ref = unseenRefs[idx];
      try {
        const msg = await fetchSingleGmailMessage(ref.id, accessToken);
        if (msg) fetched.push(msg);
      } catch {
        // Skip individual transient message failure; next poll will retry it
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, unseenRefs.length) }, () => worker()));

  fetched.sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());
  return { newMessages: fetched, resultSizeEstimate };
}


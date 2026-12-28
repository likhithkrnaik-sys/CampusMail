import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Helper to decode base64url strings from Gmail API payloads
function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf-8');
}

function extractBodyFromGmailPayload(payload: any): string {
  if (!payload) return '';
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    // Prefer text/plain first, then text/html stripped of tags
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        const html = decodeBase64Url(part.body.data);
        return html
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
      if (part.parts) {
        const nested = extractBodyFromGmailPayload(part);
        if (nested) return nested;
      }
    }
  }
  return '';
}

function parseSenderHeader(rawFrom: string): { senderName: string; sender: string } {
  const match = rawFrom.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const cleanName = match[1].replace(/^["']|["']$/g, '').trim();
    return {
      senderName: cleanName || match[2].trim(),
      sender: match[2].trim(),
    };
  }
  return {
    senderName: rawFrom.trim() || 'Unknown Sender',
    sender: rawFrom.trim() || 'unknown@example.com',
  };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function runLane() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx]);
    }
  }

  const laneCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: laneCount }, () => runLane()));
  return results;
}

const VALID_PRIORITIES = ['URGENT', 'IMPORTANT', 'ROUTINE'] as const;
const VALID_CATEGORIES = [
  'ACADEMIC_NOTICES',
  'EXAMINATIONS',
  'ASSIGNMENTS',
  'PLACEMENT',
  'INTERNSHIP',
  'CLUB_ACTIVITIES',
  'EVENTS',
  'FEES_AND_ADMIN',
  'SURVEYS',
  'GENERAL_ANNOUNCEMENTS',
] as const;

function sanitizeAiCategory(val: unknown): string {
  const upper = String(val || '')
    .trim()
    .toUpperCase()
    .replace(/[\s&-]+/g, '_');
  if ((VALID_CATEGORIES as readonly string[]).includes(upper)) return upper;
  if (upper.includes('EXAM')) return 'EXAMINATIONS';
  if (upper.includes('ASSIGN')) return 'ASSIGNMENTS';
  if (upper.includes('PLACE') || upper.includes('CAREER') || upper.includes('RECRUIT')) return 'PLACEMENT';
  if (upper.includes('INTERN')) return 'INTERNSHIP';
  if (upper.includes('FEE') || upper.includes('ADMIN') || upper.includes('FINANC')) return 'FEES_AND_ADMIN';
  if (upper.includes('ACADEM')) return 'ACADEMIC_NOTICES';
  if (upper.includes('CLUB')) return 'CLUB_ACTIVITIES';
  if (upper.includes('EVENT') || upper.includes('HACK')) return 'EVENTS';
  if (upper.includes('SURVEY') || upper.includes('FEEDBACK')) return 'SURVEYS';
  return 'GENERAL_ANNOUNCEMENTS';
}

function sanitizeAiPriority(val: unknown): string {
  const upper = String(val || '').trim().toUpperCase();
  if ((VALID_PRIORITIES as readonly string[]).includes(upper)) return upper;
  return 'ROUTINE';
}

/**
 * GET /api/gmail/messages
 * Fetches up to 100+ messages per page from the authenticated user's Gmail inbox
 * using the client-provided OAuth Bearer token and supports pageToken pagination.
 */
app.get('/api/gmail/messages', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing OAuth Bearer token for Gmail API.' });
      return;
    }

    const maxResults = Math.min(Math.max(Number(req.query.maxResults) || 100, 1), 100);
    const inboxOnly = req.query.inboxOnly !== 'false';
    const labelParam = inboxOnly ? '&labelIds=INBOX' : '';
    const qParam =
      typeof req.query.q === 'string' && req.query.q.trim()
        ? `&q=${encodeURIComponent(req.query.q.trim())}`
        : '';
    const pageTokenParam =
      typeof req.query.pageToken === 'string' && req.query.pageToken.trim()
        ? `&pageToken=${encodeURIComponent(req.query.pageToken.trim())}`
        : '';

    const listResp = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}${labelParam}${qParam}${pageTokenParam}`,
      {
        headers: { Authorization: authHeader },
      }
    );

    if (!listResp.ok) {
      const errBody = await listResp.text();
      res.status(listResp.status).json({
        error: `Gmail API returned ${listResp.status}`,
        upstreamStatus: listResp.status,
        details: errBody,
      });
      return;
    }

    const listData = (await listResp.json()) as {
      messages?: { id: string }[];
      nextPageToken?: string;
      resultSizeEstimate?: number;
    };
    const messageRefs = listData.messages || [];

    // Fetch message details in safe waves of 6 concurrent requests to stay under Gmail's 250 quota units/sec limit
    const detailedMessages = await mapWithConcurrency(messageRefs, 6, async (msgRef) => {
      let msgResp = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgRef.id}?format=full`,
        {
          headers: { Authorization: authHeader },
        }
      );
      if (msgResp.status === 429 || msgResp.status === 403) {
        await new Promise((r) => setTimeout(r, 450));
        msgResp = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgRef.id}?format=full`,
          {
            headers: { Authorization: authHeader },
          }
        );
      }
      if (!msgResp.ok) return null;
      const msg = (await msgResp.json()) as any;
      const headers: { name: string; value: string }[] = msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      const rawFrom = getHeader('From');
      const { senderName, sender } = parseSenderHeader(rawFrom);
      const subject = (getHeader('Subject') || '(No Subject)').trim() || '(No Subject)';
      const dateHeader = getHeader('Date');
      const receivedAt =
        dateHeader && !Number.isNaN(new Date(dateHeader).getTime())
          ? new Date(dateHeader).toISOString()
          : new Date(Number(msg.internalDate) || Date.now()).toISOString();

      const snippet = (msg.snippet || '').trim();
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
      };
    });

    const validMessages = detailedMessages.filter(Boolean);

    res.json({
      messages: validMessages,
      nextPageToken: listData.nextPageToken || null,
      resultSizeEstimate: listData.resultSizeEstimate || validMessages.length,
    });
  } catch (error: any) {
    console.error('Error fetching Gmail messages:', error);
    res.status(500).json({
      error: error?.message || 'Failed to fetch emails from Gmail API.',
    });
  }
});

/**
 * POST /api/ai/classify-emails
 * Uses Gemini AI (gemini-4-hydrogen) with structured JSON schema to classify college emails,
 * extract deadlines (including cross-month deadlines where an email sent last month is due tomorrow),
 * and respect past user correction feedback.
 */
app.post('/api/ai/classify-emails', async (req: Request, res: Response) => {
  try {
    const { emails, userCorrections = [], referenceDate } = req.body as {
      emails: Array<{
        id: string;
        senderName?: string;
        sender: string;
        subject: string;
        body: string;
        receivedAt?: string;
      }>;
      userCorrections?: Array<{
        sender: string;
        subject: string;
        newPriority: string;
        newCategory: string;
        note?: string;
      }>;
      referenceDate?: string;
    };

    if (!Array.isArray(emails) || emails.length === 0) {
      res.status(400).json({ error: 'Provide a non-empty array of emails to classify.' });
      return;
    }

    const ai = getGeminiClient();
    const nowReference = referenceDate || new Date().toISOString();

    const feedbackContext =
      userCorrections.length > 0
        ? `\nUser Feedback & Past Corrections (Always respect these rules when classifying similar senders or subjects):\n${userCorrections
            .slice(-15)
            .map(
              (c) =>
                `- Sender "${c.sender}" / Subject "${c.subject}" -> User set Priority=${c.newPriority}, Category=${c.newCategory} (${c.note || 'User override'})`
            )
            .join('\n')}`
        : '';

    const systemInstruction = `You are CampusMail AI, an intelligent email triage and deadline extraction engine for college students.
Current Reference Timestamp: ${nowReference}.

Rules for Classification:
1. Priority levels MUST be one of:
   - "URGENT": Immediate action required (e.g., exam registration closing soon, assignment due within 24-72 hours, mandatory placement interview slot confirmation, overdue or imminent tuition fee deadline, OR an email sent weeks/months ago whose deadline is tomorrow or within 72 hours of Current Reference Timestamp).
   - "IMPORTANT": Requires student attention or planning (e.g., internship applications closing next week, exam timetable release, course registration instructions, hackathon registration).
   - "ROUTINE": General announcements, club newsletters, optional campus surveys, festival promotions, routine informational updates.
   CRITICAL: Do NOT classify every email as URGENT. Be calibrated and selective.
2. Categories MUST be strictly one of:
   "ACADEMIC_NOTICES", "EXAMINATIONS", "ASSIGNMENTS", "PLACEMENT", "INTERNSHIP", "CLUB_ACTIVITIES", "EVENTS", "FEES_AND_ADMIN", "SURVEYS", "GENERAL_ANNOUNCEMENTS".
3. Deadline Extraction (Including Cross-Month Deadlines):
   - Carefully check if an email sent last month or earlier contains an explicit deadline that falls around Current Reference Timestamp (${nowReference}).
   - Only extract a deadline if an explicit date or time is mentioned in the email.
   - Do NOT invent missing dates. If no deadline exists, return "" for deadline and "" for deadlineTask.
   - Format extracted deadline as ISO 8601 string (e.g. "2026-12-11T17:00:00").
   - If the email mentions a vague or ambiguous date, set deadlineUncertain to true.
4. Provide a concise 1-sentence summary, a clear plain-language reason explaining WHY this priority was assigned, a concrete requiredAction (or "" if no action needed), and a calibrated confidence score between 0.65 and 0.99.${feedbackContext}`;

    const batchSlice = emails.slice(0, 25);
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: JSON.stringify(
        batchSlice.map((e) => ({
          id: e.id,
          sender: e.sender,
          senderName: e.senderName || e.sender,
          subject: e.subject,
          receivedAt: e.receivedAt || nowReference,
          body: (e.body || '').slice(0, 1500),
        }))
      ),
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: 'The matching email id.' },
              priority: {
                type: Type.STRING,
                description: 'One of URGENT, IMPORTANT, ROUTINE',
              },
              category: {
                type: Type.STRING,
                description:
                  'One of ACADEMIC_NOTICES, EXAMINATIONS, ASSIGNMENTS, PLACEMENT, INTERNSHIP, CLUB_ACTIVITIES, EVENTS, FEES_AND_ADMIN, SURVEYS, GENERAL_ANNOUNCEMENTS',
              },
              summary: {
                type: Type.STRING,
                description: 'Concise 1-sentence summary of the email.',
              },
              reason: {
                type: Type.STRING,
                description: 'Plain-language explanation of why this email received its priority level.',
              },
              requiredAction: {
                type: Type.STRING,
                description: 'Concrete action the student must take, or empty string if informational.',
              },
              deadline: {
                type: Type.STRING,
                description: 'Extracted deadline in ISO 8601 format (YYYY-MM-DDTHH:mm:ss) or empty string if no deadline.',
              },
              deadlineTask: {
                type: Type.STRING,
                description: 'Short title of the task or event associated with the deadline, or empty string.',
              },
              deadlineUncertain: {
                type: Type.BOOLEAN,
                description: 'True if the date in the email is tentative/ambiguous and needs manual student confirmation.',
              },
              confidence: {
                type: Type.NUMBER,
                description: 'Confidence score between 0.0 and 1.0.',
              },
            },
            required: [
              'id',
              'priority',
              'category',
              'summary',
              'reason',
              'requiredAction',
              'deadline',
              'deadlineTask',
              'deadlineUncertain',
              'confidence',
            ],
          },
        },
      },
    });

    const jsonText = (response.text ?? '[]').trim();
    const rawClassifications = JSON.parse(jsonText);
    const classifications = Array.isArray(rawClassifications)
      ? rawClassifications.map((item: any) => ({
          ...item,
          priority: sanitizeAiPriority(item?.priority),
          category: sanitizeAiCategory(item?.category),
        }))
      : [];

    res.json({ classifications });
  } catch (error: any) {
    console.error('Gemini classify-emails error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to classify emails with Gemini AI.',
    });
  }
});

/**
 * POST /api/ai/daily-summary
 * Generates an executive AI daily briefing from the student's current inbox statistics and urgent/important items.
 */
app.post('/api/ai/daily-summary', async (req: Request, res: Response) => {
  try {
    const { emails = [], referenceDate } = req.body as {
      emails: Array<{
        subject: string;
        senderName: string;
        priority: string;
        category: string;
        summary: string;
        requiredAction: string;
        deadline: string;
        isCompleted: boolean;
      }>;
      referenceDate?: string;
    };

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: JSON.stringify({
        referenceDate: referenceDate || new Date().toISOString(),
        emails: emails.slice(0, 25),
      }),
      config: {
        systemInstruction:
          'You are CampusMail AI. Generate a concise, practical daily summary for a college student based on their current inbox. Highlight top urgent priorities, key upcoming deadlines, and a recommended 3-step action plan for today.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: {
              type: Type.STRING,
              description: 'A crisp 1-sentence executive overview of the student inbox today.',
            },
            focusBriefing: {
              type: Type.STRING,
              description: 'A short 2-3 sentence paragraph synthesizing what needs immediate attention.',
            },
            topActionItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 concrete action items in priority order.',
            },
          },
          required: ['headline', 'focusBriefing', 'topActionItems'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error: any) {
    console.error('Gemini daily-summary error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate AI daily summary.',
    });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusMail server running on http://localhost:${PORT}`);
  });
}

startServer();

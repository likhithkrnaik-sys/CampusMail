import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeBase64UrlUtf8,
  extractBodyFromGmailPayload,
  parseGmailApiError,
  parseSenderHeader,
} from './gmailApi.ts';
import { analyzeRealEmailContent } from '../utils/emailLogic.ts';

describe('gmailApi helpers', () => {
  it('decodes UTF-8 base64url payloads preserving currency symbols and emojis', () => {
    const sample = '₹2.5L Prizes & a shot at Tata Group Internships! likhith, happening now😱';
    const encoded = Buffer.from(sample, 'utf-8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    assert.equal(decodeBase64UrlUtf8(encoded), sample);
  });

  it('extracts plain text or stripped HTML from nested MIME parts', () => {
    const html = '<div><style>.x{color:red}</style><p>Register before <b>15 Dec 2026</b> &amp; confirm!</p></div>';
    const encodedHtml = Buffer.from(html, 'utf-8').toString('base64url');
    const extracted = extractBodyFromGmailPayload({
      mimeType: 'multipart/alternative',
      parts: [
        {
          mimeType: 'text/html',
          body: { data: encodedHtml },
        },
      ],
    });
    assert.equal(extracted, 'Register before 15 Dec 2026 & confirm!');
  });

  it('parses Gmail From headers cleanly', () => {
    assert.deepEqual(parseSenderHeader('"Team Unstop" <noreply@unstop.com>'), {
      senderName: 'Team Unstop',
      sender: 'noreply@unstop.com',
    });
  });

  it('classifies ACCESS_TOKEN_SCOPE_INSUFFICIENT 403 errors with clear guidance', () => {
    const raw = JSON.stringify({
      error: {
        code: 403,
        message: 'Request had insufficient authentication scopes.',
        status: 'PERMISSION_DENIED',
        details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }],
      },
    });
    const parsed = parseGmailApiError(403, raw);
    assert.equal(parsed.code, 'MISSING_GMAIL_SCOPE');
    assert.match(parsed.message, /View your email messages and settings/i);
  });

  it('classifies SERVICE_DISABLED 403 errors and extracts activationUrl', () => {
    const raw = JSON.stringify({
      error: {
        code: 403,
        message:
          'Gmail API has not been used in project 418916966216 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=418916966216 then retry.',
        status: 'PERMISSION_DENIED',
        details: [
          {
            reason: 'SERVICE_DISABLED',
            metadata: {
              activationUrl:
                'https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=418916966216',
            },
          },
        ],
      },
    });
    const parsed = parseGmailApiError(403, raw);
    assert.equal(parsed.code, 'API_DISABLED');
    assert.equal(
      parsed.activationUrl,
      'https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=418916966216'
    );
  });

  it('analyzes real-world student Gmail inbox emails accurately', () => {
    const unstop = analyzeRealEmailContent(
      {
        id: 'gmail_unstop_1',
        senderName: 'Team Unstop',
        sender: 'noreply@unstop.com',
        subject: '₹2.5L Prizes & a shot at Tata Group Internships!',
        preview: 'Register in one click!',
        body: 'Register in one click for Tata Group Internships before 15 December 2026.',
        receivedAt: '2026-12-10T16:22:00Z',
        isRead: false,
      },
      'user_1',
      '2026-12-10T18:48:00Z'
    );
    assert.equal(unstop.category, 'INTERNSHIP');
    assert.equal(unstop.priority, 'IMPORTANT');
    assert.ok(unstop.deadline.startsWith('2026-12-15'));

    const youtube = analyzeRealEmailContent(
      {
        id: 'gmail_yt_1',
        senderName: 'YouTube',
        sender: 'no-reply@youtube.com',
        subject: "Quarterly reminder about YouTube's Terms of Service",
        preview: 'Read our quarterly update.',
        body: 'This is a quarterly informational update regarding YouTube Terms of Service.',
        receivedAt: '2026-12-11T01:35:00Z',
        isRead: false,
      },
      'user_1',
      '2026-12-11T08:00:00Z'
    );
    assert.equal(youtube.priority, 'ROUTINE');
  });
});

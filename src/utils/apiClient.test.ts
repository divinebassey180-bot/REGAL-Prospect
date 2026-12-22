import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirebaseAuthCode,
  formatGoogleAuthError,
  parseApiResponse,
  shouldFallbackToRedirect,
} from './apiClient';

function mockResponse(status: number, bodyText: string) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return bodyText;
    },
  };
}

test('parseApiResponse parses valid JSON success payloads', async () => {
  const result = await parseApiResponse<{ ok: boolean }>(
    mockResponse(200, JSON.stringify({ ok: true }))
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.ok, true);
  }
});

test('parseApiResponse surfaces HTML 404 deployment errors cleanly instead of crashing', async () => {
  const result = await parseApiResponse(
    mockResponse(404, '<!doctype html><html><body>404 NOT_FOUND</body></html>')
  );
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, 'ENDPOINT_NOT_FOUND');
    assert.match(result.error, /HTTP 404/);
  }
});

test('parseApiResponse surfaces server timeout 504 cleanly', async () => {
  const result = await parseApiResponse(mockResponse(504, 'FUNCTION_INVOCATION_TIMEOUT'));
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, 'FUNCTION_TIMEOUT');
    assert.match(result.error, /timed out/i);
  }
});

test('parseApiResponse preserves structured JSON error payloads and retryAfterSeconds', async () => {
  const result = await parseApiResponse(
    mockResponse(
      429,
      JSON.stringify({
        code: 'RATE_LIMITED',
        error: 'Rate limit reached.',
        retryAfterSeconds: 20,
      })
    )
  );
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, 'RATE_LIMITED');
    assert.equal(result.error, 'Rate limit reached.');
    assert.equal(result.retryAfterSeconds, 20);
  }
});

test('formatGoogleAuthError explains unauthorized-domain with exact hostname', () => {
  const msg = formatGoogleAuthError(
    { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
    'spect-test-1.vercel.app'
  );
  assert.ok(msg);
  assert.match(msg, /spect-test-1\.vercel\.app/);
  assert.match(msg, /Authorized domains/i);
});

test('formatGoogleAuthError suppresses popup-closed-by-user cancellation', () => {
  assert.equal(
    formatGoogleAuthError({ code: 'auth/popup-closed-by-user' }, 'localhost'),
    null
  );
  assert.equal(extractFirebaseAuthCode(new Error('Firebase: Error (auth/popup-blocked).')), 'auth/popup-blocked');
});

test('shouldFallbackToRedirect skips iframes and enables fallback on standalone popup-blocked', () => {
  assert.equal(
    shouldFallbackToRedirect(
      { code: 'auth/popup-blocked' },
      { isInIframe: true, isMobile: true }
    ),
    false
  );
  assert.equal(
    shouldFallbackToRedirect(
      { code: 'auth/popup-blocked' },
      { isInIframe: false, isMobile: true }
    ),
    true
  );
  assert.equal(
    shouldFallbackToRedirect(
      { code: 'auth/unauthorized-domain' },
      { isInIframe: false, isMobile: true }
    ),
    false
  );
});

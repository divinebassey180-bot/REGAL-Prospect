export type ApiParseResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      code?: string;
      retryAfterSeconds?: number;
    };

export async function parseApiResponse<T>(
  res: Pick<Response, 'ok' | 'status' | 'text'>
): Promise<ApiParseResult<T>> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    return {
      ok: false,
      error: `Unable to read response from intelligence server (HTTP ${res.status}).`,
    };
  }

  let parsed: Record<string, unknown> | null = null;
  if (rawText.trim().length > 0) {
    try {
      const candidate = JSON.parse(rawText);
      if (candidate && typeof candidate === 'object') {
        parsed = candidate as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
  }

  if (res.ok) {
    if (parsed !== null) {
      return { ok: true, data: parsed as unknown as T };
    }
    return {
      ok: false,
      error: 'Intelligence server returned an unexpected non-JSON response. Please retry.',
    };
  }

  if (parsed && typeof parsed.error === 'string' && parsed.error.trim().length > 0) {
    return {
      ok: false,
      error: parsed.error,
      code: typeof parsed.code === 'string' ? parsed.code : undefined,
      retryAfterSeconds:
        typeof parsed.retryAfterSeconds === 'number' ? parsed.retryAfterSeconds : undefined,
    };
  }

  if (res.status === 404) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_FOUND',
      error:
        'Intelligence API endpoint was not found on this deployment (HTTP 404). Ensure the /api serverless routes are deployed.',
    };
  }

  if (res.status === 405) {
    return {
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      error: 'Intelligence API rejected the request method (HTTP 405).',
    };
  }

  if (res.status === 504) {
    return {
      ok: false,
      code: 'FUNCTION_TIMEOUT',
      error:
        'Intelligence analysis timed out on the server (HTTP 504). Try analyzing fewer prospects at once or retry.',
    };
  }

  if (res.status === 502 || res.status === 503) {
    return {
      ok: false,
      code: 'SERVICE_UNAVAILABLE',
      error: `Intelligence service is temporarily unavailable (HTTP ${res.status}). Please try again shortly.`,
    };
  }

  return {
    ok: false,
    error: `Intelligence request failed (HTTP ${res.status}). Please retry.`,
  };
}

export function extractFirebaseAuthCode(err: unknown): string | null {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : null;
}

export function shouldFallbackToRedirect(
  err: unknown,
  context: { isInIframe: boolean; isMobile: boolean }
): boolean {
  if (context.isInIframe) return false;
  const code = extractFirebaseAuthCode(err);
  if (!code) return false;

  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return true;
  }

  return context.isMobile && code === 'auth/cancelled-popup-request';
}

export function formatGoogleAuthError(err: unknown, hostname?: string): string | null {
  const code = extractFirebaseAuthCode(err);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/user-cancelled') {
    return null;
  }

  if (code === 'auth/unauthorized-domain') {
    const hostLabel = hostname && hostname.trim().length > 0 ? hostname.trim() : 'this domain';
    return `Google sign-in is not authorized for "${hostLabel}". Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
  }

  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
  }

  if (code === 'auth/network-request-failed') {
    return 'Network error contacting Google sign-in. Check your connection and try again.';
  }

  if (code === 'auth/operation-not-allowed') {
    return 'Google sign-in provider is not enabled in Firebase Authentication settings.';
  }

  if (code) {
    return `Google sign-in could not be completed (${code}). Please try again.`;
  }

  return 'Google sign-in could not be completed. Please try again.';
}

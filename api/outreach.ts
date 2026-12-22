import { runOutreachRequest } from '../src/server/intelligenceEngine.ts';
import {
  readJsonBody,
  sendJson,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from '../src/server/vercelHttp.ts';

export const config = {
  maxDuration: 60,
};

export default async function handler(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request payload.' });
    return;
  }

  const result = await runOutreachRequest(body);
  sendJson(res, result.status, result.body);
}

import { getHealthStatus } from '../src/server/intelligenceEngine.ts';
import {
  sendJson,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from '../src/server/vercelHttp.ts';

export default function handler(req: NodeHttpRequest, res: NodeHttpResponse): void {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed. Use GET.' });
    return;
  }
  const result = getHealthStatus();
  sendJson(res, result.status, result.body);
}

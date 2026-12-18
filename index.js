import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export const name = 'memo-bridge';
export const inject = ['tools'];

const DEFAULT_BRIDGE_FILE = path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
  'QuickNote',
  'bridge.json'
);

const NOTE_OUTPUT = {
  schema: { type: 'object' },
  render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }]
};

const NOTE_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  properties: {
    text: {
      type: 'string',
      description: '要记录的完整事项；包含用户原话中的时间、人物、动作，不要只写摘要。'
    }
  },
  required: ['text']
};

const SEARCH_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  properties: {
    query: {
      type: 'string',
      description: '搜索词；支持中文子串。'
    },
    limit: {
      type: 'number',
      description: '最多返回条数，默认 10，最大 100。'
    }
  },
  required: ['query']
};

function bridgeFile() {
  return process.env.THREE_NOTE_BRIDGE_FILE || DEFAULT_BRIDGE_FILE;
}

function readBridge() {
  const file = bridgeFile();
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    throw new Error(
      '三秒记未运行或会话桥接尚未启动。请先打开三秒记桌面应用，并保持其运行。'
    );
  }
  let info;
  try {
    info = JSON.parse(raw);
  } catch {
    throw new Error('三秒记 bridge.json 无法解析，请重启三秒记。');
  }
  if (!info || typeof info.url !== 'string' || typeof info.token !== 'string') {
    throw new Error('三秒记 bridge.json 缺少 url/token，请重启三秒记。');
  }
  return info;
}

async function request(pathname, options = {}) {
  const bridge = readBridge();
  let response;
  try {
    response = await fetch(bridge.url + pathname, {
      ...options,
      headers: {
        Authorization: `Bearer ${bridge.token}`,
        'Content-Type': 'application/json; charset=utf-8',
        ...(options.headers || {})
      },
      signal: AbortSignal.timeout(8000)
    });
  } catch (err) {
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error('三秒记响应超时，请确认应用没有卡住。');
    }
    throw new Error('无法连接三秒记，请确认桌面应用仍在运行。');
  }
  const text = await response.text();
  let payload;
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('三秒记返回了无法解析的响应。');
  }
  if (!response.ok) {
    throw new Error(payload.error || `三秒记返回 HTTP ${response.status}`);
  }
  return payload;
}

const addTool = {
  name: 'memo_add',
  description:
    '把一条事项写入用户本机的「三秒记」桌面备忘录。当用户说“把……记录到备忘录/记一下/帮我记”时调用。只写入本机，不联网。',
  parameters: NOTE_PARAMETERS,
  output: NOTE_OUTPUT,
  async execute(args) {
    const text = String(args.text || '').trim();
    if (!text) throw new Error('要记录的内容不能为空。');
    return request('/notes', {
      method: 'POST',
      body: JSON.stringify({
        body: text,
        request_id: crypto.randomUUID()
      })
    });
  },
  presentCall: args => ({
    card: 'generic',
    title: '记录到三秒记',
    kind: 'other',
    rawInput: args.text
  })
};

const searchTool = {
  name: 'memo_search',
  description:
    '搜索用户本机「三秒记」备忘录中的笔记。用户问“备忘录里有没有……/之前记过什么”时调用。返回标题、摘要和 id。',
  parameters: SEARCH_PARAMETERS,
  output: NOTE_OUTPUT,
  async execute(args) {
    const query = String(args.query || '').trim();
    if (!query) throw new Error('搜索词不能为空。');
    const limit = Math.min(100, Math.max(1, Math.floor(Number(args.limit) || 10)));
    return request('/notes?query=' + encodeURIComponent(query) + '&limit=' + limit, {
      method: 'GET'
    });
  },
  presentCall: args => ({
    card: 'generic',
    title: '搜索三秒记',
    kind: 'read',
    rawInput: args.query
  })
};

export function apply(ctx) {
  ctx.tools.register(addTool);
  ctx.tools.register(searchTool);
}

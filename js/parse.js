import { readZip } from './zip.js';

// One shape for everything we read:
//   messages: { t, human, words, conv, source, snippet }
//   convs:    Map key -> { key, title, source, project }
//   usage:    Claude Code assistant turns { t, model, inTok, outTok, session, project }

export function emptyData() {
  return { messages: [], convs: new Map(), usage: [], seenUsage: new Set(), files: [] };
}

const countWords = (s) => {
  if (!s) return 0;
  const m = s.match(/\S+/g);
  return m ? m.length : 0;
};

const snip = (s) => (s || '').replace(/\s+/g, ' ').trim().slice(0, 180);

function messageText(m) {
  if (Array.isArray(m.content) && m.content.length) {
    return m.content.filter((c) => c && c.type === 'text' && typeof c.text === 'string').map((c) => c.text).join('\n');
  }
  return typeof m.text === 'string' ? m.text : '';
}

export function addConversations(data, list) {
  if (!Array.isArray(list)) return 0;
  let n = 0;
  for (const c of list) {
    if (!c || !Array.isArray(c.chat_messages)) continue;
    const key = 'chat:' + (c.uuid || Math.random().toString(36).slice(2));
    if (data.convs.has(key)) continue;
    data.convs.set(key, { key, title: (c.name || '').trim() || 'Untitled chat', source: 'chat' });
    for (const m of c.chat_messages) {
      const t = Date.parse(m.created_at || c.created_at);
      if (!Number.isFinite(t)) continue;
      const human = m.sender === 'human';
      const text = messageText(m);
      data.messages.push({ t, human, words: countWords(text), conv: key, source: 'chat', snippet: human ? snip(text) : '' });
    }
    n++;
  }
  return n;
}

const baseName = (p) => (p || '').split(/[\\/]/).filter(Boolean).pop() || 'a project';

export function addCodeLog(data, text) {
  let n = 0;
  for (const line of text.split('\n')) {
    if (!line || line[0] !== '{') continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (!e || !e.message || !e.timestamp) continue;
    const t = Date.parse(e.timestamp);
    if (!Number.isFinite(t)) continue;
    const session = e.sessionId || 'session';
    const key = 'code:' + session;
    const project = baseName(e.cwd);

    if (e.type === 'user' && e.message.role === 'user') {
      if (e.isMeta || e.toolUseResult || e.isCompactSummary) continue;
      const c = e.message.content;
      let txt = '';
      if (typeof c === 'string') txt = c;
      else if (Array.isArray(c)) {
        if (c.some((x) => x && x.type === 'tool_result')) continue;
        txt = c.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n');
      }
      if (!txt || /^<(local-command|command-|system-reminder)/.test(txt.trim()) || txt.startsWith('Caveat:')) continue;
      if (!data.convs.has(key)) data.convs.set(key, { key, title: `${project}: ${snip(txt).slice(0, 60)}`, source: 'code', project });
      data.messages.push({ t, human: true, words: countWords(txt), conv: key, source: 'code', snippet: snip(txt) });
      n++;
    } else if (e.type === 'assistant' && e.message.role === 'assistant') {
      const id = e.message.id || e.uuid;
      const fresh = !data.seenUsage.has(id);
      if (fresh) data.seenUsage.add(id);
      const c = Array.isArray(e.message.content) ? e.message.content : [];
      const txt = c.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n');
      if (txt) data.messages.push({ t, human: false, words: countWords(txt), conv: key, source: 'code', snippet: '' });
      const u = e.message.usage;
      if (fresh && u && e.message.model && e.message.model !== '<synthetic>') {
        data.usage.push({
          t,
          model: e.message.model,
          inTok: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0),
          outTok: u.output_tokens || 0,
          session,
          project,
        });
      }
    }
  }
  return n;
}

// Accepts the claude.ai export zip, its conversations.json, Claude Code .jsonl
// logs, or a folder holding any of them. Reports progress through onStatus.
export async function ingestFiles(data, files, onStatus = () => {}) {
  let chats = 0;
  let prompts = 0;
  let jsonl = 0;
  for (const f of files) {
    const name = (f.webkitRelativePath || f.name || '').toLowerCase();
    if (name.endsWith('.zip')) {
      onStatus(`Opening ${f.name}`);
      const entries = await readZip(f, (n) => /(^|\/)conversations\.json$/i.test(n) || /\.jsonl$/i.test(n));
      for (const en of entries) {
        if (en.name.toLowerCase().endsWith('.jsonl')) { prompts += addCodeLog(data, en.text); jsonl++; continue; }
        onStatus(`Reading ${en.name}`);
        chats += addConversations(data, JSON.parse(en.text));
      }
    } else if (name.endsWith('.json')) {
      if (!/conversations/.test(name) && f.size > 0 && f.size < 200) continue;
      onStatus(`Reading ${f.name}`);
      let parsed;
      try { parsed = JSON.parse(await f.text()); } catch { continue; }
      chats += addConversations(data, parsed);
    } else if (name.endsWith('.jsonl')) {
      jsonl++;
      if (jsonl % 25 === 0) onStatus(`Reading Claude Code logs (${jsonl})`);
      prompts += addCodeLog(data, await f.text());
    }
  }
  data.files.push(...files.map((f) => f.name));
  return { chats, prompts, jsonl };
}

// Walk folders dropped onto the page.
export async function filesFromDrop(dt) {
  const items = [...(dt.items || [])];
  const entries = items.map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).filter(Boolean);
  if (!entries.length) return [...(dt.files || [])];
  const out = [];
  const walk = async (entry) => {
    if (entry.isFile) {
      if (/\.(zip|json|jsonl)$/i.test(entry.name)) out.push(await new Promise((res, rej) => entry.file(res, rej)));
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const b of batch) await walk(b);
      } while (batch.length);
    }
  };
  for (const e of entries) await walk(e);
  return out;
}

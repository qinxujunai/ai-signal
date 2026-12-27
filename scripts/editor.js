// Validate the reader-facing edition, not just the HTTP status or JSON syntax.
const chinese = (s, min = 3) => typeof s === 'string' && (s.match(/\p{Script=Han}/gu) || []).length >= min;
export function canonical(url) {
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return '';
    for (const name of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(name)) u.searchParams.delete(name);
    u.hash = '';
    return u.href.replace(/\/$/, '');
  } catch { return ''; }
}

export class EditorialError extends Error {}
const required = (pass, message) => { if (!pass) throw new EditorialError(message); };
const validText = v => typeof v === 'string' && !/https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\bsk-[a-z0-9_-]{15,}|\bundefined\b|\bNaN\b/i.test(v);
const details = {
  voices: ['X', 'point'], community: ['R', 'point'], products: ['U', 'insight'],
  papers: ['P', 'insight'], repos: ['G', 'insight'], models: ['M', 'insight'], quick: ['', 'text'],
};
const numbers = value => String(value).replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) || [];
function checkNumbers(text, items, field) {
  const evidence = new Set(numbers(items.map(a =>
    [a.title, a.text, a.name, a.summary, a.description, a.transcript].join(' ')).join(' ')));
  // Engagement counts, URLs and item IDs are not evidence for a factual claim.
  for (const n of numbers(text)) {
    if (Number(n) >= 10 || n.includes('.')) required(evidence.has(n), field + ' 的数字缺少同条来源，请使用原单位和原数值');
  }
}

export function review(c, refs) {
  return reviewRows(c, refs, true);
}

function reviewRows(c, refs, final) {
  required(c && chinese(c.headline, 4) && chinese(c.intro, 6), '缺少中文标题或导读');
  required(c.lead && chinese(c.lead.what, 10) && chinese(c.lead.why, 8), '头条缺少事实、限制或影响');
  required(Array.isArray(c.stories) && c.stories.length >= 2 && c.stories.length <= 4, '需有 2 至 4 条要闻');
  required(Array.isArray(c.tldr) && c.tldr.length === 3 && new Set(c.tldr).size === 3 &&
    c.tldr.every(s => chinese(s, 4) && s.length <= 72), '速览需要三条不同的中文事实');
  const used = new Set(), urls = new Set(), titles = new Set();
  for (const s of Object.values(c).filter(v => typeof v === 'string')) required(validText(s), '标题和导读不得包含链接或联系方式');
  function take(id, type = '') {
    required(typeof id === 'string' && /^[A-Z][1-9]\d*$/.test(id) && Object.hasOwn(refs, id), '引用了本期不存在的编号');
    const item = refs[id];
    required(item && id.startsWith(type), '本栏只能用 ' + type + ' 开头的编号');
    required(!used.has(id), id + ' 重复使用，包括 also 在内每个编号只能出现一次');
    const url = canonical(item.url);
    required(url && !urls.has(url), '来源链接无效或重复');
    used.add(id); urls.add(url);
    return item;
  }
  function check(item) {
    required(item && typeof item === 'object' && Object.values(item).every(v => typeof v !== 'string' || validText(v)), '条目无效或含自写网址与联系方式');
  }
  [c.lead, ...c.stories].forEach((row, i) => {
    check(row);
    required(chinese(row.title) && !titles.has(row.title) && (!i || chinese(row.body, 8)), '要闻缺少中文标题或正文，或有重复标题');
    titles.add(row.title);
    required(!row.also || Array.isArray(row.also), '补充来源必须是数组');
    const items = [row.ref, ...(row.also || [])].map(id => take(id));
    if (i === 0) required(items.some(a => a.summary?.length > 30 || a.text?.length > 50 || a.description?.length > 45 || a.transcript?.length > 80), '头条不能只依据标题，需有实质摘要或原帖');
    const text = [!i ? c.headline : '', row.title, row.what, row.why, row.body, c.tldr[i]].join(' ');
    required(validText(text) && !/值得关注|意义重大|引发热议|拭目以待|未来可期/.test(text), '删除套话和自写链接');
    checkNumbers(text, items, '头条或要闻 ' + row.ref);
  });
  for (const [key, [type, field]] of Object.entries(details)) {
    const rows = c[key] ?? [];
    required(Array.isArray(rows) && rows.length <= 4, key + ' 必须是短列表');
    for (const row of rows) {
      check(row);
      const item = take(row.ref, type);
      required(chinese(row[field], 4), key + ' 条目缺少中文解读');
      if (['papers','community'].includes(key)) required(chinese(row.title), key + ' 需要中文标题');
      checkNumbers([row.title,row[field]].join(' '), [item], row.ref);
    }
  }
  if (c.podcast) {
    check(c.podcast);
    const source = take(c.podcast.ref, 'D');
    required(chinese(c.podcast.takeaway) && Array.isArray(c.podcast.points) &&
      c.podcast.points.every(s => chinese(s) && validText(s)), '播客提要不完整');
    checkNumbers([c.podcast.takeaway, ...c.podcast.points].join(' '), [source], '播客');
  }
  if (final) checkNumbers(c.intro, [...used].map(id => refs[id]), '导读');
  return c;
}

// Treat the lead and first two stories as a unit: the three takeaways point to
// them in that order. Never promote a different story or guess a missing ID.
export function reviewModelDraft(candidate, refs, report = console.error) {
  if (!candidate?.lead || !Array.isArray(candidate.stories)) return review(candidate, refs);
  const id = value => {
    if (typeof value !== 'string') return value;
    const normalized = value.trim().toUpperCase().replace(/^\[([A-Z]\d+)\]$/, '$1');
    return Object.hasOwn(refs, normalized) ? normalized : value;
  };
  const story = row => {
    if (!row || typeof row !== 'object') return row;
    const ref = id(row.ref);
    if (!Array.isArray(row.also)) return {...row, ref};
    const also = [...new Set(row.also.map(id))].filter(other => other !== ref);
    return {...row, ref, also};
  };
  const rows = candidate.stories.map(story);
  const {headline, intro, tldr} = candidate;
  const core = {headline, intro, tldr, lead:story(candidate.lead), stories:rows.slice(0, 2)};
  // Intro figures can refer to an optional item. Check them against the final
  // selection below, never against the unfiltered feed.
  const probe = draft => reviewRows(draft, refs, false);
  // A primary source must stay on its own story. Remove redundant copies
  // from secondary citations, but still require all claims to be supported.
  const primary = new Set([core.lead, ...core.stories].map(row => row?.ref));
  const secondary = new Set();
  for (const row of [core.lead, ...rows]) {
    if (Array.isArray(row?.also)) row.also = row.also.filter(other => {
      if (primary.has(other) || secondary.has(other)) return false;
      secondary.add(other);
      return true;
    });
  }
  probe(core);
  let draft = core, dropped = 0;
  function tryAdding(next) {
    try { probe(next); draft = next; }
    catch (err) {
      if (!(err instanceof EditorialError)) throw err;
      dropped++;
    }
  }
  for (const row of rows.slice(2, 4)) tryAdding({...draft, stories:[...draft.stories, row]});
  for (const key of Object.keys(details)) {
    if (!Array.isArray(candidate[key])) continue;
    for (const row of candidate[key].slice(0, 4)) {
      tryAdding({...draft, [key]:[...(draft[key] || []), {...row, ref:id(row?.ref)}]});
    }
  }
  if (candidate.podcast) tryAdding({...draft, podcast:{...candidate.podcast, ref:id(candidate.podcast.ref)}});
  const checked = review(draft, refs);
  if (dropped) report('[ai-signal] filtered optional rows', dropped);
  return checked;
}

export function parseJSON(raw) {
  try {
    const s = String(raw || '').trim();
    const clean = s.replace(/^\x60\x60\x60(?:json)?\s*/i, '').replace(/\x60\x60\x60$/, '');
    return JSON.parse(clean);
  } catch { throw new EditorialError('请输出完整且可解析的 JSON 对象'); }
}

export async function edit(messages, validate, {key, model, request = fetch, sleep = ms => new Promise(r => setTimeout(r, ms))}) {
  if (!key) throw new Error('missing model credentials');
  const headers = {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'};
  const base = 'https://api.deepseek.com';
  // This read-only preflight costs no tokens. If it is unavailable the edit endpoint remains authoritative.
  const balance = await request(base + '/user/balance', {headers, signal: AbortSignal.timeout(8000)}).catch(() => null);
  if (balance?.status === 401 || balance?.status === 403) throw new Error('DeepSeek authentication failed');
  if (balance?.status === 402 || (balance?.ok && (await balance.json().catch(() => null))?.is_available === false)) throw new Error('DeepSeek 402: insufficient balance');
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await request(base + '/chat/completions', {
      method:'POST', headers, signal: AbortSignal.timeout(570000),
      body: JSON.stringify({model, messages, response_format:{type:'json_object'}, max_tokens: 16384}),
    }).catch(e => { throw new Error(e.name === 'TimeoutError' ? 'editor timeout, billing status unknown' : 'editor connection interrupted'); });
    if (!res.ok) {
      if (!attempt && (res.status === 429 || res.status >= 500)) { await sleep(6000); continue; }
      throw new Error('DeepSeek HTTP ' + res.status);
    }
    const data = await res.json().catch(() => ({}));
    const choice = data.choices?.[0];
    console.error('[ai-signal] edit attempt', attempt + 1, 'tokens', Number(data.usage?.total_tokens || 0));
    try {
      required(choice?.finish_reason !== 'length', '内容过长，请精简至核心事件');
      return validate(parseJSON(choice?.message?.content));
    } catch (err) {
      if (!(err instanceof EditorialError) || attempt) throw err;
      // Keep the same input for prefix caching. Never send reasoning or a second copy of the feed.
      messages = [...messages, {role:'user',content:'上次未通过编辑检查。' + err.message + '。仅依据原始材料重写完整 JSON，减少可选栏目，速览严格对应头条及前两条要闻。'}];
    }
  }
}

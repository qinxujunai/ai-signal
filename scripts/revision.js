// A correction is a single email linking to up to three consecutive, already
// published revisions. It must never run collection, the model or publishing.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { attr, document, elements, textContent } from './html.js';
import { beijingDate } from './clock.js';

const root = 'https://qinxujunai.github.io/ai-signal/archive/';
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export async function correction(day, dir, today = beijingDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today || Date.parse(today) - Date.parse(day) > 7 * 86400000)
    throw new Error('Expected a correction date in the last week');
  const rows = [];
  let main, headline;
  for (let i = 0; i < 3; i++) {
    const date = new Date(Date.parse(day) - i*86400000).toISOString().slice(0, 10);
    const page = await readFile(join(dir,date+'.html'),'utf8').catch(() => '');
    if (!page.includes('修订说明') || page.includes('本期模型编辑不可用')) break;
    const doc = document(page);
    const title = textContent(elements(doc,'h1')[0]);
    const dated = elements(doc,'meta').some(m => attr(m, 'name')==='ai-signal-updated-at');
    if (!title || !dated || !page.includes(' · AI Signal '+date+'</title>')) throw new Error('incomplete revision');
    if (!i) {
      headline = title;
      main = page.split('<main>')[1]?.split('</main>')[0]?.replaceAll('href="../archive/"', 'href="'+root+'"');
      if (!main || /<script|<img|<style|href="(?!https?:)/i.test(main)) throw new Error('unsafe revision');
    }
    rows.push('<div style="padding:5px 0"><a style="color:#0066cc;text-decoration:none" href="'+root+date+'.html">'+date.slice(5).replace('-', '/')+'　'+esc(title)+' ›</a></div>');
  }
  if (!rows.length) throw new Error('No verified correction for requested date');
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(headline)+' · AI Signal '+day+'</title></head><body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,sans-serif"><table role="presentation" align="center" width="100%" style="max-width:640px"><tr><td style="padding:28px 24px 0;font-size:15px;line-height:1.55"><b>AI Signal　修订版</b><p>已用各期当天的素材重新整理。本封收录修订正文，点击下方标题可查看对应原期。</p>'+rows.reverse().join('')+'</td></tr></table>'+main+'</body></html>';
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [day, file] = process.argv.slice(2);
  await writeFile(file, await correction(day, fileURLToPath(new URL('../docs/archive/', import.meta.url))));
}

// The same WHATWG parser used by Cheerio. Keep traversal iterative for nested articles.
import { parse, parseFragment } from 'parse5';

export const document = (html) => parse(String(html));
export const fragment = (html) => parseFragment(String(html));
export const attr = (node, key) => node?.attrs?.find(a => a.name === key)?.value;
function* descendants(parent) {
  const pending = [parent];
  while (pending.length) {
    const node = pending.pop();
    if (!node) continue;
    yield node;
    const children = node.childNodes || [];
    for (let i = children.length - 1; i >= 0; --i) pending.push(children[i]);
  }
}
export function elements(parent, tag) {
  const result = [];
  for (const node of descendants(parent)) {
    if (node.tagName && (!tag || node.tagName === tag)) result.push(node);
  }
  return result;
}
export function textContent(parent) {
  let text = '';
  for (const node of descendants(parent)) if (node.nodeName === '#text') text += node.value;
  return text;
}

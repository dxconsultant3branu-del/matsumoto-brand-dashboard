/**
 * 安全なDOM生成ヘルパー
 * 文字列は必ず textContent / setAttribute で扱い、innerHTML は使いません。
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

function apply(el, props) {
  for (const [k, val] of Object.entries(props ?? {})) {
    if (val == null || val === false) continue;
    if (k === 'class') el.setAttribute('class', Array.isArray(val) ? val.filter(Boolean).join(' ') : val);
    else if (k === 'style' && typeof val === 'object') Object.assign(el.style, val);
    else if (k === 'dataset') Object.assign(el.dataset, val);
    else if (k.startsWith('on') && typeof val === 'function') el.addEventListener(k.slice(2).toLowerCase(), val);
    else if (k === 'href' && /^\s*javascript:/i.test(String(val))) continue; // 念のため
    else el.setAttribute(k, val === true ? '' : String(val));
  }
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** h('div', {class:'x'}, '文字', child) */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  apply(el, props);
  append(el, children);
  return el;
}

export function s(tag, props, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  apply(el, props);
  append(el, children);
  return el;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

/** アイコン（自作のシンプルな線画） */
const ICONS = {
  home: 'M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1z',
  work: 'M4 9h16v10H4zM9 9V6.5h6V9M4 13h16',
  voice: 'M5 5h14v10h-7l-4 4v-4H5z',
  value: 'M12 4.5l2.3 4.7 5.2.7-3.8 3.6.9 5.1L12 16.2l-4.6 2.4.9-5.1-3.8-3.6 5.2-.7z',
  action: 'M7 3.5h10v17H7zM10.5 17.5h3',
  copy: 'M9 9h10v11H9zM6 15H5V4h11v1',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  arrow: 'M5 12h13M13 6.5 18.5 12 13 17.5',
  close: 'M6 6l12 12M18 6 6 18',
  plan: 'M8.5 4h7v3h-7zM6.5 5.5H5v15h14v-15h-1.5M8.5 11h7M8.5 15h5',
  helmet: 'M4 16.5h16v2.5H4zM5.5 16.5a6.5 6.5 0 0 1 13 0M10 7.4V11.5M14 7.4V11.5',
  phone: 'M7.2 4h2.9l1.4 3.9-2 1.4a11 11 0 0 0 5.2 5.2l1.4-2 3.9 1.4v2.9a2 2 0 0 1-2.1 2A15.5 15.5 0 0 1 5.2 6.1 2 2 0 0 1 7.2 4z',
  heart: 'M12 19.5s-7-4.3-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.3c0 4.9-7 9.2-7 9.2z',
};

export function icon(name, cls = 'icon') {
  return s('svg', { class: cls, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
    s('path', { d: ICONS[name] ?? ICONS.arrow }));
}

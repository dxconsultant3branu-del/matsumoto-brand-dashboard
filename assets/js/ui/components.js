/** 再利用する表示部品（データは引数で受け取り、すべてテキストとして描画） */
import { h, icon } from './dom.js';
import { monthLabel, num, periodRangeLabel } from './format.js';
import { PERIODS, PERIOD_KEYS, isLatestMonthVoice, toPercent } from '../data/metrics.js';
import { trackEvent } from '../analytics.js';

let uid = 0;
export const nextId = (p = 'id') => `${p}-${++uid}`;

/* ---------- ページ見出し ---------- */
export function pageHead({ title, lead, art, artAlt, tone = 'leaf' }) {
  return h('header', { class: 'page-head band' },
    h('div', { class: 'page-head__text' },
      h('h1', { class: 'page-title', tabindex: '-1' }, title),
      lead && h('p', { class: 'lead' }, lead)),
    art && h('div', { class: `page-head__art arch arch--${tone}` },
      h('img', { src: art, alt: artAlt ?? '', width: 480, height: 320, decoding: 'async' })));
}

export function sectionHead(title, { sub, aside, id } = {}) {
  return h('div', { class: 'section-head' },
    h('div', null,
      h('h2', { class: 'section-title', id }, title),
      sub && h('p', { class: 'section-sub' }, sub)),
    aside);
}

/* ---------- 期間切替（ラジオボタン） ---------- */
export function periodSwitch(current, onChange, { name = 'period' } = {}) {
  const group = h('fieldset', { class: 'segmented' },
    h('legend', { class: 'sr-only' }, '表示する期間'));
  for (const key of PERIOD_KEYS) {
    const id = nextId(name);
    const input = h('input', { type: 'radio', name, id, value: key, class: 'sr-only' });
    input.checked = key === current;
    input.addEventListener('change', () => input.checked && onChange(key));
    group.append(h('label', { for: id, class: 'segmented__item' }, input, h('span', null, PERIODS[key].label)));
  }
  return group;
}

export function periodCaption(summary) {
  const p = summary.period;
  const text = `対象：${periodRangeLabel(p)}`;
  if (p.missingMonths.length) {
    return h('p', { class: 'caption caption--warn', role: 'note' },
      `${text}｜${p.missingMonths.map((m) => monthLabel(m)).join('・')} の集計データがないため、この期間の合計は表示できません。`);
  }
  return h('p', { class: 'caption' }, text);
}

/* ---------- 星 ---------- */
export function stars(value, { size = 'sm' } = {}) {
  if (value == null) return null;
  const full = Math.round(value);
  return h('span', { class: `stars stars--${size}`, role: 'img', 'aria-label': `5段階中${value}` },
    h('span', { class: 'stars__on', 'aria-hidden': 'true' }, '★'.repeat(full)),
    h('span', { class: 'stars__off', 'aria-hidden': 'true' }, '★'.repeat(5 - full)));
}

/* ---------- お客様の声カード ---------- */
export function voiceCard(item, { latestMonth, onTag, compact = false, headingLevel = 'h3' } = {}) {
  const isNew = latestMonth && isLatestMonthVoice(item, latestMonth);
  const month = monthLabel(item.publishedDate.slice(0, 7));
  return h('article', { class: ['voice-card', compact && 'voice-card--compact'], 'data-voice-id': item.id },
    h('div', { class: 'voice-card__top' },
      h('span', { class: 'chip chip--source' }, item.sourceType),
      isNew && h('span', { class: 'chip chip--new' }, '今月'),
      item.rating != null ? stars(item.rating) : h('span', { class: 'voice-card__norating' }, '星評価なし')),
    h(headingLevel, { class: 'voice-card__title' }, item.title),
    h('p', { class: 'voice-card__body' }, item.body),
    h('p', { class: 'voice-card__meta' },
      h('span', { class: 'voice-card__work' }, `${item.workType}のお客様`),
      h('span', { class: 'voice-card__team' }, `${item.workCategory}の仕事へ`),
      h('time', { datetime: item.publishedDate.slice(0, 7) }, `${month}掲載`)),
    !compact && h('ul', { class: 'tag-list', 'aria-label': '評価ポイント' },
      item.tags.map((t) => h('li', null,
        onTag
          ? h('button', { type: 'button', class: 'chip chip--tag', onclick: () => onTag(t), 'aria-label': `評価ポイント「${t}」で絞り込む` }, t)
          : h('span', { class: 'chip chip--tag' }, t)))),
    h('p', { class: 'voice-card__demo' }, '架空の掲載例です'));
}

/* ---------- 数字カード ---------- */
export function kpiCard({ label, value, unit, detail, note, accent = false, extra }) {
  return h('div', { class: ['kpi', accent && 'kpi--accent'] },
    h('p', { class: 'kpi__label' }, label),
    h('p', { class: 'kpi__value' },
      h('span', { class: 'kpi__num' }, value),
      unit && h('span', { class: 'kpi__unit' }, unit)),
    extra,
    detail && h('p', { class: 'kpi__detail' }, detail),
    note && h('p', { class: 'kpi__note' }, note));
}

/* ---------- 口コミ閲覧の内訳（見た／見ていない／未確認） ---------- */
export function seenBreakdown(sm) {
  if (sm.consultations == null) {
    return h('p', { class: 'empty-note' }, 'この期間は集計データが揃っていないため、内訳を表示できません。');
  }
  const total = sm.consultations;
  const seg = [
    { key: 'seen', label: '口コミを見た', value: sm.reviewSeen },
    { key: 'notseen', label: '見ていない', value: sm.reviewNotSeen },
    { key: 'unknown', label: '未確認', value: sm.reviewUnknown },
  ];
  const bar = h('div', { class: 'breakdown__bar', role: 'img',
    'aria-label': `対象相談${total}件のうち、口コミを見た${sm.reviewSeen}件、見ていない${sm.reviewNotSeen}件、未確認${sm.reviewUnknown}件` });
  for (const sgm of seg) {
    if (!total || !sgm.value) continue;
    bar.append(h('span', { class: `breakdown__seg breakdown__seg--${sgm.key}`, style: { width: `${(sgm.value / total) * 100}%` } }));
  }
  const pct = toPercent(sm.seenRate);
  return h('div', { class: 'breakdown' },
    h('p', { class: 'breakdown__headline' },
      pct == null
        ? '確認できたデータがないため、閲覧率は算出できません。'
        : `相談時に確認できた${num(sm.confirmed)}件のうち、${num(sm.reviewSeen)}件の方が口コミを見ていました。`),
    bar,
    h('ul', { class: 'breakdown__legend' },
      seg.map((sgm) => h('li', null,
        h('span', { class: `swatch swatch--${sgm.key}`, 'aria-hidden': 'true' }),
        h('span', { class: 'breakdown__name' }, sgm.label),
        h('strong', null, `${num(sgm.value)}件`)))),
    h('p', { class: 'caption' }, `閲覧率 ＝ 見た ÷（見た＋見ていない）。未確認の${num(sm.reviewUnknown)}件は分母に含めません。`));
}

/* ---------- 横棒（評価ポイント） ---------- */
export function tagBars(counts, { denominator, onSelect } = {}) {
  if (!counts.length) return h('p', { class: 'empty-note' }, '該当する掲載例はありません。');
  const max = Math.max(...counts.map((c) => c.count));
  return h('ol', { class: 'hbars' },
    counts.map((c) => {
      const label = h('span', { class: 'hbars__label' }, c.tag);
      const row = h('div', { class: 'hbars__row' },
        label,
        h('span', { class: 'hbars__track', 'aria-hidden': 'true' },
          h('span', { class: 'hbars__fill', style: { width: `${(c.count / max) * 100}%` } })),
        h('span', { class: 'hbars__value' }, `${c.count}件`,
          denominator ? h('span', { class: 'hbars__of' }, ` / ${denominator}件`) : null));
      return h('li', null, onSelect
        ? h('button', { type: 'button', class: 'hbars__btn', onclick: () => onSelect(c.tag), 'aria-label': `${c.tag} ${c.count}件。この評価の声を読む` }, row)
        : row);
    }));
}

/* ---------- 月別の縦棒（HTMLで描画・欠損は明示） ---------- */
export function columnChart({ series, highlight = () => true, ariaLabel, stacked = null, unit = '件' }) {
  const values = series.map((p) => (stacked ? stacked.total(p) : p.value)).filter((v) => v != null);
  const max = Math.max(1, ...values);
  const chart = h('div', { class: 'cols', role: 'img', 'aria-label': ariaLabel });
  for (const p of series) {
    const total = stacked ? stacked.total(p) : p.value;
    const on = highlight(p.month);
    const col = h('div', { class: ['cols__col', !on && 'cols__col--dim'] });
    const plot = h('div', { class: 'cols__plot' });
    if (total == null) {
      plot.append(h('span', { class: 'cols__missing' }, 'データなし'));
    } else {
      plot.append(h('span', { class: 'cols__val' }, `${num(total)}${unit}`));
      const bar = h('div', { class: 'cols__bar', style: { height: `${(total / max) * 100}%` } });
      if (stacked) {
        for (const part of stacked.parts) {
          const v = p[part.key];
          if (v) bar.append(h('span', { class: `cols__part cols__part--${part.cls}`, style: { height: `${(v / total) * 100}%` } }));
        }
      }
      plot.append(bar);
    }
    col.append(plot, h('span', { class: 'cols__label' }, monthLabel(p.month, { short: true })));
    chart.append(col);
  }
  return chart;
}

/** グラフの数値を表でも読めるようにする */
export function dataTable(caption, headers, rows) {
  return h('details', { class: 'table-toggle' },
    h('summary', null, '数値を表で見る'),
    h('div', { class: 'scroll' },
      h('table', { class: 'data-table' },
        h('caption', { class: 'sr-only' }, caption),
        h('thead', null, h('tr', null, headers.map((x, i) => h('th', { scope: 'col', class: i ? 'num' : null }, x)))),
        h('tbody', null, rows.map((r) => h('tr', null, r.map((c, i) => (i
          ? h('td', { class: 'num' }, c)
          : h('th', { scope: 'row' }, c)))))))));
}

/* ---------- コピー ---------- */
export async function copyText(text, fallbackTarget) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return 'copied';
    }
  } catch { /* 下の代替手段へ */ }
  try {
    const ta = h('textarea', { class: 'clipboard-helper', readonly: true, 'aria-hidden': 'true' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    ta.remove();
    if (ok) return 'copied';
  } catch { /* 手動コピーへ */ }
  if (fallbackTarget) {
    const range = document.createRange();
    range.selectNodeContents(fallbackTarget);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  return 'manual';
}

export function copyButton({ getText, target, label = 'コピーする', statusEl, trackAs }) {
  const text = h('span', null, label);
  const btn = h('button', { type: 'button', class: 'btn btn--copy' }, icon('copy'), text);
  btn.addEventListener('click', async () => {
    const result = await copyText(getText(), target);
    if (trackAs) trackEvent(trackAs, { result });
    const msg = result === 'copied'
      ? 'コピーしました'
      : '文章を選択しました。長押し（または Ctrl+C）でコピーしてください';
    btn.classList.toggle('is-done', result === 'copied');
    text.textContent = result === 'copied' ? 'コピーしました' : label;
    if (statusEl) statusEl.textContent = msg;
    setTimeout(() => { text.textContent = label; btn.classList.remove('is-done'); }, 2400);
  });
  return btn;
}

/* ---------- 状態表示 ---------- */
export function emptyState(message, action) {
  return h('div', { class: 'empty-state', role: 'status' }, h('p', null, message), action);
}

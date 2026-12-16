/**
 * 集計層（DOMに依存しない純粋関数）
 *
 * - 率は「月ごとの率の平均」ではなく、期間の分子合計 / 分母合計 で計算する
 * - 分母0は null（画面では「算出できません」）
 * - 欠損月は 0 とみなさず、missingMonths として返す
 * - スナップショット値（公開口コミ総数・平均評価）は期間に左右されない
 */

export const PERIODS = Object.freeze({
  latest: Object.freeze({ key: 'latest', label: '最新集計月', span: 1 }),
  '3m': Object.freeze({ key: '3m', label: '直近3か月', span: 3 }),
  all: Object.freeze({ key: 'all', label: '全期間', span: Infinity }),
});

export const PERIOD_KEYS = Object.freeze(Object.keys(PERIODS));

/** 'YYYY-MM' に n か月を足す */
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  const yy = Math.floor(idx / 12);
  const mm = (idx % 12) + 1;
  return `${yy}-${String(mm).padStart(2, '0')}`;
}

export function monthRange(start, end) {
  const out = [];
  for (let m = start; m <= end; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** 期間キーから対象月を解決する */
export function resolvePeriod(data, key) {
  const p = PERIODS[key] ?? PERIODS.latest;
  const end = data.latestMonth;
  const earliest = data.monthly.length ? data.monthly[0].month : end;
  let start = Number.isFinite(p.span) ? addMonths(end, -(p.span - 1)) : earliest;
  if (start > end) start = end;
  const months = monthRange(start, end);
  const present = new Set(data.monthly.map((r) => r.month));
  return {
    key: p.key,
    label: p.label,
    start,
    end,
    months,
    missingMonths: months.filter((m) => !present.has(m)),
  };
}

/** 率（0〜1）。分母が0・欠損なら null */
export function ratio(num, den) {
  if (num == null || den == null || den <= 0) return null;
  return num / den;
}

/** 0〜1 の率を整数パーセントへ（四捨五入）。null は null */
export function toPercent(r) {
  return r == null || !Number.isFinite(r) ? null : Math.round(r * 100);
}

function sumField(rows, field) {
  // 1つでも欠損があれば、その期間の合計は「不完全」として null を返す
  if (!rows.length) return null;
  let total = 0;
  for (const r of rows) {
    if (r[field] == null) return null;
    total += r[field];
  }
  return total;
}

/** 期間のサマリー（HOME / OUR VALUE で使用） */
export function summarize(data, periodKey) {
  const period = resolvePeriod(data, periodKey);
  const rows = data.monthly.filter((r) => r.month >= period.start && r.month <= period.end);
  const complete = period.missingMonths.length === 0;
  const s = (f) => (complete ? sumField(rows, f) : null);

  const consultations = s('consultations');
  const reviewSeen = s('reviewSeen');
  const reviewNotSeen = s('reviewNotSeen');
  const reviewUnknown = s('reviewUnknown');
  const confirmed = reviewSeen != null && reviewNotSeen != null ? reviewSeen + reviewNotSeen : null;
  const referral = s('referralConsultations');
  const repeat = s('repeatConsultations');

  return {
    period,
    complete,
    consultations,
    reviewSeen,
    reviewNotSeen,
    reviewUnknown,
    confirmed,
    seenRate: ratio(reviewSeen, confirmed),
    referral,
    referralRate: ratio(referral, consultations),
    repeat,
    repeatRate: ratio(repeat, consultations),
    newReviews: s('newReviews'),
    decisiveConfirmed: s('decisiveConfirmed'),
    decisiveYes: s('decisiveYes'),
    decisiveRate: ratio(s('decisiveYes'), s('decisiveConfirmed')),
  };
}

/** 月別の系列（欠損は value:null のまま返す） */
export function monthlySeries(data, periodKey, field) {
  const period = resolvePeriod(data, periodKey);
  const byMonth = new Map(data.monthly.map((r) => [r.month, r]));
  return period.months.map((m) => ({ month: m, value: byMonth.get(m)?.[field] ?? null }));
}

/** 掲載サンプルのタグ集計（複数タグ可）。order の順で同数を並べる */
export function tagCounts(items, order = []) {
  const counts = new Map();
  for (const it of items) for (const t of it.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const rank = (t) => { const i = order.indexOf(t); return i === -1 ? order.length : i; };
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || rank(a.tag) - rank(b.tag) || a.tag.localeCompare(b.tag, 'ja'));
}

/** お客様の声の絞り込み（空値は条件なし）。新しい順 */
export function filterVoices(items, f = {}) {
  return items
    .filter((it) => !f.workCategory || it.workCategory === f.workCategory)
    .filter((it) => !f.workType || it.workType === f.workType)
    .filter((it) => !f.sourceType || it.sourceType === f.sourceType)
    .filter((it) => !f.tag || it.tags.includes(f.tag))
    .slice()
    .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate) || a.id.localeCompare(b.id));
}

export function uniqueValues(items, field) {
  return [...new Set(items.map((it) => it[field]))].sort((a, b) => a.localeCompare(b, 'ja'));
}

/** 最新集計月に掲載された声かどうか（NEW 表示用） */
export function isLatestMonthVoice(item, latestMonth) {
  return item.publishedDate.slice(0, 7) === latestMonth;
}

/** 指定月に掲載された声（新しい順） */
export function voicesInMonth(items, month) {
  return filterVoices(items, {}).filter((it) => it.publishedDate.slice(0, 7) === month);
}

/**
 * 最新集計月と前月の比較（同じ定義の月次値どうしのみ）。
 * どちらかが欠損なら diff は null（比較を表示しない）。
 */
export function monthOverMonth(data, field) {
  const cur = data.monthly.find((r) => r.month === data.latestMonth)?.[field] ?? null;
  const prevMonth = addMonths(data.latestMonth, -1);
  const prev = data.monthly.find((r) => r.month === prevMonth)?.[field] ?? null;
  return { month: data.latestMonth, prevMonth, current: cur, previous: prev, diff: cur != null && prev != null ? cur - prev : null };
}

/** 最も多いタグ（同数はすべて返す）。該当なしは空配列 */
export function topTags(items, order = []) {
  const counts = tagCounts(items, order);
  if (!counts.length) return [];
  return counts.filter((c) => c.count === counts[0].count);
}

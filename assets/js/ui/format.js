/** 表示用の書式（DOMに依存しない） */

export function monthLabel(ym, { short = false } = {}) {
  if (!ym) return '—';
  const [y, m] = ym.split('-').map(Number);
  return short ? `${m}月` : `${y}年${m}月`;
}

export function dateLabel(ymd) {
  if (!ymd) return '不明';
  const [y, m, d] = ymd.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

/** ISO日時 → 日本時間の日付（不明は「不明」） */
export function dateTimeLabel(iso) {
  if (!iso) return '不明';
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '不明';
  return new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric' }).format(t);
}

export function num(n) {
  return n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('ja-JP');
}

export function rating(n) {
  return n == null || !Number.isFinite(n) ? '—' : n.toFixed(1);
}

export function periodRangeLabel(period) {
  const n = period.months.length;
  if (n <= 1) return monthLabel(period.end);
  const sameYear = period.start.slice(0, 4) === period.end.slice(0, 4);
  const end = sameYear ? monthLabel(period.end, { short: true }) : monthLabel(period.end);
  return `${monthLabel(period.start)}〜${end}（${n}か月）`;
}

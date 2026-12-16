/**
 * 公開用データの検証・正規化（DOMに依存しない純粋関数）
 *
 * 方針：fail-closed（あやしいデータは表示しない）
 *  - 許可リストに無い項目が1つでもあれば、データ全体を表示しない（個人情報の混入を想定）
 *  - 不変条件（見た＋見ていない＋未確認＝対象相談件数 など）が崩れていれば表示しない
 *  - 欠損は null のまま保持し、0 とは区別する
 *  - 口コミ投稿先URLは許可リストに一致する https のみ採用。それ以外は null（リンクを出さない）
 */

const TOP_KEYS = ['schemaVersion', 'mode', 'disclaimer', 'generatedAt', 'latestMonth', 'reviewSnapshot', 'monthly', 'voiceSample', 'action'];
const SNAPSHOT_KEYS = ['asOf', 'totalCount', 'averageRating'];
const MONTH_KEYS = ['month', 'consultations', 'reviewSeen', 'reviewNotSeen', 'reviewUnknown', 'referralConsultations', 'repeatConsultations', 'newReviews', 'decisiveConfirmed', 'decisiveYes'];
const COUNT_KEYS = MONTH_KEYS.slice(1);
const SAMPLE_KEYS = ['isCompletePopulation', 'items'];
const ITEM_KEYS = ['id', 'publishedDate', 'sourceType', 'workType', 'workCategory', 'tags', 'rating', 'title', 'body'];
const ACTION_KEYS = ['reviewUrl', 'message', 'oralExample'];

const RE_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const RE_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const RE_ID = /^[A-Za-z0-9_-]{1,40}$/;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isStr = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

function unknownKeys(obj, allowed) {
  return Object.keys(obj).filter((k) => !allowed.includes(k));
}

/** 個人情報らしき文字列（電話番号・メール・URL）を含む掲載文は採用しない */
function looksPersonal(text) {
  return /[\w.+-]+@[\w-]+\.[\w.]+/.test(text)
    || /0\d{1,4}[-‐ー−]?\d{1,4}[-‐ー−]?\d{3,4}/.test(text)
    || /https?:\/\//i.test(text);
}

export function isAllowedReviewUrl(url, allowlist) {
  if (typeof url !== 'string') return false;
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  return allowlist.some((prefix) => u.href.startsWith(prefix));
}

/**
 * @param {unknown} raw  Provider が返した生データ
 * @param {{expectedMode:'demo'|'production', config:object}} opts
 * @returns {{ok:boolean, errors:string[], warnings:string[], data:object|null}}
 */
export function validateDataset(raw, { expectedMode, config }) {
  const errors = [];
  const warnings = [];
  const fail = () => ({ ok: false, errors, warnings, data: null });

  if (!isObj(raw)) { errors.push('データがオブジェクト形式ではありません。'); return fail(); }

  const extraTop = unknownKeys(raw, TOP_KEYS);
  if (extraTop.length) errors.push(`許可されていない項目が含まれています：${extraTop.join(', ')}`);

  // バージョン・モード
  const major = typeof raw.schemaVersion === 'string' ? Number(raw.schemaVersion.split('.')[0]) : NaN;
  if (major !== config.supportedSchemaMajor) errors.push(`対応していないデータ形式です（schemaVersion: ${String(raw.schemaVersion)}）。`);
  if (raw.mode !== 'demo' && raw.mode !== 'production') errors.push('mode は demo または production である必要があります。');
  else if (raw.mode !== expectedMode) errors.push(`取得元の想定（${expectedMode}）とデータのmode（${raw.mode}）が一致しません。`);

  // 作成時点（不明は許容して「更新時点不明」と表示）
  let generatedAt = null;
  if (raw.generatedAt != null) {
    const t = Date.parse(raw.generatedAt);
    if (Number.isNaN(t)) warnings.push('データ作成日時の形式が不正なため「不明」と表示します。');
    else generatedAt = raw.generatedAt;
  } else {
    warnings.push('データ作成日時が未設定です。');
  }

  if (!RE_MONTH.test(raw.latestMonth ?? '')) errors.push('latestMonth（最新集計月）が YYYY-MM 形式ではありません。');

  // 口コミのスナップショット（時点固定値）
  const snap = { asOf: null, totalCount: null, averageRating: null };
  if (raw.reviewSnapshot != null) {
    if (!isObj(raw.reviewSnapshot)) errors.push('reviewSnapshot の形式が不正です。');
    else {
      const ex = unknownKeys(raw.reviewSnapshot, SNAPSHOT_KEYS);
      if (ex.length) errors.push(`reviewSnapshot に許可されていない項目があります：${ex.join(', ')}`);
      const s = raw.reviewSnapshot;
      if (s.asOf != null) { if (RE_DATE.test(s.asOf)) snap.asOf = s.asOf; else errors.push('reviewSnapshot.asOf の形式が不正です。'); }
      if (s.totalCount != null) { if (isCount(s.totalCount)) snap.totalCount = s.totalCount; else errors.push('公開口コミ総数が0以上の整数ではありません。'); }
      if (s.averageRating != null) {
        if (typeof s.averageRating === 'number' && s.averageRating >= 1 && s.averageRating <= 5) snap.averageRating = s.averageRating;
        else errors.push('平均評価は1〜5または未設定である必要があります。');
      }
      if ((snap.totalCount != null || snap.averageRating != null) && snap.asOf == null) warnings.push('口コミの集計時点が未設定です。');
      if (snap.totalCount === 0 && snap.averageRating != null) errors.push('口コミ総数0件なのに平均評価が設定されています。');
    }
  }

  // 月次集計
  const monthly = [];
  if (!Array.isArray(raw.monthly)) errors.push('monthly（月次集計）が配列ではありません。');
  else {
    const seen = new Set();
    raw.monthly.forEach((row, i) => {
      const at = `monthly[${i}]`;
      if (!isObj(row)) { errors.push(`${at} の形式が不正です。`); return; }
      const ex = unknownKeys(row, MONTH_KEYS);
      if (ex.length) errors.push(`${at} に許可されていない項目があります：${ex.join(', ')}`);
      if (!RE_MONTH.test(row.month ?? '')) { errors.push(`${at}.month が YYYY-MM 形式ではありません。`); return; }
      if (seen.has(row.month)) { errors.push(`${row.month} が重複しています。`); return; }
      seen.add(row.month);
      const out = { month: row.month };
      for (const k of COUNT_KEYS) {
        const v = row[k];
        if (v == null) out[k] = null; // 欠損（0ではない）
        else if (isCount(v)) out[k] = v;
        else { errors.push(`${row.month} の ${k} が0以上の整数ではありません。`); out[k] = null; }
      }
      const parts = [out.reviewSeen, out.reviewNotSeen, out.reviewUnknown];
      if (out.consultations != null && parts.every((v) => v != null)) {
        if (parts[0] + parts[1] + parts[2] !== out.consultations) {
          errors.push(`${row.month}：見た＋見ていない＋未確認 が対象相談件数と一致しません。`);
        }
      } else if (parts.some((v) => v != null) || out.consultations != null) {
        warnings.push(`${row.month}：口コミ閲覧の内訳に欠損があります。`);
      }
      if (out.decisiveYes != null && out.decisiveConfirmed != null && out.decisiveYes > out.decisiveConfirmed) {
        errors.push(`${row.month}：口コミが決め手になった件数が確認数を超えています。`);
      }
      for (const k of ['referralConsultations', 'repeatConsultations', 'reviewSeen', 'reviewNotSeen', 'reviewUnknown', 'decisiveConfirmed']) {
        if (out[k] != null && out.consultations != null && out[k] > out.consultations) {
          errors.push(`${row.month}：${k} が対象相談件数を超えています。`);
        }
      }
      monthly.push(out);
    });
    monthly.sort((a, b) => a.month.localeCompare(b.month));
    if (RE_MONTH.test(raw.latestMonth ?? '') && monthly.some((m) => m.month > raw.latestMonth)) {
      errors.push('最新集計月より後の月次データがあります。');
    }
  }

  // お客様の声（掲載サンプル）
  const items = [];
  let isCompletePopulation = false;
  if (raw.voiceSample != null) {
    if (!isObj(raw.voiceSample)) errors.push('voiceSample の形式が不正です。');
    else {
      const ex = unknownKeys(raw.voiceSample, SAMPLE_KEYS);
      if (ex.length) errors.push(`voiceSample に許可されていない項目があります：${ex.join(', ')}`);
      isCompletePopulation = raw.voiceSample.isCompletePopulation === true;
      const list = Array.isArray(raw.voiceSample.items) ? raw.voiceSample.items : [];
      const ids = new Set();
      list.forEach((it, i) => {
        const at = `お客様の声[${i}]`;
        if (!isObj(it)) { warnings.push(`${at} の形式が不正なため除外しました。`); return; }
        const exItem = unknownKeys(it, ITEM_KEYS);
        if (exItem.length) { errors.push(`${at} に許可されていない項目があります：${exItem.join(', ')}`); return; }
        const problems = [];
        if (!RE_ID.test(it.id ?? '') || ids.has(it.id)) problems.push('id');
        if (!RE_DATE.test(it.publishedDate ?? '')) problems.push('publishedDate');
        if (!config.sourceTypes.includes(it.sourceType)) problems.push('sourceType');
        if (!isStr(it.workType, 30)) problems.push('workType');
        if (!isStr(it.workCategory, 30)) problems.push('workCategory');
        if (!isStr(it.title, 60)) problems.push('title');
        if (!isStr(it.body, 400)) problems.push('body');
        if (!Array.isArray(it.tags) || !it.tags.every((t) => isStr(t, 20))) problems.push('tags');
        if (it.rating != null && !(Number.isInteger(it.rating) && it.rating >= 1 && it.rating <= 5)) problems.push('rating');
        if (it.rating != null && it.sourceType !== 'Google口コミ') problems.push('rating(取得種別)');
        if (isStr(it.title, 60) && isStr(it.body, 400) && looksPersonal(it.title + it.body)) problems.push('個人情報らしき記載');
        if (problems.length) { warnings.push(`${at} を除外しました（${problems.join('・')}）。`); return; }
        ids.add(it.id);
        items.push({
          id: it.id,
          publishedDate: it.publishedDate,
          sourceType: it.sourceType,
          workType: it.workType.trim(),
          workCategory: it.workCategory.trim(),
          tags: [...new Set(it.tags.map((t) => t.trim()))],
          rating: it.rating ?? null,
          title: it.title.trim(),
          body: it.body.trim(),
        });
      });
    }
  }

  // 口コミ案内
  const action = { reviewUrl: null, message: null, oralExample: null };
  if (raw.action != null) {
    if (!isObj(raw.action)) errors.push('action の形式が不正です。');
    else {
      const ex = unknownKeys(raw.action, ACTION_KEYS);
      if (ex.length) errors.push(`action に許可されていない項目があります：${ex.join(', ')}`);
      if (raw.action.reviewUrl != null) {
        if (isAllowedReviewUrl(raw.action.reviewUrl, config.reviewUrlAllowlist)) action.reviewUrl = raw.action.reviewUrl;
        else warnings.push('口コミ投稿先URLが許可リストに無いため、リンクを表示しません。');
      }
      if (isStr(raw.action.message, 300)) action.message = raw.action.message.trim();
      if (isStr(raw.action.oralExample, 300)) action.oralExample = raw.action.oralExample.trim();
    }
  }

  if (errors.length) return fail();

  return {
    ok: true,
    errors,
    warnings,
    data: Object.freeze({
      schemaVersion: raw.schemaVersion,
      mode: raw.mode,
      disclaimer: isStr(raw.disclaimer, 200) ? raw.disclaimer : null,
      generatedAt,
      latestMonth: raw.latestMonth,
      reviewSnapshot: Object.freeze(snap),
      monthly: Object.freeze(monthly.map(Object.freeze)),
      voiceSample: Object.freeze({ isCompletePopulation, items: Object.freeze(items.map(Object.freeze)) }),
      action: Object.freeze(action),
    }),
  };
}

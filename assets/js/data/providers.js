/**
 * データ取得層（DataProvider）
 *
 * どの Provider も `load()` で「検証前の公開用JSON」を返すだけです。
 * 画面側は Provider の種類を知りません。検証は validate.js、集計は metrics.js が担当します。
 *
 * 本番切替時は CONFIG.dataSource を 'public' にするだけで、
 * HTML/CSS/画面ロジックは変更不要です。
 */

export class DataLoadError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'DataLoadError';
    this.cause = cause;
  }
}

async function fetchSameOriginJson(path) {
  const url = new URL(path, document.baseURI);
  if (url.origin !== location.origin) {
    // 外部の取得先（スプレッドシート・GAS等）は設計上許可しない
    throw new DataLoadError('同一オリジン以外からのデータ取得は許可されていません。');
  }
  let res;
  try {
    res = await fetch(url.href, { cache: 'no-store', credentials: 'same-origin' });
  } catch (e) {
    throw new DataLoadError('データを取得できませんでした。通信状態を確認してください。', e);
  }
  if (res.url && new URL(res.url).origin !== location.origin) {
    throw new DataLoadError('同一オリジン以外へ転送されたため、データを使用しません。');
  }
  if (!res.ok) throw new DataLoadError(`データを取得できませんでした（HTTP ${res.status}）。`);
  try {
    return await res.json();
  } catch (e) {
    throw new DataLoadError('データの形式が正しくありません。', e);
  }
}

/** 架空のデモデータ（data/demo.json）。mode:"demo" を期待する */
export class DemoProvider {
  constructor(path) { this.path = path; this.expectedMode = 'demo'; }
  load() { return fetchSameOriginJson(this.path); }
}

/**
 * 公開承認済みデータ（data/public-data.json）。mode:"production" を期待する。
 * 取得に失敗してもデモデータへは切り替えません（デモ値を実績として表示しないため）。
 */
export class PublicJsonProvider {
  constructor(path) { this.path = path; this.expectedMode = 'production'; }
  load() { return fetchSameOriginJson(this.path); }
}

/**
 * 単一HTMLプレビュー（preview.html）用。ページ内の <script type="application/json" id="embedded-data"> を読む。
 * ファイルを直接開く（file://）確認用で、公開サイトでは使いません。
 */
export class EmbeddedDemoProvider {
  constructor() { this.expectedMode = 'demo'; }
  async load() {
    const el = document.getElementById('embedded-data');
    if (!el) throw new DataLoadError('埋め込みデータが見つかりません。');
    try { return JSON.parse(el.textContent); } catch (e) { throw new DataLoadError('埋め込みデータの形式が正しくありません。', e); }
  }
}

export function createProvider(config) {
  switch (config.dataSource) {
    case 'demo': return new DemoProvider(config.endpoints.demo);
    case 'embedded-demo': return new EmbeddedDemoProvider();
    case 'public': return new PublicJsonProvider(config.endpoints.public);
    default: throw new Error(`未知のデータソースです: ${config.dataSource}`);
  }
}

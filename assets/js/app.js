/**
 * アプリ本体：データ取得 → 検証 → 画面描画 の流れをつなぐだけの層
 *
 *  Provider（providers.js）  … どこから取るか
 *  validateDataset（validate.js）… 表示してよいデータか
 *  metrics（metrics.js）     … どう集計するか
 *  views/*.js               … どう見せるか
 */
import { CONFIG } from './config.js';
import { createProvider } from './data/providers.js';
import { validateDataset } from './data/validate.js';
import { PERIOD_KEYS } from './data/metrics.js';
import { h, clear } from './ui/dom.js';
import { dateTimeLabel, dateLabel } from './ui/format.js';
import { renderHome } from './views/home.js';
import { renderMyWork } from './views/mywork.js';
import { renderVoice } from './views/voice.js';
import { renderValue } from './views/value.js';
import { renderAction } from './views/action.js';
import { startAnalytics, trackPage, trackEvent } from './analytics.js';

const VIEWS = { home: renderHome, 'my-work': renderMyWork, voice: renderVoice, value: renderValue, action: renderAction };

/* ---- 閲覧者ごとの小さな記憶（使えなくても動く） ---- */
const store = {
  get(k) { try { return sessionStorage.getItem(`mtm:${k}`); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(`mtm:${k}`, v); } catch { /* 無視 */ } },
};

const state = {
  period: PERIOD_KEYS.includes(store.get('period')) ? store.get('period') : 'latest',
  workCategory: '',
  voiceFilters: {},
};

const main = document.getElementById('main');
const statusBar = document.getElementById('data-status');
let dataset = null;

function routeFromHash() {
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  return id === '' ? 'home' : id;
}

function navigate(id) {
  if (routeFromHash() === id) render();
  else location.hash = id;
}

const ctx = {
  config: CONFIG,
  state,
  navigate,
  setPeriod(p) { state.period = p; store.set('period', p); },
  setWorkCategory(c) { state.workCategory = c; },
  setVoiceFilters(f) { state.voiceFilters = { ...f }; },
  track: trackEvent,
};

function markNav(id) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function renderStatus(data, warnings) {
  clear(statusBar);
  if (!data) return;
  const isDemo = data.mode === 'demo';
  statusBar.append(...[
    isDemo && h('span', { class: 'status__demo' }, 'DEMO・架空データ'),
    h('span', null, `データ作成：${dateTimeLabel(data.generatedAt)}`),
    h('span', null, `口コミ集計：${data.reviewSnapshot.asOf ? `${dateLabel(data.reviewSnapshot.asOf)}時点` : '時点不明'}`),
    warnings.length ? h('span', { class: 'status__warn' }, `一部の掲載例を表示していません（${warnings.length}件）`) : null,
  ].filter(Boolean));
  document.documentElement.dataset.mode = data.mode;
}

let firstRender = true;
function render() {
  const id = routeFromHash();
  const view = VIEWS[id];
  markNav(view ? id : '');
  clear(main);
  if (!dataset) return;
  if (!view) {
    document.title = 'ページが見つかりません｜松もとの今';
    main.append(h('div', { class: 'view band' },
      h('h1', { class: 'page-title', tabindex: '-1' }, 'ページが見つかりません'),
      h('p', null, 'URLが変わったか、ページが移動した可能性があります。'),
      h('a', { class: 'btn btn--primary', href: '#home' }, 'HOMEへ戻る')));
  } else {
    const { title, node } = view({ ...ctx, data: dataset });
    document.title = `${title}｜リフォームの松もと`;
    main.append(node);
    trackPage(id, document.title);
  }
  if (!firstRender) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    main.querySelector('h1')?.focus({ preventScroll: true });
  }
  firstRender = false;
}

function renderError(title, detail) {
  clear(main).append(h('div', { class: 'view band state-msg', role: 'alert' },
    h('h1', { class: 'page-title' }, title),
    h('p', null, detail),
    h('p', { class: 'caption' }, '正しいデータが確認できるまで、数値やお客様の声は表示しません（デモデータへの自動切り替えも行いません）。'),
    h('button', { type: 'button', class: 'btn btn--primary', onclick: () => location.reload() }, '再読み込み')));
}

async function boot() {
  main.setAttribute('aria-busy', 'true');
  let raw;
  const provider = createProvider(CONFIG);
  try {
    raw = await provider.load();
  } catch (e) {
    main.removeAttribute('aria-busy');
    renderError('データを読み込めませんでした', e.message);
    return;
  }
  const result = validateDataset(raw, { expectedMode: provider.expectedMode, config: CONFIG });
  main.removeAttribute('aria-busy');
  if (!result.ok) {
    console.warn('[data] 検証エラー', result.errors);
    renderError('表示できないデータが含まれています', '公開用データの確認が必要です。管理担当者に連絡してください。');
    return;
  }
  if (result.warnings.length) console.info('[data] 注意', result.warnings);
  dataset = result.data;
  renderStatus(dataset, result.warnings.filter((w) => w.startsWith('お客様の声')));
  if (startAnalytics(CONFIG.analytics.measurementId, dataset.mode)) {
    document.getElementById('analytics-note')?.removeAttribute('hidden');
  }
  render();
}

window.addEventListener('hashchange', render);
boot();

/**
 * 閲覧数の計測（Googleアナリティクス 4）
 *
 * ・計測するのは「どの画面が何回・どれくらい見られたか」という全体の数字だけです。
 * ・氏名やメールなど個人を特定する情報は送りません。ユーザーIDも使いません。
 * ・広告用の機能（Googleシグナル・広告のパーソナライズ）はオフにしています。
 * ・本番データ（mode: production）で、測定IDが設定されているときだけ動きます。
 *   デモ表示や、ローカルでの確認では何も送りません。
 */
const ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;
let active = false;

export function startAnalytics(measurementId, mode) {
  if (active || mode !== 'production' || !ID_PATTERN.test(measurementId || '')) return false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false, // 画面の切り替えごとに下の trackPage で送る
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.append(s);
  active = true;
  return true;
}

/** 画面ごとの表示を1回として送る（#home などの画面名で集計できるようにする） */
export function trackPage(viewId, title) {
  if (!active) return;
  const path = `${location.pathname}#${viewId}`;
  window.gtag('event', 'page_view', {
    page_title: title,
    page_location: `${location.origin}${path}`,
    page_path: path,
  });
}

/** 画面の中の操作（声のコピーなど）を数える。値には個人情報を入れないこと */
export function trackEvent(name, params = {}) {
  if (!active) return;
  window.gtag('event', name, params);
}

/** ④ OUR VALUE｜松もとが選ばれる理由 */
import { h, clear } from '../ui/dom.js';
import { COPY } from '../content.js';
import { summarize, toPercent, ratio, tagCounts, monthlySeries, resolvePeriod } from '../data/metrics.js';
import { num, monthLabel } from '../ui/format.js';
import {
  pageHead, sectionHead, tagBars, periodSwitch, periodCaption, kpiCard, seenBreakdown, columnChart, dataTable,
} from '../ui/components.js';

export function renderValue(ctx) {
  const { data, state, config } = ctx;
  const items = data.voiceSample.items;
  const counts = tagCounts(items, config.tagOrder);
  const tagTotal = counts.reduce((a, c) => a + c.count, 0);

  const reasons = h('section', { class: 'band band--tight', 'aria-labelledby': 'value-reasons' },
    sectionHead('お客様が評価してくださったこと', {
      id: 'value-reasons',
      sub: `届いた声${num(items.length)}件に付いた評価ポイントです。項目を押すと、その声を読めます。`,
    }),
    h('div', { class: 'reasons' },
      counts[0] && h('div', { class: 'reasons__top' },
        h('p', { class: 'reasons__label' }, 'いちばん多く挙がった評価'),
        h('p', { class: 'reasons__word' }, counts[0].tag),
        h('p', { class: 'reasons__count' }, `届いた声${num(items.length)}件中 ${num(counts[0].count)}件`)),
      h('div', { class: 'reasons__bars' },
        tagBars(counts, {
          denominator: items.length,
          onSelect: (tag) => { ctx.setVoiceFilters({ tag }); ctx.navigate('voice'); },
        }),
        h('p', { class: 'caption' },
          `1件の声に複数の評価ポイントが付くため、合計（${num(tagTotal)}件）は声の件数を上回ります。口コミ全体（${num(data.reviewSnapshot.totalCount)}件）の集計ではありません。`))));

  /* --- 期間で変わる相談の数字 --- */
  const cards = h('div', { class: 'kpi-grid kpi-grid--3' });
  const breakdown = h('div', { class: 'panel' });
  const caption = h('div');
  const chartsBox = h('div', { class: 'charts' });

  function draw() {
    const sm = summarize(data, state.period);
    const period = resolvePeriod(data, state.period);
    const inPeriod = (m) => period.months.includes(m);
    const refPct = toPercent(sm.referralRate);
    const repPct = toPercent(sm.repeatRate);

    clear(caption).append(periodCaption(sm));
    clear(cards).append(
      kpiCard({ label: '対象のご相談', value: num(sm.consultations), unit: sm.consultations == null ? null : '件', note: '新規・リピートを含む、工事のご相談' }),
      kpiCard({ label: '紹介によるご相談', value: num(sm.referral), unit: sm.referral == null ? null : '件',
        detail: refPct == null ? '算出できません' : `ご相談の${refPct}%`, note: '会社を知ったきっかけが「紹介」' }),
      kpiCard({ label: 'リピートのご相談', value: num(sm.repeat), unit: sm.repeat == null ? null : '件',
        detail: repPct == null ? '算出できません' : `ご相談の${repPct}%`, note: '以前にもご依頼いただいたお客様' }),
    );
    // 口コミが決め手になった割合：データがある場合だけ表示（閲覧率とは別の指標）
    if (sm.decisiveConfirmed != null) {
      const dPct = toPercent(sm.decisiveRate);
      cards.append(kpiCard({
        label: '口コミが決め手になった割合', value: dPct == null ? '—' : String(dPct), unit: dPct == null ? null : '%',
        detail: dPct == null ? '確認できたデータがありません' : `確認できた${num(sm.decisiveConfirmed)}件中 ${num(sm.decisiveYes)}件`,
        note: '「決め手の一つ」と答えた方の割合。閲覧率とは別の数字です',
      }));
      cards.classList.add('kpi-grid--4');
    }
    clear(breakdown).append(h('h3', { class: 'block-title' }, '相談時の口コミ閲覧'), seenBreakdown(sm));

    const all = monthlySeries(data, 'all', 'consultations').map((p) => p.month);
    const rows = all.map((m) => data.monthly.find((r) => r.month === m) ?? { month: m });
    const consult = rows.map((r) => ({ month: r.month, value: r.consultations ?? null, reviewSeen: r.reviewSeen, reviewNotSeen: r.reviewNotSeen, reviewUnknown: r.reviewUnknown }));
    const reviews = monthlySeries(data, 'all', 'newReviews');
    const dimNote = period.months.length < all.length ? '色の濃い月が、選択中の期間です。' : '';

    clear(chartsBox).append(
      h('figure', { class: 'chart-card' },
        h('figcaption', null,
          h('h3', { class: 'block-title' }, '月別のご相談と口コミ閲覧'),
          h('p', { class: 'caption' }, `棒の高さがご相談の件数、色分けが相談時の口コミ閲覧の内訳です。${dimNote}`)),
        h('ul', { class: 'legend' },
          h('li', null, h('span', { class: 'swatch swatch--seen' }), '見た'),
          h('li', null, h('span', { class: 'swatch swatch--notseen' }), '見ていない'),
          h('li', null, h('span', { class: 'swatch swatch--unknown' }), '未確認')),
        columnChart({
          series: consult,
          highlight: inPeriod,
          ariaLabel: `月別のご相談件数。${consult.map((p) => `${monthLabel(p.month)} ${p.value == null ? 'データなし' : `${p.value}件`}`).join('、')}`,
          stacked: {
            total: (p) => p.value,
            parts: [
              { key: 'reviewSeen', cls: 'seen' },
              { key: 'reviewNotSeen', cls: 'notseen' },
              { key: 'reviewUnknown', cls: 'unknown' },
            ],
          },
        }),
        dataTable('月別のご相談と口コミ閲覧', ['月', 'ご相談', '見た', '見ていない', '未確認', '閲覧率'],
          consult.map((p) => {
            const den = p.reviewSeen != null && p.reviewNotSeen != null ? p.reviewSeen + p.reviewNotSeen : null;
            const pct = toPercent(ratio(p.reviewSeen, den));
            return [monthLabel(p.month), num(p.value), num(p.reviewSeen), num(p.reviewNotSeen), num(p.reviewUnknown), pct == null ? '—' : `${pct}%`];
          }))),
      h('figure', { class: 'chart-card' },
        h('figcaption', null,
          h('h3', { class: 'block-title' }, '月別の新しい口コミ'),
          h('p', { class: 'caption' }, `その月に新しく投稿された口コミの件数です。累計の口コミ総数とは別の数字です。${dimNote}`)),
        columnChart({
          series: reviews,
          highlight: inPeriod,
          ariaLabel: `月別の新しい口コミ件数。${reviews.map((p) => `${monthLabel(p.month)} ${p.value == null ? 'データなし' : `${p.value}件`}`).join('、')}`,
        }),
        h('p', { class: 'chart-card__sum' }, '選択中の期間の合計：', h('strong', null, sm.newReviews == null ? '算出できません' : `${num(sm.newReviews)}件`)),
        dataTable('月別の新しい口コミ', ['月', '新しい口コミ'], reviews.map((p) => [monthLabel(p.month), p.value == null ? 'データなし' : `${num(p.value)}件`]))),
    );
  }

  const numbers = h('section', { class: 'band band--tight band--paper', 'aria-labelledby': 'value-numbers' },
    sectionHead('ご相談の状況', {
      id: 'value-numbers',
      sub: '紹介とリピートは重なることがあるため、足しても相談件数とは一致しません。',
      aside: periodSwitch(state.period, (p) => { ctx.setPeriod(p); draw(); }, { name: 'value-period' }),
    }),
    caption,
    h('div', { class: 'value-numbers' }, cards, breakdown),
    chartsBox);

  const defs = h('section', { class: 'band band--tight', 'aria-labelledby': 'value-defs' },
    h('h2', { class: 'section-title', id: 'value-defs' }, '数字の見方'),
    h('dl', { class: 'defs' },
      ...[
        ['公開口コミ総数・平均評価', '集計した日の時点での累計値です。期間を切り替えても変わりません。'],
        ['口コミ閲覧率', '相談時に「口コミを見たか」を確認できた方のうち、見ていた方の割合です。確認できなかった方（未確認）は計算に含めません。'],
        ['口コミ閲覧率では分からないこと', '口コミが問い合わせの決め手になったか、受注につながったかは分かりません。この情報は現在取得していないため表示していません。'],
        ['期間の合計と率', '月ごとの率を平均せず、期間内の件数を合計してから計算しています。集計が無い月がある期間は、合計を表示しません。'],
        ['届いた声', '社内で共有するために選んだお客様の声です。口コミ全体の件数や傾向そのものではありません。'],
      ].flatMap(([dt, dd]) => [h('dt', null, dt), h('dd', null, dd)])));

  draw();
  return {
    title: 'OUR VALUE｜選ばれる理由',
    node: h('div', { class: 'view' },
      pageHead({ tone: 'leaf', title: COPY.value.title, lead: COPY.value.lead, art: './assets/img/value-keys.svg', artAlt: '新しい家の鍵と、リボンの付いた家の模型のイラスト' }),
      reasons, numbers, defs),
  };
}

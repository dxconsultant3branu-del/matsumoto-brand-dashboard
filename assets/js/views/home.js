/** ① HOME｜松もとの今（社内報の「今月号」として読む） */
import { h, clear, icon } from '../ui/dom.js';
import { COPY } from '../content.js';
import { summarize, toPercent, filterVoices, voicesInMonth, monthOverMonth, topTags } from '../data/metrics.js';
import { num, rating, dateLabel, monthLabel } from '../ui/format.js';
import {
  kpiCard, periodSwitch, periodCaption, voiceCard, seenBreakdown, stars, sectionHead, copyButton, emptyState,
} from '../ui/components.js';

const CATEGORY_ICON = { '営業・ご提案': 'plan', '施工・現場': 'helmet', '受付・サポート': 'phone' };
const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

function boardNote({ label, value, unit, sub, tone }) {
  return h('li', { class: `note note--${tone}` },
    h('span', { class: 'note__label' }, label),
    h('span', { class: 'note__value' }, value, unit && h('small', null, unit)),
    sub && h('span', { class: 'note__sub' }, sub));
}

export function renderHome(ctx) {
  const { data, state } = ctx;
  const c = COPY.home;
  const items = data.voiceSample.items;
  const month = data.latestMonth;
  const monthName = monthLabel(month);
  const thisMonth = voicesInMonth(items, month);
  const reviewsMoM = monthOverMonth(data, 'newReviews');
  const words = topTags(thisMonth, ctx.config.tagOrder);
  const snap = data.reviewSnapshot;
  const asOf = snap.asOf ? `${dateLabel(snap.asOf)}時点` : '集計時点 不明';

  /* --- 今月号の表紙：あいさつ＋掲示板 --- */
  let reviewsSub = '';
  if (reviewsMoM.diff != null) {
    reviewsSub = reviewsMoM.diff > 0
      ? `前月より${num(reviewsMoM.diff)}件多く届きました`
      : `前月は${num(reviewsMoM.previous)}件でした`;
  }
  const board = h('ul', { class: 'board', 'aria-label': `${monthName}の掲示板` },
    boardNote({ tone: 'paper', label: '今月届いた声', value: num(thisMonth.length), unit: '件', sub: 'お客様からの「ありがとう」' }),
    boardNote({ tone: 'leaf', label: '新しい口コミ', value: num(reviewsMoM.current), unit: reviewsMoM.current == null ? null : '件', sub: reviewsSub }),
    boardNote({
      tone: 'wood', label: '今月よく届いた言葉',
      value: words.length ? words.map((w) => h('span', { class: 'note__word' }, `「${w.tag}」`)) : '—',
      sub: words.length ? `今月の声${num(thisMonth.length)}件のうち、各${num(words[0].count)}件に付いた評価` : '今月の声はまだありません',
    }));

  const cover = h('section', { class: 'cover band', 'aria-labelledby': 'home-title' },
    h('div', { class: 'cover__text' },
      h('p', { class: 'issue' }, h('span', { class: 'issue__month' }, `${monthName}の松もと`), h('span', null, '社内向け')),
      h('h1', { class: 'cover__title', id: 'home-title', tabindex: '-1' }, c.concept.map((t) => h('span', null, t))),
      h('p', { class: 'lead' }, fill(thisMonth.length ? c.greeting : c.greetingEmpty, { month: monthName, count: num(thisMonth.length) })),
      h('div', { class: 'btn-row' },
        h('button', {
          type: 'button', class: 'btn btn--primary',
          onclick: () => {
            const target = document.getElementById('home-thanks');
            target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
            target?.setAttribute('tabindex', '-1');
            target?.focus({ preventScroll: true });
          },
        }, '今月の声を読む'),
        h('a', { class: 'btn btn--ghost', href: '#my-work' }, '自分の仕事から見る'))),
    h('div', { class: 'cover__board' }, board));

  /* --- 今月届いた「ありがとう」：1件を大きく、残りを手紙で --- */
  const list = thisMonth.length ? thisMonth : filterVoices(items, {}).slice(0, 3);
  const [lead, ...rest] = list;
  let thanksBody;
  if (!lead) {
    thanksBody = emptyState('掲載できるお客様の声はまだありません。');
  } else {
    const quote = h('blockquote', { class: 'feature__quote' }, h('p', null, lead.body));
    const status = h('p', { class: 'sr-status', role: 'status', 'aria-live': 'polite' });
    thanksBody = h('div', { class: 'thanks' },
      h('article', { class: 'feature', 'aria-labelledby': 'home-feature' },
        h('h3', { class: 'feature__label', id: 'home-feature' }, '朝礼で読みたい、今月のひとこと'),
        h('p', { class: 'feature__title' }, lead.title),
        quote,
        h('p', { class: 'feature__meta' }, `${lead.workType}のお客様から、${lead.workCategory}の仕事へ`),
        h('p', { class: 'feature__demo' }, '架空の掲載例です'),
        h('div', { class: 'feature__actions' },
          copyButton({
            label: 'この声をコピー',
            trackAs: 'voice_copy',
            target: quote,
            statusEl: status,
            getText: () => `今月のお客様の声：「${lead.body}」（${lead.workType}／${data.mode === 'demo' ? '架空のデモ' : '社内共有'}）`,
          }),
          h('span', { class: 'feature__hint' }, '社内のグループや朝礼で共有できます')),
        status),
      rest.length ? h('div', { class: 'letters' }, rest.map((v) => voiceCard(v, { latestMonth: month, compact: true }))) : null);
  }
  const thanks = h('section', { class: 'band band--tight', 'aria-labelledby': 'home-thanks' },
    sectionHead(thisMonth.length ? `今月届いた「ありがとう」` : '最近届いた「ありがとう」', {
      id: 'home-thanks',
      sub: thisMonth.length ? `${monthName}に届いた${num(thisMonth.length)}件の声です。宛先の仕事ごとに読むこともできます。` : '新しく届いた声を紹介します。',
    }),
    thanksBody,
    h('a', { class: 'text-link', href: '#voice' }, 'これまでに届いた声をすべて読む'));

  /* --- 数字で見る、会社の今 --- */
  const kpiGrid = h('div', { class: 'kpi-grid' });
  const kpiCaption = h('div');
  const storyBox = h('div', { class: 'story__data' });
  function drawPeriod() {
    const sm = summarize(data, state.period);
    const seenPct = toPercent(sm.seenRate);
    const refPct = toPercent(sm.referralRate);
    clear(kpiGrid).append(
      kpiCard({ label: '公開口コミ総数', value: num(snap.totalCount), unit: snap.totalCount != null ? '件' : null, note: `${asOf}の累計` }),
      kpiCard({ label: '平均評価', value: rating(snap.averageRating), unit: snap.averageRating != null ? '/ 5' : null, extra: stars(snap.averageRating, { size: 'md' }), note: asOf }),
      kpiCard({
        label: '口コミ閲覧率', value: seenPct == null ? '—' : String(seenPct), unit: seenPct == null ? null : '%',
        detail: seenPct == null ? '確認データがないため算出できません' : `確認できた${num(sm.confirmed)}件中 ${num(sm.reviewSeen)}件`,
        note: '相談時に「口コミを見たか」を確認できた方の割合',
      }),
      kpiCard({
        label: '紹介によるご相談', value: num(sm.referral), unit: sm.referral == null ? null : '件',
        detail: sm.consultations == null ? 'この期間は算出できません' : `対象相談${num(sm.consultations)}件中${refPct == null ? '' : `（${refPct}%）`}`,
        note: 'お客様からの紹介で始まったご相談',
      }),
    );
    clear(kpiCaption).append(periodCaption(sm));
    clear(storyBox).append(seenBreakdown(sm));
  }
  const numbers = h('section', { class: 'band band--tight', 'aria-labelledby': 'home-numbers' },
    sectionHead('数字で見る、会社の今', {
      id: 'home-numbers',
      sub: '口コミ総数と平均評価は集計時点の値です。期間を切り替えると、相談に関する数字が変わります。',
      aside: periodSwitch(state.period, (p) => { ctx.setPeriod(p); drawPeriod(); }, { name: 'home-period' }),
    }),
    kpiCaption,
    kpiGrid,
    h('div', { class: 'notes-row' },
      h('p', { class: 'caption caption--note' }, '口コミ閲覧率は「相談前に口コミを見ていたか」の割合です。問い合わせの決め手や、受注への影響を示す数字ではありません。'),
      h('p', { class: 'caption caption--note caption--leaf' }, c.noRanking)));

  /* --- みんなの仕事が、次のお客様の安心へ --- */
  const story = h('section', { class: 'band band--tight', 'aria-labelledby': 'home-story' },
    h('div', { class: 'story' },
      h('div', { class: 'story__art arch arch--leaf' },
        h('img', { src: './assets/img/hero-house.svg', alt: '足場が組まれ、外壁を塗り替えている途中の家のイラスト', width: 640, height: 520 })),
      h('div', { class: 'story__body' },
        h('h2', { class: 'story__title', id: 'home-story' }, 'みんなの仕事が、次のお客様の安心へ'),
        h('ol', { class: 'path' },
          h('li', null, h('span', { class: 'path__icon' }, icon('helmet')),
            h('span', null, h('strong', null, '私たちの仕事'), h('span', null, '提案・工事・受付の一つひとつ'))),
          h('li', null, h('span', { class: 'path__icon' }, icon('heart')),
            h('span', null, h('strong', null, 'お客様の声'), h('span', null, '感じたことを言葉にしていただく'))),
          h('li', null, h('span', { class: 'path__icon' }, icon('home')),
            h('span', null, h('strong', null, '次のお客様の安心'), h('span', null, '相談する前に、その言葉を読む')))),
        storyBox,
        h('a', { class: 'btn btn--primary', href: '#action' }, '口コミの案内方法を見る'))));

  /* --- 自分の仕事から見る --- */
  const cats = ctx.config.workCategories.map((cat, i) => {
    const count = items.filter((v) => v.workCategory === cat).length;
    return h('li', null, h('a', { class: `cat-card cat-card--${i % 3}`, href: '#my-work', onclick: () => ctx.setWorkCategory(cat) },
      h('span', { class: 'cat-card__icon' }, icon(CATEGORY_ICON[cat] ?? 'work')),
      h('span', { class: 'cat-card__name' }, cat),
      h('span', { class: 'cat-card__count' }, `届いた声 ${count}件を読む`)));
  });
  const byWork = h('section', { class: 'band band--tight', 'aria-labelledby': 'home-bywork' },
    sectionHead('自分の仕事から見る', { id: 'home-bywork', sub: '担当している仕事を選ぶと、評価されたことと届いた声を読めます。' }),
    h('ul', { class: 'cat-grid' }, cats));

  drawPeriod();
  return { title: 'HOME｜松もとの今', node: h('div', { class: 'view view--home' }, cover, thanks, numbers, story, byWork) };
}

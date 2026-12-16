/** ⑤ ACTION｜口コミ案内 */
import { h } from '../ui/dom.js';
import { COPY } from '../content.js';
import { summarize } from '../data/metrics.js';
import { num, monthLabel } from '../ui/format.js';
import { pageHead, sectionHead, copyButton } from '../ui/components.js';

function templateCard({ title, channel, text, id }) {
  const status = h('p', { class: 'sr-status', role: 'status', 'aria-live': 'polite' });
  const box = h('p', { class: 'template__text', id }, text);
  return h('article', { class: 'template' },
    h('div', { class: 'template__head' },
      h('h3', { class: 'block-title' }, title),
      h('span', { class: 'chip chip--source' }, channel)),
    box,
    h('div', { class: 'template__foot' },
      copyButton({ getText: () => text, target: box, statusEl: status, label: '文面をコピー', trackAs: 'review_message_copy' }),
      status));
}

export function renderAction(ctx) {
  const { data } = ctx;
  const c = COPY.action;
  const a = data.action;
  const sm = summarize(data, 'latest');

  const why = h('section', { class: 'band band--tight', 'aria-labelledby': 'act-why' },
    sectionHead('なぜ、口コミをご案内するのか', { id: 'act-why' }),
    sm.confirmed
      ? h('p', { class: 'why-fact' },
        h('span', null, `${monthLabel(sm.period.end)}は、相談時に確認できた${num(sm.confirmed)}件のうち`),
        h('strong', null, `${num(sm.reviewSeen)}件`),
        h('span', null, 'の方が、事前に口コミを読んでいました。'))
      : null,
    h('ul', { class: 'why' }, c.why.map((w) => h('li', { class: 'why__item' },
      h('h3', null, w.title), h('p', null, w.text)))));

  const flow = h('section', { class: 'band band--tight band--paper', 'aria-labelledby': 'act-flow' },
    sectionHead('ご案内の流れ', { id: 'act-flow' }),
    h('ol', { class: 'steps' }, c.steps.map((st, i) => h('li', { class: 'steps__item' },
      h('span', { class: 'steps__num', 'aria-hidden': 'true' }, String(i + 1)),
      h('div', null, h('h3', null, st.title), h('p', null, st.text))))));

  const templates = [];
  if (a.message) templates.push(templateCard({ title: 'メッセージで送る文例', channel: 'SMS・LINE', text: a.message, id: 'tpl-message' }));
  if (a.oralExample) templates.push(templateCard({ title: '口頭でのお声がけ例', channel: '対面・電話', text: a.oralExample, id: 'tpl-oral' }));

  const urlBox = a.reviewUrl
    ? h('div', { class: 'notice' },
      h('p', null, '口コミの投稿先'),
      h('a', { href: a.reviewUrl, rel: 'noopener noreferrer', target: '_blank', class: 'text-link' }, '投稿ページを開く'))
    : h('div', { class: 'notice notice--pending', role: 'note' },
      h('p', { class: 'notice__title' }, '口コミ投稿先のURL：未設定'),
      h('p', null, '実際の投稿先URLは、公開前に確認してから設定します。それまではリンクやQRコードを表示しません。'));

  const tpl = h('section', { class: 'band band--tight', 'aria-labelledby': 'act-tpl' },
    sectionHead('そのまま使える文例', { id: 'act-tpl', sub: 'ボタンを押すと文面をコピーできます。お客様に合わせて言葉を変えて構いません。' }),
    templates.length ? h('div', { class: 'templates' }, templates) : h('p', { class: 'empty-note' }, '文例は準備中です。'),
    urlBox);

  const rules = h('section', { class: 'band band--tight band--paper', 'aria-labelledby': 'act-rules' },
    sectionHead('大切にしたいこと', { id: 'act-rules', sub: '口コミは、お客様が自由に書くものです。信頼を損なうお願いの仕方はしません。' }),
    h('div', { class: 'rules' },
      h('div', { class: 'rules__col rules__col--do' },
        h('h3', null, h('span', { class: 'rules__mark', 'aria-hidden': 'true' }, '○'), 'すること'),
        h('ul', null, c.do.map((t) => h('li', null, t)))),
      h('div', { class: 'rules__col rules__col--dont' },
        h('h3', null, h('span', { class: 'rules__mark', 'aria-hidden': 'true' }, '×'), 'しないこと'),
        h('ul', null, c.dont.map((t) => h('li', null, t))))));

  const faq = h('section', { class: 'band band--tight', 'aria-labelledby': 'act-faq' },
    sectionHead('よくある迷い', { id: 'act-faq' }),
    h('div', { class: 'faq' }, c.faq.map((f) => h('details', { class: 'faq__item' },
      h('summary', null, f.q), h('p', null, f.a)))),
    h('p', { class: 'caption' }, '投稿先や返信の方針などの運用ルールは、本番運用の前に社内で確認して確定します。'));

  return {
    title: 'ACTION｜口コミ案内',
    node: h('div', { class: 'view' },
      pageHead({ tone: 'wood', title: c.title, lead: c.lead, art: './assets/img/action-message.svg', artAlt: 'スマートフォンにお礼のメッセージが届き、横に感謝のカードが置かれたイラスト' }),
      why, flow, tpl, rules, faq),
  };
}

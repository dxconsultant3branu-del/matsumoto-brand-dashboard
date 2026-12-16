/** ② MY WORK｜仕事の価値（職種・仕事カテゴリ単位。社員個人は扱わない） */
import { h, clear } from '../ui/dom.js';
import { COPY } from '../content.js';
import { filterVoices, tagCounts } from '../data/metrics.js';
import { pageHead, voiceCard, tagBars, emptyState, nextId } from '../ui/components.js';

export function renderMyWork(ctx) {
  const { data, state, config } = ctx;
  const c = COPY.myWork;
  const options = ['', ...config.workCategories];

  const panel = h('div', { class: 'work-panel', id: 'work-panel', role: 'tabpanel', tabindex: '-1' });
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': '仕事のカテゴリ' });
  const tabEls = options.map((cat) => {
    const t = h('button', {
      type: 'button', role: 'tab', class: 'tabs__tab', id: nextId('tab'),
      'aria-controls': 'work-panel', 'data-cat': cat,
    }, cat || 'すべて');
    t.addEventListener('click', () => select(cat, false));
    tabs.append(t);
    return t;
  });
  tabs.addEventListener('keydown', (e) => {
    const i = tabEls.indexOf(document.activeElement);
    if (i < 0) return;
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % tabEls.length;
    if (e.key === 'ArrowLeft') n = (i - 1 + tabEls.length) % tabEls.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = tabEls.length - 1;
    if (n != null) { e.preventDefault(); tabEls[n].focus(); select(options[n], false); }
  });

  function select(cat, initial) {
    ctx.setWorkCategory(cat);
    tabEls.forEach((t, i) => {
      const on = options[i] === cat;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on) panel.setAttribute('aria-labelledby', t.id);
    });
    const items = filterVoices(data.voiceSample.items, { workCategory: cat });
    const counts = tagCounts(items, config.tagOrder);
    const copy = c.categories[cat] ?? { heading: cat, value: '' };

    clear(panel).append(
      h('div', { class: 'work-intro' },
        h('div', null,
          h('h2', { class: 'work-intro__title' }, copy.heading),
          copy.value && h('p', { class: 'work-intro__value' }, copy.value)),
        h('dl', { class: 'work-intro__stat' },
          h('dt', null, '届いた声'),
          h('dd', null, h('strong', null, String(items.length)), '件'))),
      h('div', { class: 'work-grid' },
        h('section', { class: 'work-points', 'aria-label': 'お客様が評価してくださった点' },
          h('h3', { class: 'block-title' }, 'お客様が評価してくださった点'),
          tagBars(counts, {
            onSelect: (tag) => { ctx.setVoiceFilters({ workCategory: cat, tag }); ctx.navigate('voice'); },
          }),
          h('p', { class: 'caption' }, '届いた声に付いた評価ポイントの件数です。1件に複数付くことがあります。項目を押すと、その声だけを読めます。')),
        h('section', { class: 'work-voices', 'aria-label': '届いた声' },
          h('h3', { class: 'block-title' }, '届いた声'),
          items.length
            ? h('div', { class: 'voice-grid voice-grid--2' }, items.map((v) => voiceCard(v, { latestMonth: data.latestMonth, headingLevel: 'h4' })))
            : emptyState('この仕事に届いた声はまだありません。'))),
    );
    if (!initial) panel.focus({ preventScroll: true });
  }

  const upcoming = h('section', { class: 'band band--tight', 'aria-labelledby': 'work-next' },
    h('h2', { class: 'section-title', id: 'work-next' }, 'これから増えるコンテンツ'),
    h('ul', { class: 'upcoming' }, c.upcoming.map((u) => h('li', { class: 'upcoming__card' },
      h('span', { class: 'chip chip--soon' }, '準備中'),
      h('h3', null, u.title),
      h('p', null, u.text)))));

  select(options.includes(state.workCategory) ? state.workCategory : '', true);

  return {
    title: 'MY WORK｜仕事の価値',
    node: h('div', { class: 'view' },
      pageHead({ tone: 'wood', title: c.title, lead: c.lead, art: './assets/img/mywork-tools.svg', artAlt: '工具箱、メジャー、図面が並んだイラスト' }),
      h('section', { class: 'band band--tight', 'aria-label': '仕事を選ぶ' }, tabs, panel),
      upcoming),
  };
}

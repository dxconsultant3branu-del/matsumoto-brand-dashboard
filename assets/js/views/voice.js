/** ③ CUSTOMER VOICE｜お客様の声（承認済み・匿名化済みの掲載例のみ） */
import { h, clear, icon } from '../ui/dom.js';
import { COPY } from '../content.js';
import { filterVoices, uniqueValues } from '../data/metrics.js';
import { pageHead, voiceCard, emptyState, nextId } from '../ui/components.js';
import { num } from '../ui/format.js';

export function renderVoice(ctx) {
  const { data, state, config } = ctx;
  const all = data.voiceSample.items;
  const f = { workCategory: '', workType: '', tag: '', sourceType: '', ...state.voiceFilters };

  const usedTags = new Set(all.flatMap((i) => i.tags));
  const tagOptions = [
    ...config.tagOrder.filter((t) => usedTags.has(t)),
    ...[...usedTags].filter((t) => !config.tagOrder.includes(t)).sort((a, b) => a.localeCompare(b, 'ja')),
  ];

  function select(label, key, values) {
    const id = nextId(key);
    const sel = h('select', { id, class: 'field__control', 'data-filter': key },
      h('option', { value: '' }, 'すべて'),
      values.map((v) => h('option', { value: v }, v)));
    sel.value = f[key];
    sel.addEventListener('change', () => { f[key] = sel.value; update(); });
    return h('div', { class: 'field' }, h('label', { for: id, class: 'field__label' }, label), sel);
  }

  function chips(label, key, values) {
    const group = h('fieldset', { class: 'chip-group' }, h('legend', { class: 'field__label' }, label));
    const name = nextId(key);
    for (const v of ['', ...values]) {
      const id = nextId(key);
      const input = h('input', { type: 'radio', name, id, value: v, class: 'sr-only', 'data-filter': key });
      input.checked = f[key] === v;
      input.addEventListener('change', () => { if (input.checked) { f[key] = v; update(); } });
      group.append(h('label', { for: id, class: 'chip-toggle' }, input, h('span', null, v || 'すべて')));
    }
    return group;
  }

  const controls = h('div', { class: 'filters__grid' });
  function drawControls() {
    clear(controls).append(
      chips('評価ポイント', 'tag', tagOptions),
      chips('工事の種類', 'workType', uniqueValues(all, 'workType')),
      h('div', { class: 'filters__selects' },
        select('仕事のカテゴリ', 'workCategory', config.workCategories.filter((cat) => all.some((i) => i.workCategory === cat))),
        select('届いた方法', 'sourceType', config.sourceTypes.filter((st) => all.some((i) => i.sourceType === st)))),
    );
  }

  const clearBtn = h('button', { type: 'button', class: 'btn btn--ghost btn--small', onclick: () => {
    Object.keys(f).forEach((k) => { f[k] = ''; });
    drawControls(); update();
    controls.querySelector('input')?.focus();
  } }, icon('close'), '条件をクリア');

  const count = h('p', { class: 'result-count', role: 'status', 'aria-live': 'polite' });
  const list = h('div', { class: 'voice-grid' });

  function update() {
    ctx.setVoiceFilters({ ...f });
    const items = filterVoices(all, f);
    const active = Object.values(f).some(Boolean);
    clearBtn.disabled = !active;
    count.textContent = `届いた声 ${num(all.length)}件中 ${num(items.length)}件を表示（新しい順）`;
    clear(list);
    if (!items.length) {
      list.append(emptyState('該当する掲載例はありません。条件を変えるか、クリアしてください。'));
      return;
    }
    list.append(...items.map((v) => voiceCard(v, {
      latestMonth: data.latestMonth,
      onTag: (tag) => { f.tag = tag; drawControls(); update(); count.scrollIntoView({ block: 'nearest' }); },
    })));
  }

  const total = data.reviewSnapshot.totalCount;
  drawControls();
  update();

  return {
    title: 'CUSTOMER VOICE｜お客様の声',
    node: h('div', { class: 'view' },
      pageHead({ tone: 'leaf', title: COPY.voice.title, lead: COPY.voice.lead, art: './assets/img/voice-letters.svg', artAlt: '感謝の手紙とはがき、吹き出しが重なったイラスト' }),
      h('section', { class: 'band band--tight', 'aria-label': 'お客様の声の絞り込みと一覧' },
        h('div', { class: 'filters' },
          h('div', { class: 'filters__head' },
            h('h2', { class: 'block-title' }, '声を絞り込む'),
            clearBtn),
          controls),
        h('div', { class: 'result-bar' },
          count,
          h('p', { class: 'caption' },
            data.voiceSample.isCompletePopulation
              ? '社内で共有している声の一覧です。'
              : `社内で共有するために選んだ声です。Googleの口コミ総数（${total == null ? '不明' : `${num(total)}件`}）とは別の数字です。`)),
        list)),
  };
}

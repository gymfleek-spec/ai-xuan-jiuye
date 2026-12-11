import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { RPG_DIALOGUE, getRpgTopic, getRpgSituation, getRpgFollowUp } from './rpg-dialogue.mjs';
import { attachZiwei } from '../ziwei.js';

const loaded = { self: {} };
runInNewContext(readFileSync(new URL('../vendor/iztro-v2.6.5.min.js', import.meta.url), 'utf8'), loaded);

function rpgFixture() {
  const prior = { document: globalThis.document, iztro: globalThis.iztro, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, matchMedia: globalThis.matchMedia };
  const nodes = {}, handlers = {};
  class Node {
    constructor(tag = '') { this.tagName = tag; this.attrs = {}; this.children = []; this.style = {}; this.value = ''; this.parentElement = { addEventListener() {} }; }
    append(...kids) { this.children.push(...kids); }
    replaceChildren(...kids) { this.children = kids; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    removeAttribute(k) { delete this.attrs[k]; }
    focus() {}
    get textContent() { return this.text || this.children.map(n => n.textContent).join(''); }
    set textContent(v) { this.text = v; }
  }
  globalThis.document = {
    createElement: tag => new Node(tag),
    createElementNS: (_ns, tag) => new Node(tag),
    getElementById: id => nodes[id] ||= new Node()
  };
  globalThis.iztro = loaded.self.iztro;
  globalThis.matchMedia = () => ({ matches: false });
  const dialog = { open: true, addEventListener: (name, fn) => { handlers[name] = fn; } };
  const content = { querySelectorAll: () => [], addEventListener: (name, fn) => { handlers[name] = fn; } };
  let html = '', phase = '';
  const open = attachZiwei(dialog, content, (copy, stage) => {
    html = copy;
    phase = stage;
    for (const id of Object.keys(nodes)) delete nodes[id];
  });
  const click = (name, extra = {}) => handlers.click({ target: { closest: () => ({ dataset: { ziwei: name, ...extra } }) } });
  return {
    open, click,
    get html() { return html; },
    get phase() { return phase; },
    restore() { Object.assign(globalThis, prior); }
  };
}

test('RPG_DIALOGUE matches the canonical v0.24.0 comic RPG spec (5 topics x 3 situations x 3 followUps)', () => {
  const spec = JSON.parse(readFileSync('/Users/simsonpersonal/OpenBot/Shared/AI玄學/v024-comic-rpg/comic-rpg-dialogue-spec.json', 'utf8'));
  assert.equal(RPG_DIALOGUE.version, spec.version);
  assert.deepEqual(RPG_DIALOGUE.intro, spec.intro);
  assert.equal(RPG_DIALOGUE.topics.length, 5);
  assert.deepEqual(RPG_DIALOGUE.topics.map(t => [t.id, t.label, t.focusPalace]), [
    ['career', '事業', '官祿'],
    ['family', '家庭', '田宅'],
    ['love', '愛情', '夫妻'],
    ['wealth', '財運', '財帛'],
    ['life', '人生', '命宮']
  ]);
  for (const specTopic of spec.topics) {
    const t = getRpgTopic(specTopic.focusPalace);
    assert.ok(t, specTopic.id);
    assert.equal(t.situations.length, 3);
    assert.equal(t.followUps.length, 3);
    assert.equal(t.followUpPrompt, specTopic.followUpPrompt);
    assert.deepEqual(t.bridge, specTopic.bridge);
    assert.ok(t.bridge.xuanBubble.length <= 22, `${t.id} xuanBubble length`);
    assert.ok(t.bridge.jiuyeBubble.length <= 14, `${t.id} jiuyeBubble length`);
    for (const s of specTopic.situations) {
      const actual = getRpgSituation(t, s.id);
      assert.deepEqual(actual, s);
      assert.ok(actual.label.length <= 14, `${s.id} label length`);
      assert.ok(actual.empathyReply.length <= 22, `${s.id} empathyReply length`);
    }
    for (const f of specTopic.followUps) {
      const actual = getRpgFollowUp(t, f.id);
      assert.deepEqual(actual, f);
      assert.ok(actual.label.length <= 14, `${f.id} label length`);
      assert.ok(actual.reply.length <= 22, `${f.id} reply length`);
    }
  }
});

test('all 45 comic RPG branches render speech bubbles cleanly without rpg-card and hand off to showAlias', () => {
  const f = rpgFixture();
  try {
    let branchCount = 0;
    for (const topic of RPG_DIALOGUE.topics) {
      for (const situation of topic.situations) {
        for (const followUp of topic.followUps) {
          f.open(false);
          assert.equal(f.phase, 'rpg-topic');
          assert.ok(f.html.includes('class="comic-stream"'));
          assert.ok(f.html.includes('comic-bubble--xuan'));
          assert.ok(f.html.includes('comic-bubble--jiuye'));
          assert.ok(f.html.includes('comic-bubble--1'));
          assert.ok(f.html.includes('comic-bubble--2'));
          assert.ok(f.html.includes('comic-bubble--3'));
          assert.doesNotMatch(f.html, /rpg-card|rpg-fox-line|茶室開場 1 \/ 3/);
          assert.ok(f.html.includes(RPG_DIALOGUE.intro.bubbles[0].text));
          assert.ok(f.html.includes(RPG_DIALOGUE.intro.bubbles[1].text));
          assert.ok(f.html.includes(RPG_DIALOGUE.intro.jiuye.text));

          f.click('rpg-topic', { palace: topic.focusPalace, topicId: topic.id });
          assert.equal(f.phase, 'rpg-situation');
          assert.ok(f.html.includes('comic-bubble--xuan'));
          assert.doesNotMatch(f.html, /rpg-card/);
          assert.ok(f.html.includes(situation.label));

          f.click('rpg-situation', { situation: situation.id });
          assert.equal(f.phase, 'rpg-followup');
          assert.ok(f.html.includes(situation.empathyReply));
          assert.ok(f.html.includes(topic.followUpPrompt));
          assert.ok(f.html.includes(followUp.label));
          assert.doesNotMatch(f.html, /rpg-card/);

          f.click('rpg-followup', { followup: followUp.id });
          assert.equal(f.phase, 'rpg-bridge');
          assert.ok(f.html.includes(followUp.reply));
          assert.ok(f.html.includes(topic.bridge.xuanBubble));
          assert.ok(f.html.includes(topic.bridge.jiuyeBubble));
          assert.ok(f.html.includes(topic.bridge.ctaLabel));
          assert.ok(f.html.includes('comic-bubble--jiuye'));
          assert.doesNotMatch(f.html, /rpg-card|rpg-fox-line/);

          f.click('rpg-start-cast');
          assert.equal(f.phase, 'career-setup');
          assert.match(f.html, /點稱呼你好？/);
          assert.match(f.html, /id="career-alias-form"/);
          branchCount++;
        }
      }
    }
    assert.equal(branchCount, 45);
  } finally {
    f.restore();
  }
});

test('RPG back navigation unwinds every layer cleanly and choose-focus from showAlias returns to rpg-topic', () => {
  const f = rpgFixture();
  try {
    const career = getRpgTopic('官祿');
    f.open(false);
    assert.equal(f.phase, 'rpg-topic');

    f.click('rpg-topic', { palace: career.focusPalace, topicId: career.id });
    assert.equal(f.phase, 'rpg-situation');

    f.click('rpg-situation', { situation: career.situations[0].id });
    assert.equal(f.phase, 'rpg-followup');

    f.click('rpg-followup', { followup: career.followUps[1].id });
    assert.equal(f.phase, 'rpg-bridge');

    f.click('rpg-back');
    assert.equal(f.phase, 'rpg-followup');
    f.click('rpg-back');
    assert.equal(f.phase, 'rpg-situation');
    f.click('rpg-back');
    assert.equal(f.phase, 'rpg-topic');

    f.click('rpg-topic', { palace: career.focusPalace, topicId: career.id });
    f.click('rpg-situation', { situation: career.situations[2].id });
    f.click('rpg-followup', { followup: career.followUps[0].id });
    f.click('rpg-start-cast');
    assert.equal(f.phase, 'career-setup');
    f.click('choose-focus');
    assert.equal(f.phase, 'rpg-topic');
  } finally {
    f.restore();
  }
});

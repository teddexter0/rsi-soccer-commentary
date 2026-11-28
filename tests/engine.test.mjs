import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, analyzeReference, applyFeedback, createMatch, scenarios, styles } from '../dist/engine.mjs';

function play(scenario, options) {
  const match = createMatch();
  for (const event of scenarios[scenario].events) advance(match, event, options);
  return match;
}

test('all scenarios resolve to the advertised result with complete calls', () => {
  const scores = { comeback:{H:3,A:2}, stalemate:{H:0,A:0}, chaos:{H:3,A:3} };
  for (const [scenario, score] of Object.entries(scores)) {
    for (const style of Object.keys(styles)) {
      const match = play(scenario, { style, seed:12 });
      assert.deepEqual(match.score,score);
      assert.equal(match.lines.length,scenarios[scenario].events.length);
      assert.ok(match.lines.every(line => line.text && !/{|undefined/.test(line.text)));
    }
  }
});

test('comeback commentary refers to earlier deficits and late lead', () => {
  const match = play('comeback');
  assert.equal(match.lines.find(line => line.event.minute === 75).pattern,'Two-goal comeback');
  assert.match(match.lines.find(line => line.event.minute === 92).text,/two down to in front/);
  assert.match(match.lines.at(-1).text,/came back from two down/);
});

test('event chains shape commentary and pace changes with urgency', () => {
  const match = play('comeback');
  assert.equal(match.lines.find(line => line.event.minute === 53).pattern,'Build-up → wide entry');
  assert.equal(match.lines.find(line => line.event.minute === 54).pattern,'Wide entry → shot');
  assert.ok(match.lines.find(line => line.event.minute === 92).rate > match.lines.find(line => line.event.minute === 52).rate);
  assert.ok(play('comeback',{style:'hype'}).lines[0].rate > play('comeback',{style:'tactical'}).lines[0].rate);
});

test('feedback changes ranking and a vote can be reversed', () => {
  const event = scenarios.comeback.events[0];
  const options = { seed:19 };
  const baseline = advance(createMatch(),event,options);
  let ratings = {};
  for (let i = 0; i < 4; i++) ratings = applyFeedback(ratings,baseline,-1);
  assert.notEqual(advance(createMatch(),event,{...options,ratings}).id,baseline.id);
  for (let i = 0; i < 4; i++) ratings = applyFeedback(ratings,baseline,0,-1);
  assert.equal(advance(createMatch(),event,{...options,ratings}).id,baseline.id);
});

test('reference yields cadence and vocabulary features and rejects undersized samples', () => {
  const reference = analyzeReference('That was a save! They press, then pass it wide. Midfield has plenty of space to set the tempo.');
  assert.deepEqual(reference,{ median:6, shortShare:2/3, keywords:['press','space','tempo','wide','save','midfield','pass'] });
  assert.throws(() => analyzeReference('Short line.'),/15 words/);
  assert.ok(play('chaos',{reference}).lines.every(line => Number.isFinite(line.weight)));
});

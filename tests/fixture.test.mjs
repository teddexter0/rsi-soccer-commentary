import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, createMatch, scenarios, styles } from '../dist/engine.mjs';
import { boothCall, partners } from '../dist/booth.mjs';
import { historicalStats, matchSchedule, standings } from '../dist/fixture.mjs';

function replay(scenario, style='broadcast', partner='man') {
  const match = createMatch();
  let table = standings(scenario,0,match.score);
  return matchSchedule(scenario,scenarios[scenario].events).map(event => {
    const before = table;
    const line = advance(match,event,{ style, seed:42 });
    table = standings(scenario,event.minute,match.score);
    return { event, table, call:boothCall(line,match,{partner,before,table}) };
  });
}

test('the last five meetings produce the advertised records', () => {
  const history = historicalStats();
  assert.deepEqual(history.wins,{H:2,A:2});
  assert.equal(history.draws,1);
  assert.equal(history.scorers.Bennett,4);
  assert.equal(history.scorers.Mwangi,3);
});

test('standings update at the minute each rival goal is scored', () => {
  const match = replay('comeback');
  const [first,second] = match.filter(({event}) => event.type === 'rival');
  assert.equal(first.event.minute,22);
  assert.deepEqual(first.table.rival,{E:0,S:1});
  assert.equal(first.table.leader,'A');
  assert.equal(second.event.minute,68);
  assert.deepEqual(second.table.rival,{E:1,S:1});
  assert.equal(second.table.leader,'E');
  assert.match(second.call.turns[1].text,/Eastport City lead the league/);
});

test('each booth style works with both analysts and preserves the title-shifting cue', () => {
  for (const style of Object.keys(styles)) {
    for (const [partner, profile] of Object.entries(partners)) {
      const match = replay('comeback',style,partner);
      assert.deepEqual(match[0].call.turns.map(turn => turn.speaker.name),['Alex Mercer',profile.name]);
      const goal = match.find(({event}) => event.minute === 92);
      assert.ok(goal.call.famousCall);
      assert.match(goal.call.turns[0].text,/Mwangi! Right at the death!/);
      assert.match(goal.call.turns[1].text,/Harbour Athletic lead the league/);
      assert.deepEqual(goal.table.qualifiers,['H','E']);
    }
  }
});

test('points and goal difference resolve the final outcomes', () => {
  const finish = Object.fromEntries(Object.keys(scenarios).map(name => [name,replay(name).at(-1).table]));
  assert.deepEqual(finish.comeback.qualifiers,['H','E']);
  assert.deepEqual(finish.stalemate.qualifiers,['E','H']);
  assert.deepEqual(finish.chaos.qualifiers,['H','E']);
  assert.equal(finish.chaos.rows[0].points,finish.chaos.rows[1].points);
  assert.ok(finish.chaos.rows[0].gd > finish.chaos.rows[1].gd);
  assert.ok(Object.values(finish).every(table => table.rows.every(club => club.played === 38)));
});

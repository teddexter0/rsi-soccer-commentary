export const teams = {
  H: { name: 'Harbour Athletic', short: 'HBR', players: { back: 'Otieno', mid: 'Vale', wing: 'Silva', tip: 'Mwangi' }, keeper: 'Costa' },
  A: { name: 'Northbridge FC', short: 'NBR', players: { back: 'Okafor', mid: 'El Arbi', wing: 'Santos', tip: 'Bennett' }, keeper: 'Mensah' },
};

const e = (minute, type, side, role = 'mid', lane = 'centre') => ({ minute, type, side, role, lane });
export const scenarios = {
  comeback: { name: 'The Comeback', description: 'Two down. One half to turn it around.', events: [e(1,'kickoff','H'),e(8,'build','H','back'),e(15,'turnover','A'),e(16,'goal','A','tip'),e(28,'wide','H','wing','right'),e(35,'goal','A','wing'),e(45,'half','H'),e(52,'build','H'),e(53,'wide','H','wing','left'),e(54,'save','H','tip'),e(61,'goal','H','tip'),e(73,'turnover','H'),e(74,'wide','H','wing','right'),e(75,'goal','H','wing'),e(88,'save','A','tip'),e(90,'wide','H','wing','left'),e(92,'goal','H','tip'),e(94,'full','H')] },
  stalemate: { name: 'Tactical Stalemate', description: 'Two tight blocks and a keeper who won’t budge.', events: [e(1,'kickoff','H'),e(11,'build','A','back'),e(19,'wide','A','wing','right'),e(20,'save','A','tip'),e(31,'build','H'),e(45,'half','H'),e(58,'turnover','A'),e(59,'miss','A','wing'),e(66,'build','H'),e(77,'save','H','tip'),e(89,'wide','A','wing','left'),e(90,'save','A','tip'),e(93,'full','H')] },
  chaos: { name: 'End-to-End', description: 'Six goals and a finish that could go either way.', events: [e(1,'kickoff','A'),e(5,'wide','A','wing','right'),e(6,'goal','A','tip'),e(12,'turnover','H'),e(13,'goal','H','tip'),e(22,'goal','H','wing'),e(38,'goal','A','tip'),e(45,'half','H'),e(52,'save','H','tip'),e(62,'wide','A','wing','left'),e(63,'goal','A','wing'),e(72,'goal','H','wing'),e(82,'miss','A','tip'),e(91,'save','H','tip'),e(94,'full','H')] },
};

export const styles = {
  broadcast: { label:'Broadcast', rate:1, pitch:1, families:{ direct:3, reaction:2, analysis:1 } },
  tactical: { label:'Tactical', rate:.91, pitch:.93, families:{ direct:1, reaction:-2, analysis:5 } },
  hype: { label:'High energy', rate:1.1, pitch:1.07, families:{ direct:1, reaction:5, analysis:-2 } },
};

// Each line has a stable ID so that feedback survives rewording and reloads.
const calls = {
  kickoff: [['direct','We are underway.'],['reaction','Here we go. The first whistle!'],['analysis','Both sides have space to show how they want to build.']],
  build: [['direct','{player} takes a touch and carries it forward.'],['analysis','{team} are building {buildRole}. {player} sets the tempo.'],['reaction','{player} has room now. Where’s the next pass?']],
  wide: [['direct','{player} has it down the {lane}.'],['reaction','Space on the {lane}! {player} can go.'],['analysis','{player} stays wide on the {lane} and makes the back line stretch.']],
  turnover: [['direct','{player} wins it back for {team}.'],['reaction','Loose ball! {player} gets there first.'],['analysis','{player} takes possession before the other side can reset.']],
  save: [['direct','{player} hits it. {keeper} saves!'],['reaction','What a stop from {keeper}! {player} thought that was in.'],['analysis','{keeper} gets in the way of {player}’s effort. {team} are still looking for a way through.']],
  miss: [['direct','{player} shoots wide.'],['reaction','Oh, it’s wide! A chance goes begging for {player}.'],['analysis','{player} finds the shot, but misses the target.']],
  goal: [['direct','{player} scores for {team}!'],['reaction','{player}! It’s in!'],['analysis','{player} converts. That’s a finish for {team}.'],['reaction','And there it is! {player} finds the net!'],['direct','In it goes. {player} with the finish.']],
  half: [['direct','That’s half-time. It’s {score}.'],['reaction','There’s the whistle. Time to catch a breath. {score} at the break.'],['analysis','Half-time at {score}. Both sides have a chance to adjust.']],
  full: [['direct','The final whistle. It ends {score}.'],['reaction','And that’s it! The final score is {score}.'],['analysis','Full-time. {outcome}']],
  rival: [['direct','There’s been a goal in the other game.'],['reaction','News coming in from the other ground!'],['analysis','Let’s check what’s happening in the other fixture.']],
};

const buildRoles = { back:'from the back', mid:'through midfield', wing:'out wide', tip:'through the front line' };
const vocabulary = ['press','space','tempo','wide','save','finish','chance','touch','midfield','back line','net','pass','whistle','lead','level'];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const opposite = side => side === 'H' ? 'A' : 'H';
const words = text => text.trim().split(/\s+/).filter(Boolean).length;
const formatted = score => `${score.H}–${score.A}`;
const spokenScore = score => `${score.H} to ${score.A}`;
const random = (seed, index, salt) => {
  let value = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca77)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
};

export function analyzeReference(text) {
  const sentences = text.split(/[.!?\n]+/).map(line => line.trim()).filter(Boolean);
  if (sentences.length < 3 || words(text) < 15) throw new Error('Paste at least 15 words across three sentences or lines.');
  const lengths = sentences.map(words).sort((a,b) => a-b);
  const lower = text.toLowerCase();
  const keywords = vocabulary.filter(word => new RegExp(`\\b${word}\\b`, 'i').test(lower));
  return { median: lengths[Math.floor(lengths.length / 2)], shortShare: lengths.filter(length => length <= 6).length / lengths.length, keywords };
}

export const createMatch = () => ({ score:{H:0,A:0}, peakDeficit:{H:0,A:0}, events:[], lines:[], goals:[], saves:{H:0,A:0}, shots:{H:0,A:0} });

function context(event, match, before, teamNames) {
  const { side, type, minute } = event;
  const other = opposite(side);
  const recent = match.events.filter(previous => previous.type !== 'rival').slice(-3).filter(previous => minute - previous.minute <= 3);
  const last = recent.at(-1);
  const related = recent.filter(previous => previous.side === side);
  if (type === 'goal') {
    const level = match.score[side] === match.score[other];
    const takesLead = before[side] === before[other];
    const cameBack = match.peakDeficit[side] >= 2;
    if (minute >= 85 && takesLead && cameBack) return ['Late comeback lead', `From two down to in front in the closing minutes!`];
    if (minute >= 85 && takesLead) return ['Late go-ahead goal', 'They’ve taken the lead late on!'];
    if (level && cameBack) return ['Two-goal comeback', 'Two down earlier. They’re level now!'];
    if (level) return ['Equaliser', 'That brings them level.'];
    if (related.some(previous => previous.type === 'wide')) return ['Wide entry → goal', 'The move opened up out wide.'];
    if (related.some(previous => previous.type === 'turnover')) return ['Turnover → goal', 'They turned that regained ball into a goal.'];
    if (before[side] + before[other] === 0) return ['Opening goal', 'That’s the opener.'];
  }
  if (type === 'save') {
    if (minute >= 85 && Math.abs(before.H - before.A) <= 1) return ['Late save in a tight match', 'A big save this late.'];
    if (last?.side === side && last.type === 'wide') return ['Wide entry → shot', 'That chance started out wide.'];
    if (match.saves[other] >= 2) return ['Repeat save', 'That keeper has already been busy today.'];
  }
  if (type === 'wide' && last?.side === side && last.type === 'turnover') return ['Regain → wide transition', 'They move it wide as soon as they win it back.'];
  if (type === 'wide' && last?.side === side && last.type === 'build') return ['Build-up → wide entry', 'The build-up moves out to the flank.'];
  if (type === 'full') {
    const winner = before.H > before.A ? 'H' : 'A';
    if (before.H !== before.A && match.peakDeficit[winner] >= 2) return ['Comeback at full-time', `${teamNames[winner]} came back from two down to win it.`];
    if (before.H === 0 && before.A === 0) return ['Goalless draw', 'It finishes goalless.'];
  }
  return ['', ''];
}

export function advance(match, event, { style='broadcast', seed=1, ratings={}, reference=null, teamNames={H:teams.H.name,A:teams.A.name} }={}) {
  const before = {...match.score};
  const { side, type, minute } = event;
  const other = opposite(side);
  if (type === 'goal') {
    match.score[side]++;
    match.goals.push(event);
  }
  if (['goal','miss','save'].includes(type)) match.shots[side]++;
  if (type === 'save') match.saves[other]++;
  match.peakDeficit[side] = Math.max(match.peakDeficit[side], match.score[other] - match.score[side]);
  match.peakDeficit[other] = Math.max(match.peakDeficit[other], match.score[side] - match.score[other]);
  const [pattern, followup] = context(event, match, before, teamNames);
  const preset = styles[style];
  const intensity = clamp(({goal:.82,save:.61,miss:.48,wide:.41,turnover:.38,build:.17,kickoff:.36,half:.18,full:.35,rival:.45})[type] + (minute >= 85 && Math.abs(before.H - before.A) <= 1 ? .15 : 0),0,1);
  const fields = { player:event.player || teams[side].players[event.role], keeper:event.keeper || teams[other].keeper, team:teamNames[side], buildRole:buildRoles[event.role], lane:event.lane === 'centre' ? 'middle' : event.lane, score:spokenScore(match.score), outcome:match.score.H === match.score.A ? 'The sides finish level.' : `${teamNames[match.score.H > match.score.A ? 'H' : 'A']} win, ${Math.max(match.score.H,match.score.A)} to ${Math.min(match.score.H,match.score.A)}.` };
  const history = match.lines.slice(-6);
  const candidates = calls[type].map(([family, template], index) => {
    const id = `${type}-${index}`;
    const phrase = template.replace(/\{(\w+)\}/g, (_, key) => fields[key]);
    const personal = clamp(Number(ratings[id]) || 0, -4, 4) * 1.7 + clamp(Number(ratings[`family-${family}`]) || 0,-5,5) * .55;
    const recent = history.some(line => line.id === id) ? -14 : 0;
    const cadence = reference ? Math.max(-2, 2 - Math.abs(words(phrase) - reference.median) * .3) + (words(phrase) <= 6 ? reference.shortShare : 0) + reference.keywords.filter(keyword => phrase.toLowerCase().includes(keyword)).length * .8 : 0;
    const delivery = family === 'reaction' ? (intensity - .45) * 2 : 0;
    const weight = preset.families[family] + recent + personal + cadence + delivery + random(seed, match.events.length, index) * 4;
    return { id, family, phrase, weight };
  }).sort((a,b) => b.weight - a.weight);
  const choice = candidates[0];
  const echo = history.some(line => line.followup === followup);
  const leadWithContext = !echo && followup && style === 'tactical' && !['goal','half','full'].includes(type);
  const spoken = followup && !echo ? (leadWithContext ? `${followup} ${choice.phrase}` : `${choice.phrase} ${followup}`) : choice.phrase;
  const line = { ...choice, text:spoken, followup:echo ? '' : followup, event, player:fields.player, pattern:pattern || ({kickoff:'Kick-off',build:'Build-up',wide:'Wide entry',turnover:'Possession regained',save:'Shot saved',miss:'Shot wide',goal:'Goal',half:'Half-time',full:'Full-time',rival:'Around the grounds'})[type], tone:intensity >= .8 ? 'Excited' : intensity >= .48 ? 'Alert' : 'Measured', rate:clamp(preset.rate + (intensity - .4) * .22,.75,1.32), pitch:clamp(preset.pitch + (intensity - .4) * .3,.75,1.35), score:formatted(match.score) };
  match.events.push(event);
  match.lines.push(line);
  return line;
}

export function applyFeedback(ratings, line, value, previous=0) {
  const family = `family-${line.family}`;
  const delta = value - previous;
  return {...ratings, [line.id]:(Number(ratings[line.id]) || 0) + delta, [family]:(Number(ratings[family]) || 0) + delta};
}

import { scenarios, styles, createMatch, advance, applyFeedback, analyzeReference } from './engine.mjs';
import { drawPitch } from './pitch.mjs';
import { boothCall, lead, partners } from './booth.mjs';
import { clubName, fixtureHistory, historicalStats, matchSchedule, standings } from './fixture.mjs';
import { chooseVoices, speech } from './voices.mjs';

const id = name => document.getElementById(name);
const scenarioInput = id('scenario');
const styleInput = id('style');
const pairInput = id('pair');
const speedInput = id('speed');
const audioButton = id('audio');
const playButton = id('play');
const stepButton = id('step');
const replayButton = id('replay');
const transcript = id('transcript');
const storageKey = 'rsi-listener-feedback-v1';
const initialReferenceStatus = id('reference-status').textContent;
const scenarioSchedules = Object.fromEntries(Object.entries(scenarios).map(([name,scenario]) => [name,matchSchedule(name,scenario.events)]));
let match = createMatch();
let table = standings('comeback',0,match.score);
let seed = Math.floor(Math.random() * 4294967296);
let timer;
let voiceTimer;
let speechSequence = 0;
let activeUtterance;
let playing = false;
let audio = Boolean(speech);
let audioWarning = '';
let reference = null;
let ratings = readRatings();
const votes = new Map();

function readRatings() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function saveRatings() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(ratings));
  } catch {
    // Feedback remains usable in this tab with storage disabled.
  }
}

for (const [key, scenario] of Object.entries(scenarios)) scenarioInput.add(new Option(scenario.name, key));
for (const [key, style] of Object.entries(styles)) styleInput.add(new Option(style.label, key));

const activeScenario = () => scenarios[scenarioInput.value];
const activeSchedule = () => scenarioSchedules[scenarioInput.value];
const latestLine = () => match.lines.at(-1);

function stopSpeech() {
  speechSequence++;
  clearTimeout(voiceTimer);
  speech?.cancel();
  activeUtterance = null;
}

function speak(line, done = () => {}) {
  stopSpeech();
  if (!speech || !line) { done(); return; }
  const sequence = speechSequence;
  const lang = 'en-GB';
  const turns = line.turns;
  const audioSpeed = Number(speedInput.value) > 1 ? 1.38 : Number(speedInput.value) < 1 ? .88 : 1;
  const voices = chooseVoices(line.partner);
  function say(index) {
    if (sequence !== speechSequence) return;
    const turn = turns[index];
    if (!turn) { activeUtterance = null; done(); return; }
    const call = new SpeechSynthesisUtterance(turn.text);
    const voice = index === 0 ? voices.lead : voices.partner;
    if (voice) call.voice = voice;
    call.lang = voice?.lang || lang;
    call.rate = turn.rate * audioSpeed;
    call.pitch = turn.pitch;
    function finish(error) {
      if (sequence !== speechSequence || activeUtterance !== call) return;
      clearTimeout(voiceTimer);
      activeUtterance = null;
      if (error) {
        audio = false;
        audioWarning = 'Speech couldn’t start. Try Audio on or Replay call.';
        renderAudio();
        done();
        return;
      }
      say(index+1);
    }
    call.onend = () => finish(false);
    call.onerror = () => finish(true);
    activeUtterance = call;
    voiceTimer = setTimeout(() => {
      finish(true);
      speech.cancel();
    }, Math.max(9000,turn.text.split(/\s+/).length * 650 / call.rate + 2500));
    speech.speak(call);
  }
  say(0);
}

function renderAudio() {
  audioButton.disabled = !speech;
  audioButton.setAttribute('aria-pressed', String(audio));
  audioButton.lastChild.textContent = speech ? (audio ? ' Audio on' : ' Audio off') : ' Audio unavailable';
  replayButton.disabled = !speech || !latestLine();
  const voices = chooseVoices(pairInput.value);
  let status = '';
  if (audioWarning) status = audioWarning;
  else if (audio && !latestLine()) status = 'Audio is on. Start the match or step to the first play to hear it.';
  else if (audio && !voices.fullPair) status = 'This device may substitute a voice if the selected pair is unavailable.';
  id('audio-status').textContent = status;
}

function renderVotes() {
  const index = match.lines.length - 1;
  const vote = votes.get(index) || 0;
  for (const [name, value] of [['up',1],['down',-1]]) {
    const button = id(name);
    button.disabled = index < 0 || Boolean(latestLine()?.famousCall);
    button.setAttribute('aria-pressed', String(vote === value));
  }
  const hasFeedback = Object.values(ratings).some(Boolean);
  id('vote-help').textContent = latestLine()?.famousCall
    ? 'This call is reserved for the stoppage-time title twist.'
    : 'Changes how often the lead’s phrasing style comes up. Saved in this browser.';
  id('rating').textContent = vote === 1 ? 'More of this phrasing' : vote === -1 ? 'Less of this phrasing' : hasFeedback ? 'Using saved preferences' : 'No ratings yet';
  id('clear-feedback').disabled = !hasFeedback && !votes.size;
}

function render() {
  const line = latestLine();
  const length = activeSchedule().length;
  const finished = match.events.length === length;
  const minute = line ? String(line.event.minute).padStart(2,'0') : '00';
  id('clock').textContent = finished ? 'FT' : line?.event.type === 'half' ? 'HT' : `${minute}′`;
  id('score').firstChild.textContent = `${match.score.H} `;
  id('score').lastChild.textContent = ` ${match.score.A}`;
  id('score').setAttribute('aria-label', `Harbour Athletic ${match.score.H}, Northbridge FC ${match.score.A}`);
  id('playtype').textContent = (line?.pattern || 'Awaiting kick-off').toUpperCase();
  id('event-count').textContent = `${match.events.length} / ${length} plays`;
  id('progress').style.width = `${match.events.length / length * 100}%`;
  playButton.textContent = playing ? 'Ⅱ  Pause' : finished ? '▶  Play again' : line ? '▶  Resume' : '▶  Start match';
  stepButton.disabled = finished;
  const quotation = id('line');
  if (line) quotation.replaceChildren(...line.turns.map(turn => turnElement(turn,'span')));
  else quotation.textContent = 'The booth is ready.';
  id('scenario-detail').textContent = activeScenario().description;
  id('call-reference').hidden = !line?.famousCall;
  id('line-time').textContent = line ? `${minute}′  ·  ${styles[line.style].label.toUpperCase()}` : 'COMMENTARY';
  id('tone').hidden = !line;
  id('tone').textContent = line?.tone || '';
  id('pattern').textContent = line?.pattern || 'Waiting for a play';
  id('delivery').textContent = line ? `${line.family[0].toUpperCase() + line.family.slice(1)} · ${line.rate.toFixed(2)}× speech rate` : '—';
  const lastPitchEvent = match.events.findLast(event => event.type !== 'rival');
  drawPitch(id('pitch'), lastPitchEvent);
  renderPair();
  renderStandings(finished, Boolean(line));
  renderAudio();
  renderVotes();
}

function renderPair() {
  const analyst = partners[pairInput.value];
  id('pairing').textContent = `${lead.name} · Play-by-play   /   ${analyst.name} · Analyst`;
}

function turnElement(turn, tag) {
  const element = document.createElement(tag);
  element.className = 'speaker-turn';
  const name = document.createElement('b');
  name.textContent = turn.speaker.name;
  const spoken = document.createElement('span');
  spoken.textContent = turn.text;
  element.append(name,spoken);
  return element;
}

function renderStandings(finished, started) {
  id('table-heading').textContent = finished ? 'Final standings' : started ? 'As things stand' : 'Before kick-off';
  id('implication').textContent = finished
    ? `${clubName(table.leader)} win the title. ${clubName(table.qualifiers[1])} also qualify.`
    : started ? `${clubName(table.leader)} would win the title. ${clubName(table.qualifiers[1])} would also qualify.`
    : `${clubName(table.leader)} start top. ${clubName(table.qualifiers[1])} are second.`;
  id('rival-score').textContent = `Other fixture · Eastport City ${table.rival.E}–${table.rival.S} Stonebridge United`;
  const rows = table.rows.map(club => {
    const row = document.createElement('tr');
    if (club.id === 'H' || club.id === 'A') row.className = 'featured-club';
    const movement = club.movement ? (club.movement > 0 ? '↑' : '↓') : '';
    for (const [index,value] of [club.position,club.name,club.played,`${club.gd > 0 ? '+' : ''}${club.gd}`,club.points].entries()) {
      const cell = document.createElement(index === 1 ? 'th' : 'td');
      if (index === 1) cell.scope = 'row';
      cell.textContent = value;
      if (index === 0 && movement) {
        const tag = document.createElement('span');
        tag.className = club.movement > 0 ? 'up' : 'down';
        tag.textContent = movement;
        tag.setAttribute('aria-label',`${club.movement > 0 ? 'up' : 'down'} ${Math.abs(club.movement)} places`);
        cell.append(' ',tag);
      }
      row.append(cell);
    }
    return row;
  });
  id('standings').replaceChildren(...rows);
}

function renderHistory() {
  const { wins, draws, count, scorers } = historicalStats();
  id('head-to-head').textContent = `Last ${count} meetings · Harbour won ${wins.H} · Northbridge won ${wins.A} · ${draws} draw`;
  const topScorers = Object.entries(scorers).sort((a,b) => b[1]-a[1]).slice(0,2);
  id('scorer-history').textContent = `Most goals in those meetings · ${topScorers.map(([name,goals]) => `${name} ${goals}`).join(' · ')}`;
  id('meetings').replaceChildren(...fixtureHistory.slice().reverse().map(({label, host, visitor, score}) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    const result = document.createElement('strong');
    name.textContent = label;
    result.textContent = `${host === 'H' ? 'HBR' : 'NBR'} ${score[host]}–${score[visitor]} ${visitor === 'A' ? 'NBR' : 'HBR'}`;
    item.append(name,result);
    return item;
  }));
}

function record(line) {
  if (match.events.length === 1) transcript.replaceChildren();
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = `${line.event.minute}′`;
  const calls = document.createElement('div');
  calls.append(...line.turns.map(turn => turnElement(turn,'span')));
  item.append(time,calls);
  transcript.prepend(item);
  transcript.scrollTop = 0;
}

function pause(stopAudio = true) {
  clearTimeout(timer);
  playing = false;
  if (stopAudio) stopSpeech();
}

function next() {
  const events = activeSchedule();
  const event = events[match.events.length];
  if (!event) return;
  const style = styleInput.value;
  const base = advance(match, event, { style, seed, ratings, reference });
  const before = table;
  table = standings(scenarioInput.value,event.minute,match.score);
  const partner = pairInput.value;
  const line = { ...boothCall(base,match,{ partner,before,table }), style, partner };
  match.lines[match.lines.length-1] = line;
  record(line);
  if (match.events.length === events.length) pause(false);
  render();
  if (audio) speak(line, () => { if (playing) schedule(true); });
  else if (playing) schedule();
}

function schedule(afterSpeech = false) {
  clearTimeout(timer);
  const speed = Number(speedInput.value);
  timer = setTimeout(next, (afterSpeech ? 630 : 2300) / speed);
}

function reset() {
  pause();
  match = createMatch();
  table = standings(scenarioInput.value,0,match.score);
  votes.clear();
  seed = Math.floor(Math.random() * 4294967296);
  const empty = document.createElement('li');
  empty.className = 'empty';
  empty.textContent = 'Calls will appear here as the match unfolds.';
  transcript.replaceChildren(empty);
  render();
}

function vote(value) {
  const index = match.lines.length - 1;
  const line = latestLine();
  if (!line) return;
  const previous = votes.get(index) || 0;
  const current = previous === value ? 0 : value;
  if (current) votes.set(index, current);
  else votes.delete(index);
  ratings = applyFeedback(ratings, line, current, previous);
  saveRatings();
  renderVotes();
}

playButton.addEventListener('click', () => {
  if (playing) {
    pause();
    render();
    return;
  }
  if (match.events.length === activeSchedule().length) reset();
  playing = true;
  next();
});
stepButton.addEventListener('click', () => { pause(); next(); });
id('restart').addEventListener('click', reset);
scenarioInput.addEventListener('change', reset);
pairInput.addEventListener('change', () => { renderPair(); renderAudio(); });
speech?.addEventListener('voiceschanged',renderAudio);
speedInput.addEventListener('change', () => { if (playing && !activeUtterance) schedule(); });
audioButton.addEventListener('click', () => {
  audio = !audio;
  audioWarning = '';
  clearTimeout(timer);
  if (audio) speak(latestLine(), () => { if (playing) schedule(true); });
  else {
    stopSpeech();
    if (playing) schedule();
  }
  renderAudio();
});
replayButton.addEventListener('click', () => {
  pause();
  audioWarning = '';
  render();
  speak(latestLine());
});
id('up').addEventListener('click', () => vote(1));
id('down').addEventListener('click', () => vote(-1));
id('clear-feedback').addEventListener('click', () => { ratings = {}; votes.clear(); saveRatings(); renderVotes(); });
id('apply-reference').addEventListener('click', () => {
  const input = id('reference');
  try {
    reference = analyzeReference(input.value);
    id('reference-status').textContent = `Sample active · ${reference.median} words per typical line · ${reference.keywords.length} football terms.`;
    input.value = '';
    id('clear-reference').disabled = false;
  } catch (error) {
    id('reference-status').textContent = reference ? `${error.message} The previous sample is still active.` : error.message;
  }
});
id('clear-reference').addEventListener('click', () => {
  reference = null;
  id('reference').value = '';
  id('reference-status').textContent = initialReferenceStatus;
  id('clear-reference').disabled = true;
});

renderHistory();
render();

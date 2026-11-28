import { scenarios, styles, createMatch, advance, applyFeedback, analyzeReference } from './engine.mjs';
import { drawPitch } from './pitch.mjs';

const id = name => document.getElementById(name);
const scenarioInput = id('scenario');
const styleInput = id('style');
const speedInput = id('speed');
const audioButton = id('audio');
const playButton = id('play');
const stepButton = id('step');
const replayButton = id('replay');
const transcript = id('transcript');
const storageKey = 'rsi-listener-feedback-v1';
const speech = typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null;
const initialReferenceStatus = id('reference-status').textContent;
let match = createMatch();
let seed = Math.floor(Math.random() * 4294967296);
let timer;
let playing = false;
let audio = false;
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
const latestLine = () => match.lines.at(-1);

function speak(line) {
  if (!speech || !line) return;
  speech.cancel();
  const call = new SpeechSynthesisUtterance(line.text);
  const voices = speech.getVoices();
  const voice = voices.find(item => item.localService && item.lang.replace('_','-').toLowerCase() === 'en-gb')
    || voices.find(item => item.localService && /^en/i.test(item.lang));
  if (voice) call.voice = voice;
  call.lang = voice?.lang || 'en-GB';
  call.rate = line.rate;
  call.pitch = line.pitch;
  call.onerror = error => {
    if (['interrupted','canceled'].includes(error.error)) return;
    audio = false;
    renderAudio();
    id('scenario-detail').textContent = 'Speech is unavailable in this browser session. The transcript is still available.';
  };
  speech.speak(call);
}

function renderAudio() {
  audioButton.disabled = !speech;
  audioButton.setAttribute('aria-pressed', String(audio));
  audioButton.lastChild.textContent = speech ? (audio ? ' Audio on' : ' Audio off') : ' Audio unavailable';
  replayButton.disabled = !speech || !latestLine();
}

function renderVotes() {
  const index = match.lines.length - 1;
  const vote = votes.get(index) || 0;
  for (const [name, value] of [['up',1],['down',-1]]) {
    const button = id(name);
    button.disabled = index < 0;
    button.setAttribute('aria-pressed', String(vote === value));
  }
  const hasFeedback = Object.values(ratings).some(Boolean);
  id('rating').textContent = vote === 1 ? 'Boosted this call style' : vote === -1 ? 'Reduced this call style' : hasFeedback ? 'Using saved preferences' : 'No ratings yet';
  id('clear-feedback').disabled = !hasFeedback && !votes.size;
}

function render() {
  const line = latestLine();
  const length = activeScenario().events.length;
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
  id('line').textContent = line?.text || 'The booth is ready.';
  id('scenario-detail').textContent = activeScenario().description;
  id('line-time').textContent = line ? `${minute}′  ·  ${styles[line.style].label.toUpperCase()}` : 'COMMENTARY';
  id('tone').hidden = !line;
  id('tone').textContent = line?.tone || '';
  id('pattern').textContent = line?.pattern || 'Waiting for a play';
  id('delivery').textContent = line ? `${line.family[0].toUpperCase() + line.family.slice(1)} · ${line.rate.toFixed(2)}× speech rate` : '—';
  drawPitch(id('pitch'), line?.event);
  renderAudio();
  renderVotes();
}

function record(line) {
  if (match.events.length === 1) transcript.replaceChildren();
  const item = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = `${line.event.minute}′`;
  item.append(time, document.createTextNode(line.text));
  transcript.prepend(item);
  transcript.scrollTop = 0;
}

function pause(stopAudio = true) {
  clearTimeout(timer);
  playing = false;
  if (stopAudio) speech?.cancel();
}

function next() {
  const events = activeScenario().events;
  const event = events[match.events.length];
  if (!event) return;
  const style = styleInput.value;
  const line = advance(match, event, { style, seed, ratings, reference });
  line.style = style;
  record(line);
  if (match.events.length === events.length) pause(false);
  render();
  if (audio) speak(line);
  if (playing) schedule(line);
}

function schedule(line) {
  clearTimeout(timer);
  const speed = Number(speedInput.value);
  const baseDelay = 2300 / speed;
  const speechDelay = audio ? 450 + line.text.trim().split(/\s+/).length * 410 / line.rate : 0;
  timer = setTimeout(next, Math.max(baseDelay, speechDelay));
}

function reset() {
  pause();
  match = createMatch();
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
  if (match.events.length === activeScenario().events.length) reset();
  playing = true;
  next();
});
stepButton.addEventListener('click', () => { pause(); next(); });
id('restart').addEventListener('click', reset);
scenarioInput.addEventListener('change', reset);
speedInput.addEventListener('change', () => { if (playing && latestLine()) schedule(latestLine()); });
audioButton.addEventListener('click', () => {
  audio = !audio;
  if (audio) speak(latestLine());
  else speech?.cancel();
  renderAudio();
  if (playing && latestLine()) schedule(latestLine());
});
replayButton.addEventListener('click', () => {
  pause();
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

render();

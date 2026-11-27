const music = document.querySelector('#music');
const start = document.querySelector('#start');
const tap = document.querySelector('#tap');
const phase = document.querySelector('#phase');
const instruction = document.querySelector('#instruction');
const progress = document.querySelector('#progress');
const tram = document.querySelector('.tram');
const lights = [...document.querySelectorAll('.meter i')];
const beat = 60 / 96;
const tolerance = 0.17;
const patterns = [[0, 1], [0, 1, 2], [0, 1.5, 2], [0, 0.5, 2]];
const rounds = patterns.map((pattern, index) => ({
  listen: (8 + index * 8) * beat,
  answer: (12 + index * 8) * beat,
  pattern,
}));
let playing = false;
let frame;
let hitTimes;
let extras;
let feedbackTimer;
let audioContext;

function sound(hit) {
  if (audioContext?.state !== 'running') return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(hit ? 740 : 220, now);
  oscillator.frequency.exponentialRampToValueAtTime(hit ? 470 : 110, now + 0.08);
  envelope.gain.setValueAtTime(0.15, now);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  oscillator.connect(envelope).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.12);
}

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function update() {
  if (!playing) return;
  const time = music.currentTime;
  const beatIndex = Math.floor(time / beat) % 4;
  lights.forEach((light, index) => light.classList.toggle('active', index === beatIndex));
  const index = rounds.findLastIndex(round => time >= round.listen);
  const round = rounds[index];

  if (!round) {
    setText(phase, 'Finn pulsen');
    setText(instruction, 'Følg de jevne slagene. Passasjeren banker snart.');
  } else if (time < round.answer - tolerance) {
    setText(phase, 'Lytt');
    setText(instruction, 'Passasjeren banker.');
  } else if (time < round.answer + 4 * beat - tolerance) {
    setText(phase, 'Din tur!');
    setText(instruction, 'Bank tilbake i samme rytme.');
  } else {
    setText(phase, 'Endestasjon');
    setText(instruction, 'Runden er snart ferdig.');
  }

  setText(progress, index < 0 ? 'Gjør deg klar' : `Mønster ${index + 1} av ${rounds.length}`);
  tram.classList.toggle('open', Boolean(round && hitTimes[index].every(Boolean) &&
    time < round.answer + 4 * beat - tolerance));
  frame = requestAnimationFrame(update);
}

function knock() {
  if (!playing) return;
  const time = music.currentTime;
  const index = rounds.findIndex(round => time >= round.answer - tolerance &&
    time < round.answer + 4 * beat - tolerance);
  if (index < 0) return;

  const round = rounds[index];
  const note = round.pattern.findIndex((offset, noteIndex) => !hitTimes[index][noteIndex] &&
    Math.abs(time - round.answer - offset * beat) <= tolerance);
  const hit = note >= 0;
  if (hit) hitTimes[index][note] = true;
  else extras++;
  sound(hit);
  clearTimeout(feedbackTimer);
  tap.classList.add('pressed');
  feedbackTimer = setTimeout(() => tap.classList.remove('pressed'), 100);
}

function finish() {
  if (!playing) return;
  playing = false;
  cancelAnimationFrame(frame);
  lights.forEach(light => light.classList.remove('active'));
  const hits = hitTimes.flat().filter(Boolean).length;
  const total = patterns.flat().length;
  phase.textContent = hits === total && extras === 0 ? 'På slaget!' : 'Endestasjon';
  instruction.textContent = `${hits} av ${total} bank på slaget.`;
  progress.textContent = extras === 1 ? '1 ekstra bank' : `${extras} ekstra bank`;
  start.textContent = 'Spill igjen';
  start.hidden = false;
  tap.hidden = true;
  start.focus();
}

start.addEventListener('click', async () => {
  start.disabled = true;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      audioContext ||= new AudioContext();
      audioContext.resume().catch(() => {});
    }
    music.currentTime = 0;
    await music.play();
    hitTimes = patterns.map(pattern => pattern.map(() => false));
    extras = 0;
    playing = true;
    start.hidden = true;
    tap.hidden = false;
    tap.focus({ preventScroll: true });
    update();
  } catch {
    instruction.textContent = 'Lyden kunne ikke starte. Prøv igjen.';
  } finally {
    start.disabled = false;
  }
});
music.addEventListener('ended', finish);
tap.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  knock();
});
tap.addEventListener('click', event => {
  if (event.detail === 0) knock();
});
window.addEventListener('keydown', event => {
  if (!playing || event.code !== 'Space') return;
  event.preventDefault();
  if (!event.repeat) knock();
});

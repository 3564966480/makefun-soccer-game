// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time. You are Ash, the Amber Foxes' number 9; the
// other nine players are steered by decideAI.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__soccer exposes the world and
// the screen for play-testing.
import { BEST_KEY, PITCH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_SAVE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const MID_Y = (PITCH.top + PITCH.bottom) / 2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Always exposed, shot mode included, for play-testing and screenshots.
window.__soccer = {
  world,
  get screen() {
    return currentScreen;
  },
};
let currentScreen = SCREEN_TITLE;

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the last result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, '');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function setScreen(next) {
    screen = next;
    currentScreen = next;
  }

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    input.takeShots();
    world.reset();
    accumulator = 0;
    setScreen(SCREEN_PLAY);
    announce('Playing. You are Ash, number 9 for the Amber Foxes.');
  }

  function endGame() {
    setScreen(SCREEN_OVER);
    const state = world.state;
    best = `Last match: Foxes ${state.score.home} — ${state.score.away} Herons`;
    saveBest(best);
    const result = state.score.home > state.score.away
      ? 'Amber Foxes win'
      : state.score.away > state.score.home ? 'Teal Herons win' : 'A draw';
    announce(`Full time. ${result}, ${state.score.home} to ${state.score.away}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      setScreen(SCREEN_PLAY);
      announce('Playing.');
    }
  }

  function humanInput() {
    const move = input.move();
    const shots = input.takeShots();
    let aimX = PITCH.right;
    let aimY = MID_Y + (MID_Y - world.state.human.y) * 0.35;
    if (move.aimSet) {
      const view = renderer.view();
      const ratio = window.devicePixelRatio || 1;
      aimX = (move.aimX * ratio - view.x) / view.scale;
      aimY = (move.aimY * ratio - view.y) / view.scale;
    }
    return { mx: move.mx, my: move.my, sprint: move.sprint, pass: shots.pass, shoot: shots.shoot, aimX, aimY };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      const events = world.step(STEP, world.decideAI(world.state.human));
      if (world.state.phase === 'fulltime') world.reset();
      if (events & EVENT_GOAL) audio.goal();
      return;
    }
    const events = world.step(STEP, humanInput());
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_GOAL) {
      audio.goal();
      const state = world.state;
      announce(`Goal! ${state.goalScorer} for ${state.lastGoal === 'home' ? 'the Amber Foxes' : 'the Teal Herons'}. ${state.score.home} to ${state.score.away}.`);
    }
    if (events & EVENT_WHISTLE && world.state.phase === 'fulltime') audio.whistle(true);
    else if (events & EVENT_WHISTLE) audio.whistle(false);
    if (events & EVENT_FULLTIME) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    }
  });

  announce('Sunset Strikers. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

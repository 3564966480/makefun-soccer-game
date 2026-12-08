// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, steered by the same decideAI that
// steers every AI player (the human striker included), so every frame is what
// a short match really looks like and the same seed always gives the same
// frame. The goal scene plays until a goal really happens; only if none comes
// in two and a half minutes does it roll a fast ball at the top corner and let
// the goal detection fire on its own.

import { GOAL, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MID_Y = (PITCH.top + PITCH.bottom) / 2;
const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 100;
const END_LIMIT_SECONDS = 200;

/** One autopilot step: the human striker steered by the same brain as the rest. */
function autopilotStep(world) {
  return world.step(STEP, world.decideAI(world.state.human));
}

function runFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) autopilotStep(world);
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    runFor(world, 0.5);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    let extra = 0;
    while (world.state.phase !== 'play' && extra < 600) {
      autopilotStep(world);
      extra += 1;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    let events = 0;
    const limit = Math.round(GOAL_LIMIT_SECONDS / STEP);
    for (let index = 0; index < limit; index += 1) {
      events = autopilotStep(world);
      if (events & EVENT_GOAL) break;
    }
    if (!(events & EVENT_GOAL)) {
      // No goal came in the run: start a fresh match and roll a fast ball
      // at a top corner, where the keeper cannot reach it, and let the real
      // goal detection fire. Try both corners before giving up on the banner.
      world.reset();
      runFor(world, 1.5);
      for (let attempt = 0; attempt < 2 && !(events & EVENT_GOAL); attempt += 1) {
        const ball = world.state.ball;
        ball.owner = null;
        ball.x = PITCH.right - 90;
        ball.y = attempt === 0 ? MID_Y - GOAL.halfHeight + 8 : MID_Y + GOAL.halfHeight - 8;
        ball.z = 0;
        ball.vx = 900;
        ball.vy = 0;
        ball.vz = 0;
        for (let index = 0; index < 120; index += 1) {
          events = autopilotStep(world);
          if (events & EVENT_GOAL) break;
        }
      }
    }
    runFor(world, 0.6);
    return { screen: SCREEN_PLAY };
  }
  const limit = Math.round(END_LIMIT_SECONDS / STEP);
  for (let index = 0; index < limit; index += 1) {
    const events = autopilotStep(world);
    if (events & EVENT_FULLTIME) break;
  }
  return { screen: SCREEN_OVER };
}

// Sunset Strikers — the game's rules and state, with no drawing and no
// browser in it: five-a-side teams, ball physics, passing, shooting, tackles,
// goalkeeping, goals, kickoffs and the match clock. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. decideAI() plays any outfield
// player or keeper the same way, so the screenshot scenes can steer the
// human striker too. Nothing here allocates after createWorld returns.

import {
  BALL,
  FORMATION,
  GOAL,
  GOAL_SECONDS,
  KICKOFF_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  SQUADS,
  TEAMS,
  WIN_GOALS,
} from './config.js';

export const EVENT_KICK = 1;
export const EVENT_GOAL = 2;
export const EVENT_SAVE = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_WHISTLE = 16;

const MID_Y = (PITCH.top + PITCH.bottom) / 2;
const PITCH_WIDTH = PITCH.right - PITCH.left;
const PITCH_HEIGHT = PITCH.bottom - PITCH.top;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a squad member stands at kickoff, from their own goal line. */
function formationSpot(team, index) {
  const spot = FORMATION[index];
  const x = team === 'home'
    ? PITCH.left + spot.x * PITCH_WIDTH
    : PITCH.right - spot.x * PITCH_WIDTH;
  return { x, y: PITCH.top + spot.y * PITCH_HEIGHT };
}

/** The goal a team attacks: its x and the mouth's centre y. */
function attackGoal(team) {
  return team === 'home' ? { x: PITCH.right, y: MID_Y } : { x: PITCH.left, y: MID_Y };
}

/** The goal a team defends. */
function ownGoal(team) {
  return team === 'home' ? { x: PITCH.left, y: MID_Y } : { x: PITCH.right, y: MID_Y };
}

export function createWorld(random) {
  const players = [];
  for (const team of ['home', 'away']) {
    const squad = SQUADS[team];
    for (let index = 0; index < squad.length; index += 1) {
      const member = squad[index];
      const spot = formationSpot(team, index);
      players.push({
        team,
        role: member.role,
        number: member.number,
        name: member.name,
        index,
        x: spot.x,
        y: spot.y,
        hx: spot.x,
        hy: spot.y,
        vx: 0,
        vy: 0,
        fx: TEAMS[team].attackX,
        fy: 0,
        stamina: 100,
        tackleTimer: 0,
        stumble: 0,
        deflectCd: 0,
        moving: false,
      });
    }
  }
  const human = players[4];
  const ball = { x: (PITCH.left + PITCH.right) / 2, y: MID_Y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'home', lastTouchPlayer: null };
  const state = {
    players,
    human,
    ball,
    score: { home: 0, away: 0 },
    elapsed: 0,
    phase: 'kickoff',
    phaseTimer: KICKOFF_SECONDS,
    kickoffTeam: 'home',
    lastGoal: null,
    goalScorer: '',
    crowd: 0.3,
  };

  function placeForKickoff(team) {
    for (const player of players) {
      const spot = formationSpot(player.team, player.index);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.fx = TEAMS[player.team].attackX;
      player.fy = 0;
      player.stamina = 100;
      player.tackleTimer = 0;
      player.stumble = 0;
      player.deflectCd = 0;
    }
    const taker = players.find((p) => p.team === team && p.role === 'FW');
    taker.x = (PITCH.left + PITCH.right) / 2;
    taker.y = MID_Y;
    ball.x = taker.x;
    ball.y = taker.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = taker;
    ball.lastTouch = team;
    ball.lastTouchPlayer = taker;
    state.phase = 'kickoff';
    state.phaseTimer = KICKOFF_SECONDS;
    state.kickoffTeam = team;
  }

  function reset() {
    state.score.home = 0;
    state.score.away = 0;
    state.elapsed = 0;
    state.lastGoal = null;
    state.goalScorer = '';
    state.crowd = 0.3;
    placeForKickoff('home');
  }

  /** The most open teammate to pass to: forward first, then clear of opponents. */
  function bestPassTarget(carrier) {
    const goal = attackGoal(carrier.team);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== carrier.team || mate === carrier) continue;
      const forward = (mate.x - carrier.x) * TEAMS[carrier.team].attackX;
      let nearestFoe = Infinity;
      for (const foe of players) {
        if (foe.team === carrier.team) continue;
        nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
      }
      const score = forward * 1.4 + Math.min(nearestFoe, 220) - distance(carrier.x, carrier.y, mate.x, mate.y) * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function nearestFoeTo(player) {
    let nearest = null;
    let nearestDist = Infinity;
    for (const foe of players) {
      if (foe.team === player.team) continue;
      const d = distance(player.x, player.y, foe.x, foe.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = foe;
      }
    }
    return { foe: nearest, dist: nearestDist };
  }

  function passBall(carrier, target) {
    if (target === null) return;
    const dx = target.x + target.vx * 0.25 - ball.x;
    const dy = target.y + target.vy * 0.25 - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * BALL.passSpeed;
    ball.vy = (dy / len) * BALL.passSpeed;
    ball.vz = 0;
    ball.owner = null;
    ball.lastTouch = carrier.team;
    ball.lastTouchPlayer = carrier;
  }

  function shootBall(shooter, aimX, aimY) {
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * BALL.shootSpeed;
    ball.vy = (dy / len) * BALL.shootSpeed;
    ball.vz = BALL.shootLift;
    ball.owner = null;
    ball.lastTouch = shooter.team;
    ball.lastTouchPlayer = shooter;
  }

  /** One player's steering for this step: move, sprint, and one-shot pass/shoot. */
  function decideAI(player) {
    const input = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, aimX: 0, aimY: MID_Y };
    const goal = attackGoal(player.team);
    const own = ownGoal(player.team);
    if (ball.owner === player) {
      const goalDist = distance(player.x, player.y, goal.x, goal.y);
      const press = nearestFoeTo(player);
      input.aimX = goal.x;
      input.aimY = clamp(MID_Y + (MID_Y - player.y) * 0.35, MID_Y - GOAL.halfHeight + 8, MID_Y + GOAL.halfHeight - 8);
      if (goalDist < 320) {
        input.shoot = true;
        return input;
      }
      if (press.dist < 34) {
        input.pass = true;
        return input;
      }
      // Dribble in from a wide angle, not straight down the middle: the
      // keeper shades the centre, so a wide approach opens the far post.
      const approachY = MID_Y + (player.y < MID_Y ? 90 : -90);
      const dx = goal.x - player.x;
      const dy = approachY - player.y;
      const len = Math.hypot(dx, dy) || 1;
      input.mx = dx / len;
      input.my = dy / len;
      input.sprint = press.dist < 90;
      return input;
    }
    if (player.role === 'GK') {
      const ballComing = ball.owner === null && ball.vx * TEAMS[player.team].attackX < -120
        && distance(ball.x, ball.y, own.x, own.y) < 260;
      if (ballComing || (ball.owner === null && distance(ball.x, ball.y, own.x, own.y) < 150 && Math.hypot(ball.vx, ball.vy) < BALL.trapSpeed)) {
        const dx = ball.x - player.x;
        const dy = ball.y - player.y;
        const len = Math.hypot(dx, dy) || 1;
        input.mx = dx / len;
        input.my = dy / len;
        input.sprint = true;
        return input;
      }
      // Shade the centre of the goal rather than tracking the ball's line
      // exactly: a well-placed shot at the far post beats a keeper who has
      // to cover both posts, while a central shot is there to be saved.
      const guardX = own.x + TEAMS[player.team].attackX * 26;
      const guardY = clamp(MID_Y + (ball.y - MID_Y) * 0.55, MID_Y - GOAL.halfHeight - 26, MID_Y + GOAL.halfHeight + 26);
      const dx = guardX - player.x;
      const dy = guardY - player.y;
      const len = Math.hypot(dx, dy);
      if (len > 6) {
        input.mx = dx / len;
        input.my = dy / len;
      }
      return input;
    }
    const ballLoose = ball.owner === null;
    const ownBall = ball.owner !== null && ball.owner.team === player.team;
    let closest = true;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
      if (distance(mate.x, mate.y, ball.x, ball.y) < distance(player.x, player.y, ball.x, ball.y) - 4) closest = false;
    }
    let tx;
    let ty;
    if ((ballLoose || !ownBall) && closest) {
      tx = ball.x;
      ty = ball.y;
      input.sprint = true;
    } else if (ownBall) {
      // Support the carrier from a lane of their own, not from right behind
      // them: each player takes a side, so a shot has somewhere to go.
      tx = player.hx + (ball.x - player.hx) * 0.3 + TEAMS[player.team].attackX * 70;
      ty = player.hy + (ball.y - player.hy) * 0.3 + (player.index % 2 === 0 ? -58 : 58);
    } else {
      const carrier = ball.owner;
      const pressing = carrier !== null && distance(player.x, player.y, carrier.x, carrier.y) < 170;
      if (pressing && player.role !== 'DF') {
        tx = carrier.x;
        ty = carrier.y;
        input.sprint = true;
      } else {
        tx = player.hx + (ball.x - player.hx) * 0.22;
        ty = player.hy + (ball.y - player.hy) * 0.22;
      }
    }
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 8) {
      input.mx = dx / len;
      input.my = dy / len;
    }
    return input;
  }

  function movePlayer(player, input, dt) {
    const roleSpeed = player.role === 'GK' ? PLAYER.keeperSpeed : player.role === 'FW' ? PLAYER.strikerSpeed : PLAYER.baseSpeed;
    const carrying = ball.owner === player;
    let speed = roleSpeed * (carrying ? PLAYER.dribbleFactor : 1);
    if (player.stumble > 0) speed *= 0.45;
    const wantSprint = input.sprint && player.stamina > 4 && (input.mx !== 0 || input.my !== 0);
    if (wantSprint) {
      speed *= PLAYER.sprintFactor;
      player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    } else {
      player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
    }
    const len = Math.hypot(input.mx, input.my);
    player.moving = len > 0.01;
    if (player.moving) {
      const nx = input.mx / (len || 1);
      const ny = input.my / (len || 1);
      player.vx = nx * speed;
      player.vy = ny * speed;
      player.fx = nx;
      player.fy = ny;
    } else {
      player.vx = 0;
      player.vy = 0;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    const inMouth = Math.abs(player.y - MID_Y) < GOAL.halfHeight;
    const minX = inMouth ? PITCH.left - GOAL.depth : PITCH.left;
    const maxX = inMouth ? PITCH.right + GOAL.depth : PITCH.right;
    player.x = clamp(player.x, minX, maxX);
    player.y = clamp(player.y, PITCH.top, PITCH.bottom);
    if (player.stumble > 0) player.stumble -= dt;
    if (player.deflectCd > 0) player.deflectCd -= dt;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastGoal = team;
    state.goalScorer = ball.lastTouchPlayer !== null && ball.lastTouchPlayer.team === team
      ? ball.lastTouchPlayer.name
      : TEAMS[team].name;
    state.crowd = 1;
    state.phase = 'goal';
    state.phaseTimer = GOAL_SECONDS;
  }

  function stepBallFree(dt) {
    let events = 0;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= BALL.gravity * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (ball.y - BALL.radius < PITCH.top) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y + BALL.radius > PITCH.bottom) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    const inMouth = Math.abs(ball.y - MID_Y) < GOAL.halfHeight;
    if (ball.x - BALL.radius < PITCH.left) {
      if (inMouth && ball.z < 70) {
        goalScored('away');
        return EVENT_GOAL;
      }
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.6;
    } else if (ball.x + BALL.radius > PITCH.right) {
      if (inMouth && ball.z < 70) {
        goalScored('home');
        return EVENT_GOAL;
      }
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    if (state.phase !== 'play') return events;
    for (const player of players) {
      const d = distance(player.x, player.y, ball.x, ball.y);
      if (d > PLAYER.trapRadius + 4 || ball.z > 40) continue;
      const keeper = player.role === 'GK';
      const inOwnBox = Math.abs(player.x - ownGoal(player.team).x) < 150 && Math.abs(player.y - MID_Y) < 170;
      // A slow ball is trapped by anyone; a fast one is saved only by a
      // keeper in his box who is right on its line — a dive, not a vacuum.
      // A fast ball is blocked only by an opponent: a teammate lets a shot
      // or a pass fly, so a kick is never killed by a friend standing near.
      const fastSave = keeper && inOwnBox && speed >= BALL.trapSpeed && speed < 950 && d <= 18;
      if ((speed < BALL.trapSpeed && d <= PLAYER.trapRadius) || fastSave) {
        ball.owner = player;
        ball.lastTouch = player.team;
        ball.lastTouchPlayer = player;
        ball.z = 0;
        ball.vz = 0;
        ball.vx = 0;
        ball.vy = 0;
        if (keeper && speed > 420) events |= EVENT_SAVE;
        return events;
      }
      if (speed >= BALL.trapSpeed && player.deflectCd <= 0 && player.team !== ball.lastTouch) {
        const nx = (ball.x - player.x) / (d || 1);
        const ny = (ball.y - player.y) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.55;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.55;
        player.deflectCd = 0.35;
      }
    }
    return events;
  }

  /**
   * One fixed step. `humanInput` steers the home striker; every other player
   * is steered by decideAI. Returns EVENT_* flags for kicks, goals, saves,
   * the full-time whistle and the opening whistle.
   */
  function step(dt, humanInput) {
    let events = 0;
    state.crowd = Math.max(0.3, state.crowd - 0.1 * dt);
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      for (const player of players) movePlayer(player, { mx: 0, my: 0, sprint: false }, dt);
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      for (const player of players) movePlayer(player, { mx: 0, my: 0, sprint: false }, dt);
      if (state.phaseTimer <= 0) placeForKickoff(state.lastGoal === 'home' ? 'away' : 'home');
      return events;
    }
    if (state.phase === 'fulltime') return events;

    state.elapsed += dt;
    const inputs = new Map();
    for (const player of players) {
      inputs.set(player, player === human ? humanInput : decideAI(player));
    }
    for (const player of players) movePlayer(player, inputs.get(player), dt);

    if (ball.owner !== null) {
      const carrier = ball.owner;
      ball.x = carrier.x + carrier.fx * 20;
      ball.y = carrier.y + carrier.fy * 20;
      ball.z = 0;
      const input = inputs.get(carrier);
      if (input.shoot) {
        shootBall(carrier, input.aimX, input.aimY);
        events |= EVENT_KICK;
      } else if (input.pass) {
        passBall(carrier, bestPassTarget(carrier));
        events |= EVENT_KICK;
      } else {
        for (const foe of players) {
          if (foe.team === carrier.team) continue;
          if (distance(foe.x, foe.y, carrier.x, carrier.y) < PLAYER.tackleRadius) {
            foe.tackleTimer += dt;
            if (foe.tackleTimer > PLAYER.tackleSeconds) {
              foe.tackleTimer = 0;
              carrier.stumble = 0.5;
              const angle = Math.atan2(carrier.y - foe.y, carrier.x - foe.x) + (random() - 0.5) * 1.2;
              ball.vx = Math.cos(angle) * 280;
              ball.vy = Math.sin(angle) * 280;
              ball.owner = null;
              ball.lastTouch = foe.team;
              ball.lastTouchPlayer = foe;
              events |= EVENT_KICK;
              break;
            }
          } else {
            foe.tackleTimer = Math.max(0, foe.tackleTimer - dt * 2);
          }
        }
      }
    } else {
      events |= stepBallFree(dt);
    }

    if (state.phase === 'play') {
      const won = state.score.home >= WIN_GOALS || state.score.away >= WIN_GOALS;
      if (state.elapsed >= MATCH_SECONDS || won) {
        state.phase = 'fulltime';
        events |= EVENT_FULLTIME | EVENT_WHISTLE;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, decideAI, placeForKickoff };
}

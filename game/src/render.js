// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 pitch is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat shapes and canvas text: mown stripes, marked
// areas, two goals with nets, a crowd that bounces when it roars, readable
// kits, and the scoreboard and clock up top. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.

import {
  BALL,
  FIELD,
  FONT,
  GOAL,
  MATCH_SECONDS,
  PALETTE,
  PITCH,
  TEAMS,
  WIN_GOALS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MID_X = (PITCH.left + PITCH.right) / 2;
const MID_Y = (PITCH.top + PITCH.bottom) / 2;
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const STRIPES = 12;

/** A fixed crowd: dots in the stands, placed once, bouncing with the roar. */
function makeCrowd() {
  let a = 7;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const colours = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
  const dots = [];
  for (let i = 0; i < 520; i += 1) {
    const side = Math.floor(next() * 4);
    let x;
    let y;
    if (side === 0) {
      x = PITCH.left + next() * (PITCH.right - PITCH.left);
      y = 18 + next() * 58;
    } else if (side === 1) {
      x = PITCH.left + next() * (PITCH.right - PITCH.left);
      y = PITCH.bottom + 14 + next() * 58;
    } else if (side === 2) {
      x = 14 + next() * 58;
      y = PITCH.top + next() * (PITCH.bottom - PITCH.top);
    } else {
      x = PITCH.right + 14 + next() * 58;
      y = PITCH.top + next() * (PITCH.bottom - PITCH.top);
    }
    dots.push({ x, y, colour: colours[Math.floor(next() * colours.length)], phase: next() * Math.PI * 2 });
  }
  return dots;
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function clockText(elapsed) {
  const left = Math.max(0, MATCH_SECONDS - elapsed);
  const minutes = Math.floor(left / 60);
  const seconds = Math.floor(left % 60);
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const crowd = makeCrowd();
  const scoreLabel = cachedLabel('');
  const clockLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawStands(state) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const bounce = state.crowd;
    for (let i = 0; i < crowd.length; i += 1) {
      const dot = crowd[i];
      const lift = bounce > 0.45 ? Math.abs(Math.sin(dot.phase + state.elapsed * 9)) * 7 * bounce : 0;
      context.fillStyle = dot.colour;
      context.beginPath();
      context.arc(dot.x, dot.y - lift, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPitch() {
    const stripeW = (PITCH.right - PITCH.left) / STRIPES;
    for (let i = 0; i < STRIPES; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    context.beginPath();
    context.moveTo(MID_X, PITCH.top);
    context.lineTo(MID_X, PITCH.bottom);
    context.stroke();
    context.beginPath();
    context.arc(MID_X, MID_Y, 74, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(MID_X, MID_Y, 4, 0, Math.PI * 2);
    context.fill();
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? 1 : -1;
      const boxW = 150;
      const boxH = 300;
      const sixW = 62;
      const sixH = 170;
      context.strokeRect(Math.min(gx, gx + dir * boxW), MID_Y - boxH / 2, boxW, boxH);
      context.strokeRect(Math.min(gx, gx + dir * sixW), MID_Y - sixH / 2, sixW, sixH);
      context.beginPath();
      context.arc(gx + dir * 108, MID_Y, 4, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(gx + dir * 108, MID_Y, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      context.stroke();
    }
    for (const cx of [PITCH.left, PITCH.right]) {
      for (const cy of [PITCH.top, PITCH.bottom]) {
        context.beginPath();
        context.arc(cx, cy, 12, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1;
      context.fillStyle = 'rgba(255,255,255,0.10)';
      context.fillRect(Math.min(gx, gx + dir * GOAL.depth), MID_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      context.strokeStyle = PALETTE.net;
      context.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const x = gx + dir * (GOAL.depth * i) / 4;
        context.beginPath();
        context.moveTo(x, MID_Y - GOAL.halfHeight);
        context.lineTo(x, MID_Y + GOAL.halfHeight);
        context.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        const y = MID_Y - GOAL.halfHeight + (GOAL.halfHeight * 2 * i) / 6;
        context.beginPath();
        context.moveTo(gx, y);
        context.lineTo(gx + dir * GOAL.depth, y);
        context.stroke();
      }
      context.strokeStyle = PALETTE.post;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(gx, MID_Y - GOAL.halfHeight);
      context.lineTo(gx, MID_Y + GOAL.halfHeight);
      context.stroke();
    }
  }

  function drawPlayers(state, screen) {
    const ball = state.ball;
    for (const player of state.players) {
      const team = TEAMS[player.team];
      const controlled = screen === SCREEN_PLAY && player === state.human;
      if (controlled) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, 22, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.moveTo(player.x, player.y - 30);
        context.lineTo(player.x - 6, player.y - 40);
        context.lineTo(player.x + 6, player.y - 40);
        context.closePath();
        context.fill();
      }
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.ellipse(player.x + 2, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = team.colour;
      context.beginPath();
      context.arc(player.x, player.y, 14, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = team.trim;
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(player.x + player.fx * 6, player.y + player.fy * 6, 3, 0, Math.PI * 2);
      context.fill();
      text(String(player.number), player.x, player.y + 5, 13, '#10231a', 'center', '700');
      if (controlled && player.stamina < 99) {
        const w = 34;
        context.fillStyle = 'rgba(0,0,0,0.45)';
        context.fillRect(player.x - w / 2, player.y + 20, w, 5);
        context.fillStyle = player.stamina > 30 ? PALETTE.gold : '#e5534b';
        context.fillRect(player.x - w / 2, player.y + 20, (w * player.stamina) / 100, 5);
      }
    }
    if (ball.owner !== null) {
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(ball.x, ball.y - 20, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z;
    const scale = 1 + lift / 260;
    context.fillStyle = 'rgba(0,0,0,0.30)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + 7, 9 * scale, 3.5 * scale, 0, 0, Math.PI * 2);
    context.fill();
    const by = ball.y - lift;
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.35)';
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = PALETTE.ballMark;
    context.beginPath();
    context.arc(ball.x, by, 3 * scale, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ball.x - 5 * scale, by - 4 * scale, 1.6, 0, Math.PI * 2);
    context.arc(ball.x + 5 * scale, by - 3 * scale, 1.6, 0, Math.PI * 2);
    context.arc(ball.x + 4 * scale, by + 5 * scale, 1.6, 0, Math.PI * 2);
    context.arc(ball.x - 5 * scale, by + 4 * scale, 1.6, 0, Math.PI * 2);
    context.fill();
  }

  function drawScoreboard(state) {
    const barH = 56;
    context.fillStyle = 'rgba(8, 20, 12, 0.88)';
    context.fillRect(0, 0, FIELD.width, barH);
    context.textBaseline = 'alphabetic';
    text(TEAMS.home.name, FIELD.width / 2 - 170, 36, 22, TEAMS.home.colour, 'right', '700');
    text(TEAMS.away.name, FIELD.width / 2 + 170, 36, 22, TEAMS.away.colour, 'left', '700');
    const score = `${state.score.home} — ${state.score.away}`;
    text(scoreLabel(score), FIELD.width / 2, 38, 30, PALETTE.text, 'center', '800');
    text(clockLabel(clockText(state.elapsed)), FIELD.width - 28, 38, 26, PALETTE.text, 'right', '700');
    text(`First to ${WIN_GOALS} · 2:00`, 28, 38, 18, PALETTE.muted, 'left');
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.lastGoal];
    context.fillStyle = 'rgba(8, 20, 12, 0.55)';
    context.fillRect(0, 250, FIELD.width, 150);
    text('GOAL!', FIELD.width / 2, 322, 72, PALETTE.gold, 'center', '800');
    const line = state.goalScorer
      ? `${state.goalScorer} scores for ${team.name}`
      : `${team.name} score`;
    text(line, FIELD.width / 2, 366, 26, PALETTE.text, 'center');
  }

  function drawKickoffNote(state) {
    if (state.phase !== 'kickoff') return;
    text('KICK-OFF', FIELD.width / 2, 150, 30, PALETTE.text, 'center', '700');
  }

  function drawHint() {
    text('WASD / arrows — move · Shift — sprint · X — pass · Space / click — shoot · P — pause', FIELD.width / 2, FIELD.height - 16, 15, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = 'rgba(255,255,255,0.18)';
    context.lineWidth = 1;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Amber Foxes vs Teal Herons — a two-minute match, first to three.',
    'You are Ash, the Foxes\' number 9. Chase the ball, pass, shoot.',
    'Move with WASD or arrows. Shift sprints. X passes. Space or click shoots.',
    '',
  ];
  const PAUSED_LINES = ['The clock is stopped. The crowd waits.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: stands, pitch, goals, players, ball, then the HUD or a panel. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(state);
    drawPitch();
    drawGoals();
    drawPlayers(state, screen);
    drawBall(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = best === '' ? '' : best;
      drawPanel('Sunset Strikers', TITLE_LINES, 'Press Enter or click to kick off');
      return;
    }
    drawScoreboard(state);
    if (state.phase === 'goal') drawGoalBanner(state);
    else if (state.phase === 'kickoff' && screen === SCREEN_PLAY) drawKickoffNote(state);
    if (screen === SCREEN_PLAY) drawHint();
    else if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const home = state.score.home;
      const away = state.score.away;
      const result = home > away ? 'Amber Foxes win!' : away > home ? 'Teal Herons win!' : 'A draw under the lights.';
      OVER_LINES[0] = result;
      OVER_LINES[1] = `Full time: ${TEAMS.home.name} ${home} — ${away} ${TEAMS.away.name}`;
      OVER_LINES[2] = best === '' ? '' : best;
      drawPanel('Full time', OVER_LINES, 'Press Enter or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** The logical-field transform, for turning pointer pixels into pitch points. */
    view() {
      return { scale: view.scale, x: view.x, y: view.y };
    },
  };
}

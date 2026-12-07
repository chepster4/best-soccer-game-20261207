// players.js — players, formations and AI for the soccer game.
// Jepara United (home, red) attacks right; Bandengan FC (away, blue) attacks
// left. Six a side: one goalkeeper, two defenders, two midfielders, one forward.
// The player controls the home outfield player nearest the ball; everyone else
// is driven by formation, pressing and support-run AI.

import { PITCH, PLAYER_RADIUS, BALL_RADIUS, pitchCentre } from './pitch.js';
import { clampNumber, distanceBetween } from './random.js';

export const TEAM = {
  home: { key: 'home', name: 'JEPARA UTD', short: 'JEP', shirt: '#d92027', shorts: '#ffffff', trim: '#ffd23f' },
  away: { key: 'away', name: 'BANDENGAN FC', short: 'BAN', shirt: '#2471c8', shorts: '#ffffff', trim: '#9fd0ff' },
};

const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.5 },
  { role: 'DF', fx: 0.22, fy: 0.28 },
  { role: 'DF', fx: 0.22, fy: 0.72 },
  { role: 'MF', fx: 0.45, fy: 0.3 },
  { role: 'MF', fx: 0.45, fy: 0.7 },
  { role: 'FW', fx: 0.64, fy: 0.5 },
];

function makePlayer(team, index, formation) {
  return {
    team,
    role: formation.role,
    number: index === 0 ? 1 : index + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facingX: team === 'home' ? 1 : -1,
    facingY: 0,
    stamina: 100,
    tackleCooldown: 0,
    stumble: 0,
    kickCooldown: 0,
    baseX: 0,
    baseY: 0,
  };
}

export function createTeams() {
  const teams = { home: [], away: [] };
  for (const [key, formation] of [['home', FORMATION], ['away', FORMATION]]) {
    FORMATION.forEach((slot, index) => {
      teams[key].push(makePlayer(key, index, slot));
    });
  }
  return teams;
}

export function formationSpot(player, ballX, ballY) {
  const slot = FORMATION[player.number === 1 ? 0 : player.number - 1];
  const attackSign = player.team === 'home' ? 1 : -1;
  // Formation slides toward the ball so the team stays compact.
  const centre = pitchCentre();
  const shiftX = (ballX - centre.x) * 0.22;
  const shiftY = (ballY - centre.y) * 0.18;
  let fx = slot.fx;
  let fy = slot.fy;
  if (player.team === 'away') fx = 1 - slot.fx;
  let x = PITCH.x + fx * PITCH.width + shiftX * attackSign * 0.4;
  let y = PITCH.y + fy * PITCH.height + shiftY;
  x = clampNumber(x, PITCH.x + 16, PITCH.x + PITCH.width - 16);
  y = clampNumber(y, PITCH.y + 16, PITCH.y + PITCH.height - 16);
  return { x, y };
}

export function placeKickoff(teams, ball, attackingTeam) {
  const centre = pitchCentre();
  for (const key of ['home', 'away']) {
    for (const player of teams[key]) {
      const spot = formationSpot(player, centre.x, centre.y);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.stumble = 0;
      player.facingX = key === 'home' ? 1 : -1;
      player.facingY = 0;
    }
  }
  const kickoffTeam = teams[attackingTeam];
  const forward = kickoffTeam.find((p) => p.role === 'FW');
  forward.x = centre.x - (attackingTeam === 'home' ? 16 : -16);
  forward.y = centre.y;
  const midfielder = kickoffTeam.find((p) => p.role === 'MF');
  midfielder.x = centre.x + (attackingTeam === 'home' ? 14 : -14);
  midfielder.y = centre.y + 26;
  ball.place(centre.x, centre.y);
  return forward;
}

export function nearestPlayer(players, x, y, skipGoalkeeper) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (skipGoalkeeper && player.role === 'GK') continue;
    const dist = distanceBetween(player.x, player.y, x, y);
    if (dist < bestDistance) {
      bestDistance = dist;
      best = player;
    }
  }
  return best;
}

function moveToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.facingX = dx / dist;
  player.facingY = dy / dist;
}

function clampPlayerToPitch(player) {
  player.x = clampNumber(player.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.width - PLAYER_RADIUS);
  player.y = clampNumber(player.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
}

function updateGoalkeeper(player, world, dt) {
  const centre = pitchCentre();
  const goalX = player.team === 'home' ? PITCH.x + 10 : PITCH.x + PITCH.width - 10;
  const ball = world.ball;
  // Stay on the line, shading toward the ball's height.
  const targetY = centre.y + (ball.y - centre.y) * 0.45;
  let targetX = goalX;
  let speed = 150;
  const ballToGoal = Math.abs(ball.x - goalX);
  // Rush out for a slow ball rolling close to goal; dive at a fast shot.
  if (ball.speed() > 380 && ballToGoal < 260) {
    targetX = ball.x;
    speed = 330;
  } else if (ball.speed() < 120 && ballToGoal < 130 && Math.abs(ball.y - centre.y) < 120) {
    targetX = ball.x;
    speed = 260;
  }
  moveToward(player, targetX, clampNumber(targetY, centre.y - 95, centre.y + 95), speed, dt);
}

function updateTeammate(player, world, dt) {
  const ball = world.ball;
  const owner = world.owner;
  const spot = formationSpot(player, ball.x, ball.y);
  let targetX = spot.x;
  let targetY = spot.y;
  let speed = 150;
  if (owner && owner.team === 'home') {
    // Support run: push up and offer a passing lane.
    targetX = clampNumber(spot.x + 70, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    if (player.role === 'FW') targetX = clampNumber(ball.x + 130, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    speed = 170;
  }
  moveToward(player, targetX, targetY, speed, dt);
}

function updateOpponent(player, world, dt) {
  const ball = world.ball;
  const owner = world.owner;
  const centre = pitchCentre();
  if (owner && owner.team === 'away') {
    // With the ball: dribble toward goal, pass under pressure, shoot in range.
    const goalX = PITCH.x;
    const goalY = centre.y;
    const distToGoal = distanceBetween(player.x, player.y, goalX, goalY);
    const presser = nearestPlayer(world.teams.home, player.x, player.y, false);
    const pressDist = distanceBetween(presser.x, presser.y, player.x, player.y);
    if (distToGoal < 250 && player.kickCooldown <= 0) {
      world.shootRequest = { shooter: player, power: 0.55 + world.random() * 0.35 };
      return;
    }
    if (pressDist < 55 && player.kickCooldown <= 0) {
      const target = bestPassTarget(world.teams.away, player, ball);
      if (target) {
        world.passRequest = { passer: player, target };
        return;
      }
    }
    moveToward(player, goalX + 40, goalY + (player.y - goalY) * 0.3, 165, dt);
    return;
  }
  // Without the ball: the two nearest press, the rest hold a goalside shape.
  const rank = world.teams.away
    .filter((p) => p.role !== 'GK')
    .map((p) => ({ p, d: distanceBetween(p.x, p.y, ball.x, ball.y) }))
    .sort((a, b) => a.d - b.d);
  const isPresser = rank[0]?.p === player || rank[1]?.p === player;
  if (isPresser && owner) {
    moveToward(player, owner.x, owner.y, 205, dt);
  } else {
    const spot = formationSpot(player, ball.x, ball.y);
    moveToward(player, spot.x, spot.y, 150, dt);
  }
}

export function bestPassTarget(teamPlayers, passer, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamPlayers) {
    if (mate === passer || mate.role === 'GK') continue;
    const forward = mate.team === 'home' ? mate.x - passer.x : passer.x - mate.x;
    const dist = distanceBetween(passer.x, passer.y, mate.x, mate.y);
    if (dist < 30 || dist > 520) continue;
    const score = forward * 0.6 - dist * 0.12 + (mate.role === 'FW' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function tickCooldowns(player, dt) {
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.stumble = Math.max(0, player.stumble - dt);
}

export function updatePlayers(world, dt, input) {
  const ball = world.ball;
  const teams = world.teams;
  const controlled = world.controlled;

  for (const key of ['home', 'away']) {
    for (const player of teams[key]) tickCooldowns(player, dt);
  }

  // The controlled home player follows the keyboard.
  if (controlled && world.phase === 'play') {
    const move = input.moveVector();
    const sprinting = input.sprintHeld() && controlled.stamina > 1 && (move.x !== 0 || move.y !== 0);
    let speed = sprinting ? 265 : 175;
    if (world.owner === controlled) speed *= 0.82;
    if (controlled.stumble > 0) speed *= 0.4;
    if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - 35 * dt);
    else controlled.stamina = Math.min(100, controlled.stamina + 18 * dt);
    controlled.x += move.x * speed * dt;
    controlled.y += move.y * speed * dt;
    if (move.x !== 0 || move.y !== 0) {
      controlled.facingX = move.x;
      controlled.facingY = move.y;
      controlled.vx = move.x * speed;
      controlled.vy = move.y * speed;
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }
    clampPlayerToPitch(controlled);
  }

  for (const player of teams.home) {
    if (player === controlled) continue;
    if (player.role === 'GK') updateGoalkeeper(player, world, dt);
    else updateTeammate(player, world, dt);
    clampPlayerToPitch(player);
  }
  for (const player of teams.away) {
    if (player.role === 'GK') updateGoalkeeper(player, world, dt);
    else updateOpponent(player, world, dt);
    clampPlayerToPitch(player);
  }

  // Dribbling: the ball rides just ahead of its owner.
  if (world.owner) {
    const owner = world.owner;
    ball.x = owner.x + owner.facingX * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.y = owner.y + owner.facingY * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.vx = 0;
    ball.vy = 0;
  }

  // Loose-ball pickups.
  if (!world.owner && ball.freeTimer <= 0 && ball.speed() < 320) {
    const all = [...teams.home, ...teams.away];
    let best = null;
    let bestDistance = Infinity;
    for (const player of all) {
      const dist = distanceBetween(player.x, player.y, ball.x, ball.y);
      if (dist < 19 && dist < bestDistance) {
        bestDistance = dist;
        best = player;
      }
    }
    if (best) {
      world.owner = best;
      ball.lastTouch = best.team;
    }
  }

  // Tackles: a defender touching the carrier can win the ball loose.
  if (world.owner) {
    const owner = world.owner;
    const opponents = owner.team === 'home' ? teams.away : teams.home;
    for (const defender of opponents) {
      if (defender.tackleCooldown > 0 || defender.stumble > 0) continue;
      if (distanceBetween(defender.x, defender.y, owner.x, owner.y) < 19) {
        defender.tackleCooldown = 1.4;
        if (world.random() < 0.45) {
          const angle = Math.atan2(owner.y - defender.y, owner.x - defender.x) + (world.random() - 0.5);
          world.owner = null;
          ball.freeTimer = 0.3;
          ball.kick(Math.cos(angle), Math.sin(angle), 170);
          ball.lastTouch = defender.team;
          owner.stumble = 0.4;
          world.tackleHappened = true;
        }
        break;
      }
    }
  }
}

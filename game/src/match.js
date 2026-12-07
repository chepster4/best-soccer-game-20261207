// match.js — match flow for the soccer game: kick-off, clock, goals, restarts
// and full time. A match is two halves of two minutes. The ball leaving the
// pitch restarts with a throw-in, corner or goal kick from the spot.

import { PITCH, GOAL, pitchCentre } from './pitch.js';
import { createTeams, placeKickoff, nearestPlayer, bestPassTarget } from './players.js';
import { SoccerBall } from './ball.js';
import { makeSeededRandom } from './random.js';

export const MATCH_LENGTH = 240;

export function createWorld(seed) {
  const ball = new SoccerBall();
  const teams = createTeams();
  const world = {
    seed,
    random: makeSeededRandom(seed),
    teams,
    ball,
    phase: 'menu',
    phaseTimer: 0,
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_LENGTH,
    half: 1,
    owner: null,
    controlled: null,
    kickoffTeam: 'home',
    shootPower: 0,
    chargingShot: false,
    passRequest: null,
    shootRequest: null,
    tackleHappened: false,
    goalScorer: null,
    banner: null,
    bannerTimer: 0,
    confetti: [],
    crowdCelebrate: false,
    crowdTimer: 0,
    result: null,
  };
  placeKickoff(teams, ball, 'home');
  world.controlled = nearestPlayer(teams.home, ball.x, ball.y, true);
  return world;
}

export function startMatch(world) {
  world.phase = 'kickoff';
  world.phaseTimer = 1.2;
  world.scoreHome = 0;
  world.scoreAway = 0;
  world.clock = MATCH_LENGTH;
  world.half = 1;
  world.kickoffTeam = 'home';
  world.result = null;
  world.confetti = [];
  world.crowdCelebrate = false;
  const forward = placeKickoff(world.teams, world.ball, 'home');
  world.owner = forward;
  world.ball.lastTouch = 'home';
  world.controlled = nearestPlayer(world.teams.home, world.ball.x, world.ball.y, true);
}

function doKickoff(world, team) {
  world.phase = 'kickoff';
  world.phaseTimer = 1.2;
  world.kickoffTeam = team;
  const forward = placeKickoff(world.teams, world.ball, team);
  world.owner = forward;
  world.ball.lastTouch = team;
  world.controlled = nearestPlayer(world.teams.home, world.ball.x, world.ball.y, true);
}

function makeConfetti(world, x, y) {
  const colours = ['#ffd23f', '#ffffff', '#d92027', '#2471c8', '#2fae4e'];
  for (let i = 0; i < 90; i++) {
    world.confetti.push({
      x,
      y,
      vx: (world.random() - 0.5) * 420,
      vy: -world.random() * 320 - 40,
      size: 4 + world.random() * 5,
      colour: colours[Math.floor(world.random() * colours.length)],
      life: 1.6 + world.random(),
      spin: world.random() * 8,
    });
  }
}

function celebrateGoal(world, scoringTeam) {
  if (scoringTeam === 'home') world.scoreHome += 1;
  else world.scoreAway += 1;
  const centre = pitchCentre();
  const goalX = scoringTeam === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  makeConfetti(world, goalX, centre.y);
  world.goalScorer = scoringTeam;
  world.banner = scoringTeam === 'home' ? 'GOAL! JEPARA UNITED' : 'GOAL! BANDENGAN FC';
  world.bannerTimer = 2.4;
  world.phase = 'goal';
  world.phaseTimer = 2.6;
  world.owner = null;
  world.crowdCelebrate = true;
  world.crowdTimer = 3;
  world.audio?.playCheer();
  world.audio?.playGoalHorn();
  world.audio?.playWhistle(1);
}

function restartFromSpot(world, kind, x, y, takingTeam) {
  // Throw-in, corner or goal kick: the taking team restarts from the spot,
  // nearest player first, after a short pause.
  const spotX = Math.max(PITCH.x + 24, Math.min(PITCH.x + PITCH.width - 24, x));
  const spotY = Math.max(PITCH.y + 24, Math.min(PITCH.y + PITCH.height - 24, y));
  const taker = nearestPlayer(world.teams[takingTeam], spotX, spotY, false);
  world.ball.place(spotX, spotY);
  world.owner = taker;
  taker.x = spotX;
  taker.y = spotY + (takingTeam === 'home' ? 26 : -26);
  world.ball.x = taker.x;
  world.ball.y = taker.y;
  world.ball.freeTimer = 0;
  world.phase = 'kickoff';
  world.phaseTimer = 0.9;
  world.banner = kind;
  world.bannerTimer = 0.9;
}

function handleBallOut(world, outcome) {
  const centre = pitchCentre();
  const ball = world.ball;
  if (outcome === 'goal-left') {
    celebrateGoal(world, 'away');
    return;
  }
  if (outcome === 'goal-right') {
    celebrateGoal(world, 'home');
    return;
  }
  if (outcome === 'out-top' || outcome === 'out-bottom') {
    const x = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.width - 30, ball.x));
    const y = outcome === 'out-top' ? PITCH.y + 30 : PITCH.y + PITCH.height - 30;
    const takingTeam = ball.lastTouch === 'home' ? 'away' : 'home';
    restartFromSpot(world, 'THROW-IN', x, y, takingTeam);
    return;
  }
  // Behind the goal line but outside the mouth: corner or goal kick.
  const isLeft = outcome === 'out-left';
  const lastTouch = ball.lastTouch;
  const attackingLeft = lastTouch === 'away';
  const isCorner = (isLeft && attackingLeft) || (!isLeft && !attackingLeft);
  const x = isLeft ? PITCH.x + 24 : PITCH.x + PITCH.width - 24;
  const y = ball.y < centre.y ? PITCH.y + 24 : PITCH.y + PITCH.height - 24;
  // A corner goes to the attacker (who touched it last); a goal kick to the defender.
  const takingTeam = isCorner ? lastTouch : lastTouch === 'home' ? 'away' : 'home';
  restartFromSpot(world, isCorner ? 'CORNER' : 'GOAL KICK', x, y, takingTeam);
}

export function shootBall(world, shooter, power) {
  const centre = pitchCentre();
  const goalX = shooter.team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  const aimY = centre.y + (shooter.facingY * 46) + (world.random() - 0.5) * 30;
  const clampedAimY = Math.max(centre.y - GOAL.mouth / 2 + 12, Math.min(centre.y + GOAL.mouth / 2 - 12, aimY));
  const speed = 430 + power * 620;
  world.ball.kick(goalX - shooter.x, clampedAimY - shooter.y, speed);
  world.ball.freeTimer = 0.35;
  world.ball.lastTouch = shooter.team;
  world.owner = null;
  shooter.kickCooldown = 0.7;
  world.audio?.playKick(power);
}

export function passBall(world, passer, target) {
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  const distance = Math.hypot(leadX - passer.x, leadY - passer.y);
  const speed = Math.min(640, 300 + distance * 0.9);
  world.ball.kick(leadX - passer.x, leadY - passer.y, speed);
  world.ball.freeTimer = 0.3;
  world.ball.lastTouch = passer.team;
  world.owner = null;
  passer.kickCooldown = 0.5;
  world.audio?.playPass();
}

function switchControlIfNeeded(world) {
  const ball = world.ball;
  if (world.owner && world.owner.team === 'home' && world.owner.role !== 'GK') {
    world.controlled = world.owner;
    return;
  }
  const nearest = nearestPlayer(world.teams.home, ball.x, ball.y, true);
  if (nearest && (!world.controlled || nearest !== world.controlled)) {
    const dist = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
    const controlledDist = world.controlled
      ? Math.hypot(world.controlled.x - ball.x, world.controlled.y - ball.y)
      : Infinity;
    if (dist < controlledDist - 60 || !world.owner) world.controlled = nearest;
  }
}

export function updateMatch(world, dt, input) {
  world.ball.freeTimer = Math.max(0, (world.ball.freeTimer || 0) - dt);
  world.crowdTimer = Math.max(0, world.crowdTimer - dt);
  world.crowdCelebrate = world.crowdTimer > 0;
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  if (world.bannerTimer === 0) world.banner = null;

  // Confetti physics, always.
  for (const piece of world.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 520 * dt;
    piece.life -= dt;
  }
  world.confetti = world.confetti.filter((p) => p.life > 0 && p.y < 740);

  if (world.phase === 'menu') return;
  if (world.phase === 'fulltime') return;

  if (world.phase === 'kickoff' || world.phase === 'goal') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.phase === 'goal') {
        if (world.clock <= 0) {
          endMatch(world);
          return;
        }
        doKickoff(world, world.goalScorer === 'home' ? 'away' : 'home');
      } else {
        world.phase = 'play';
      }
    }
    return;
  }

  // Playing: the clock runs.
  world.clock = Math.max(0, world.clock - dt);
  if (world.clock === 0) {
    endMatch(world);
    return;
  }
  if (world.half === 1 && world.clock <= MATCH_LENGTH / 2) {
    world.half = 2;
    world.banner = 'SECOND HALF';
    world.bannerTimer = 1.6;
    world.audio?.playWhistle(1);
  }

  // Player actions.
  const controlled = world.controlled;
  // Losing the ball while charging a shot cancels the charge.
  if (controlled && world.owner !== controlled) {
    world.chargingShot = false;
    world.shootPower = 0;
  }
  if (controlled && world.owner === controlled) {
    if (input.shootHeld()) {
      world.chargingShot = true;
      world.shootPower = Math.min(1, world.shootPower + dt * 1.4);
    } else if (world.chargingShot) {
      shootBall(world, controlled, Math.max(0.25, world.shootPower));
      world.chargingShot = false;
      world.shootPower = 0;
    }
    if (input.passPressed()) {
      const target = bestPassTarget(world.teams.home, controlled, world.ball);
      if (target) passBall(world, controlled, target);
    }
  }
  for (const click of input.takeClicks()) {
    if (controlled && world.owner === controlled) {
      // Click a teammate to pass to them.
      let best = null;
      let bestDistance = Infinity;
      for (const mate of world.teams.home) {
        if (mate === controlled || mate.role === 'GK') continue;
        const dist = Math.hypot(mate.x - click.x, mate.y - click.y);
        if (dist < 46 && dist < bestDistance) {
          bestDistance = dist;
          best = mate;
        }
      }
      if (best) passBall(world, controlled, best);
    }
  }

  // AI requests raised by players.js.
  if (world.passRequest) {
    const { passer, target } = world.passRequest;
    world.passRequest = null;
    if (world.owner === passer) passBall(world, passer, target);
  }
  if (world.shootRequest) {
    const { shooter, power } = world.shootRequest;
    world.shootRequest = null;
    if (world.owner === shooter) shootBall(world, shooter, power);
  }

  const outcome = world.ball.step(dt);
  if (outcome) handleBallOut(world, outcome);
  switchControlIfNeeded(world);
}

function endMatch(world) {
  world.phase = 'fulltime';
  world.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  if (world.scoreHome > world.scoreAway) world.result = 'JEPARA UNITED WIN!';
  else if (world.scoreAway > world.scoreHome) world.result = 'BANDENGAN FC WIN!';
  else world.result = 'DRAW';
  world.audio?.playWhistle(3);
}

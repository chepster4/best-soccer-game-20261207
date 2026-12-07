// shots.js — deterministic screenshot scenes for the soccer game.
// ?shot=start shows kick-off under the title menu, ?shot=play shows a
// mid-match attack with the ball flying at goal, ?shot=end shows full time.
// Each scene is staged from a fixed seed and rendered once, so the same URL
// always produces the same pixels.

import { PITCH, GOAL, pitchCentre } from './pitch.js';
import { placeKickoff, nearestPlayer } from './players.js';
import { startMatch } from './match.js';

function stageAttack(world) {
  const centre = pitchCentre();
  // A 1-0 mid-match moment: Jepara's forward has just shot, the ball is
  // flying at the Bandengan goal, defenders are chasing back.
  world.scoreHome = 1;
  world.scoreAway = 0;
  world.clock = 157;
  world.half = 2;
  world.phase = 'play';
  const teams = world.teams;
  const home = teams.home;
  const away = teams.away;
  const shooter = home.find((p) => p.role === 'FW');
  const keeper = away.find((p) => p.role === 'GK');
  // Shooter near the penalty spot, follow-through pose.
  shooter.x = PITCH.x + PITCH.width - 300;
  shooter.y = centre.y + 46;
  shooter.facingX = 1;
  shooter.facingY = -0.3;
  world.owner = null;
  world.ball.place(PITCH.x + PITCH.width - 210, centre.y - 6);
  world.ball.kick(1, -0.12, 640);
  world.ball.lastTouch = 'home';
  // Ball trail, as if it has been travelling for a few frames.
  world.ball.trail = [];
  for (let i = 14; i >= 1; i--) {
    world.ball.trail.push({
      x: world.ball.x - i * 9,
      y: world.ball.y + i * 1.1,
    });
  }
  // Keeper diving across the mouth.
  keeper.x = PITCH.x + PITCH.width - 44;
  keeper.y = centre.y - 52;
  keeper.facingX = -1;
  keeper.facingY = -0.4;
  // Defenders chasing back toward their goal.
  const defenders = away.filter((p) => p.role !== 'GK');
  const spots = [
    [PITCH.x + PITCH.width - 330, centre.y - 120],
    [PITCH.x + PITCH.width - 380, centre.y + 110],
    [PITCH.x + PITCH.width - 470, centre.y - 40],
    [PITCH.x + PITCH.width - 520, centre.y + 60],
    [PITCH.x + PITCH.width - 250, centre.y + 150],
  ];
  defenders.forEach((player, i) => {
    player.x = spots[i][0];
    player.y = spots[i][1];
    player.facingX = -1;
    player.facingY = 0;
  });
  // Home support runners pushing up.
  const mates = home.filter((p) => p.role !== 'FW' && p.role !== 'GK');
  const mateSpots = [
    [PITCH.x + PITCH.width - 430, centre.y - 150],
    [PITCH.x + PITCH.width - 480, centre.y + 130],
    [PITCH.x + PITCH.width - 590, centre.y - 60],
    [PITCH.x + PITCH.width - 640, centre.y + 90],
  ];
  mates.forEach((player, i) => {
    player.x = mateSpots[i][0];
    player.y = mateSpots[i][1];
    player.facingX = 1;
    player.facingY = 0;
  });
  const homeKeeper = home.find((p) => p.role === 'GK');
  homeKeeper.x = PITCH.x + 26;
  homeKeeper.y = centre.y + 20;
  // The shooter is charging a follow-up: show the power bar.
  world.controlled = shooter;
  world.chargingShot = true;
  world.shootPower = 0.72;
  world.crowdCelebrate = false;
}

function stageFullTime(world) {
  const centre = pitchCentre();
  world.scoreHome = 2;
  world.scoreAway = 1;
  world.clock = 0;
  world.half = 2;
  world.phase = 'fulltime';
  world.result = 'JEPARA UNITED WIN!';
  world.owner = null;
  world.ball.place(centre.x + 180, centre.y + 120);
  world.ball.vx = 0;
  world.ball.vy = 0;
  // Players celebrating near the centre circle, crowd on its feet.
  const home = world.teams.home;
  const spots = [
    [centre.x - 60, centre.y - 40],
    [centre.x + 30, centre.y - 70],
    [centre.x + 90, centre.y + 10],
    [centre.x - 20, centre.y + 60],
    [centre.x + 130, centre.y - 30],
    [centre.x - 120, centre.y + 20],
  ];
  home.forEach((player, i) => {
    player.x = spots[i][0];
    player.y = spots[i][1];
    player.facingX = 0;
    player.facingY = -1;
  });
  const away = world.teams.away;
  away.forEach((player, i) => {
    player.x = centre.x + 260 + (i % 3) * 40;
    player.y = centre.y - 90 + Math.floor(i / 3) * 170;
    player.facingX = -1;
    player.facingY = 0;
  });
  world.crowdCelebrate = true;
  world.crowdTimer = 5;
  // A burst of confetti frozen mid-air over the pitch.
  const colours = ['#ffd23f', '#ffffff', '#d92027', '#2471c8', '#2fae4e'];
  for (let i = 0; i < 70; i++) {
    world.confetti.push({
      x: centre.x + (world.random() - 0.5) * 700,
      y: centre.y - 120 + world.random() * 260,
      vx: 0,
      vy: 0,
      size: 4 + world.random() * 5,
      colour: colours[Math.floor(world.random() * colours.length)],
      life: 2,
      spin: world.random() * 8,
    });
  }
}

export function applyShotScene(world, shot) {
  if (shot === 'play') {
    startMatch(world);
    stageAttack(world);
    return true;
  }
  if (shot === 'end') {
    startMatch(world);
    stageFullTime(world);
    return true;
  }
  // start: kick-off formation under the title menu.
  startMatch(world);
  world.phase = 'menu';
  world.owner = null;
  placeKickoff(world.teams, world.ball, 'home');
  world.controlled = nearestPlayer(world.teams.home, world.ball.x, world.ball.y, true);
  return true;
}

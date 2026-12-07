// pitch.js — pitch geometry and drawing for the soccer game.
// The canvas is 1280x720. The pitch sits inside a ring of crowd stands so the
// screenshots read as a small stadium, not a bare green rectangle.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const STAND = 46;
export const PITCH = {
  x: STAND + 14,
  y: STAND + 14,
  width: CANVAS_WIDTH - 2 * (STAND + 14),
  height: CANVAS_HEIGHT - 2 * (STAND + 14),
};
export const GOAL = {
  mouth: 150,
  depth: 26,
};
export const BALL_RADIUS = 7;
export const PLAYER_RADIUS = 13;

export function pitchCentre() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

// Crowd seats: deterministic dots in the stands, generated once per seed.
export function makeCrowdDots(seedRandom) {
  const dots = [];
  const colours = ['#f5d76e', '#e67e22', '#ecf0f1', '#3498db', '#e74c3c', '#9b59b6', '#1abc9c'];
  const ring = (x0, y0, x1, y1) => {
    for (let y = y0; y < y1; y += 9) {
      for (let x = x0; x < x1; x += 9) {
        if (seedRandom() < 0.82) {
          dots.push({
            x: x + seedRandom() * 4,
            y: y + seedRandom() * 4,
            colour: colours[Math.floor(seedRandom() * colours.length)],
            phase: seedRandom() * Math.PI * 2,
          });
        }
      }
    }
  };
  ring(6, 6, CANVAS_WIDTH - 6, STAND - 4);
  ring(6, CANVAS_HEIGHT - STAND + 4, CANVAS_WIDTH - 6, CANVAS_HEIGHT - 6);
  ring(6, STAND, STAND + 2, CANVAS_HEIGHT - STAND);
  ring(CANVAS_WIDTH - STAND - 2, STAND, CANVAS_WIDTH - 6, CANVAS_HEIGHT - STAND);
  return dots;
}

function drawStripes(ctx) {
  const stripes = 12;
  const stripeWidth = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#2a9c45';
    ctx.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
  }
}

function drawPitchLines(ctx) {
  const centre = pitchCentre();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(centre.x, PITCH.y);
  ctx.lineTo(centre.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes and penalty spots, both ends.
  for (const side of [-1, 1]) {
    const boxX = side < 0 ? PITCH.x : PITCH.x + PITCH.width - 168;
    ctx.strokeRect(boxX, centre.y - 130, 168, 260);
    const sixX = side < 0 ? PITCH.x : PITCH.x + PITCH.width - 68;
    ctx.strokeRect(sixX, centre.y - 78, 68, 156);
    ctx.beginPath();
    ctx.arc(side < 0 ? PITCH.x + 118 : PITCH.x + PITCH.width - 118, centre.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cornerX = side < 0 ? PITCH.x : PITCH.x + PITCH.width;
    const cornerTop = PITCH.y;
    const cornerBottom = PITCH.y + PITCH.height;
    ctx.beginPath();
    ctx.arc(cornerX, cornerTop, 14, side < 0 ? 0 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cornerX, cornerBottom, 14, side < 0 ? -Math.PI / 2 : Math.PI, side < 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const centre = pitchCentre();
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    const x = side < 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    const y = centre.y - GOAL.mouth / 2;
    // Net: white frame with a light mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gx = x + 6; gx < x + GOAL.depth; gx += 6) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + GOAL.mouth);
      ctx.stroke();
    }
    for (let gy = y + 8; gy < y + GOAL.mouth; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + GOAL.depth, gy);
      ctx.stroke();
    }
  }
}

function drawStands(ctx, crowdDots, celebrate) {
  ctx.fillStyle = '#22303c';
  ctx.fillRect(0, 0, CANVAS_WIDTH, STAND);
  ctx.fillRect(0, CANVAS_HEIGHT - STAND, CANVAS_WIDTH, STAND);
  ctx.fillRect(0, STAND, STAND, CANVAS_HEIGHT - 2 * STAND);
  ctx.fillRect(CANVAS_WIDTH - STAND, STAND, STAND, CANVAS_HEIGHT - 2 * STAND);
  const now = performance.now() / 1000;
  for (const dot of crowdDots) {
    let y = dot.y;
    if (celebrate) y -= Math.abs(Math.sin(now * 6 + dot.phase)) * 7;
    ctx.fillStyle = dot.colour;
    ctx.fillRect(dot.x, y, 4, 4);
  }
}

export function drawPitch(ctx, crowdDots, celebrate) {
  drawStands(ctx, crowdDots, celebrate);
  drawStripes(ctx);
  drawPitchLines(ctx);
  drawGoals(ctx);
}

// ball.js — ball physics for the soccer game.
// The ball rolls with friction, bounces off the goal posts, and reports when
// it crosses a goal line inside the mouth (a goal) or outside it (a restart).

import { PITCH, GOAL, BALL_RADIUS, pitchCentre } from './pitch.js';

export class SoccerBall {
  constructor() {
    this.resetToCentre();
    this.trail = [];
  }

  resetToCentre() {
    const centre = pitchCentre();
    this.x = centre.x;
    this.y = centre.y;
    this.vx = 0;
    this.vy = 0;
    this.lastTouch = null;
    this.trail = [];
  }

  place(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.trail = [];
  }

  kick(directionX, directionY, speed) {
    const length = Math.hypot(directionX, directionY) || 1;
    this.vx = (directionX / length) * speed;
    this.vy = (directionY / length) * speed;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // Advance one fixed step. Returns 'goal-left', 'goal-right', 'out-left',
  // 'out-right', 'out-top', 'out-bottom' or null.
  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const friction = Math.pow(0.35, dt);
    this.vx *= friction;
    this.vy *= friction;
    if (this.speed() < 4) {
      this.vx = 0;
      this.vy = 0;
    }
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();

    const centre = pitchCentre();
    const topPost = centre.y - GOAL.mouth / 2;
    const bottomPost = centre.y + GOAL.mouth / 2;
    const inMouth = this.y > topPost && this.y < bottomPost;

    // Goal posts: small circles the ball bounces off.
    for (const postY of [topPost, bottomPost]) {
      for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
        const dx = this.x - postX;
        const dy = this.y - postY;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL_RADIUS + 4;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.x = postX + nx * minDist;
          this.y = postY + ny * minDist;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= 2 * dot * nx;
            this.vy -= 2 * dot * ny;
            this.vx *= 0.7;
            this.vy *= 0.7;
          }
        }
      }
    }

    if (this.x < PITCH.x - BALL_RADIUS) {
      return inMouth ? 'goal-left' : 'out-left';
    }
    if (this.x > PITCH.x + PITCH.width + BALL_RADIUS) {
      return inMouth ? 'goal-right' : 'out-right';
    }
    if (this.y < PITCH.y - BALL_RADIUS) return 'out-top';
    if (this.y > PITCH.y + PITCH.height + BALL_RADIUS) return 'out-bottom';
    return null;
  }
}

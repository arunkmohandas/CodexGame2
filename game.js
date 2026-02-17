// Endless runner implemented with pure canvas + vanilla JavaScript.
(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const startScreen = document.getElementById('startScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');
  const scoreValueEl = document.getElementById('scoreValue');
  const finalScoreEl = document.getElementById('finalScore');
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');

  class Player {
    constructor(game) {
      this.game = game;
      this.width = 40;
      this.height = 40;
      this.x = 80;
      this.y = 0;
      this.velocityY = 0;
      this.gravity = 0.7;
      this.jumpForce = -14;
      this.color = '#f8fafc';
      this.reset();
    }

    reset() {
      this.velocityY = 0;
      this.y = this.game.groundY - this.height;
    }

    jump() {
      if (this.onGround()) {
        this.velocityY = this.jumpForce;
      }
    }

    onGround() {
      return this.y >= this.game.groundY - this.height - 0.5;
    }

    update() {
      this.velocityY += this.gravity;
      this.y += this.velocityY;

      if (this.y > this.game.groundY - this.height) {
        this.y = this.game.groundY - this.height;
        this.velocityY = 0;
      }
    }

    draw(ctx) {
      // Subtle squash effect while airborne for a simple animation feel.
      const stretch = this.onGround() ? 0 : Math.min(6, Math.abs(this.velocityY) * 0.35);
      const drawW = this.width + stretch;
      const drawH = this.height - stretch;
      const drawX = this.x - stretch / 2;
      const drawY = this.y + stretch / 2;

      ctx.fillStyle = this.color;
      ctx.fillRect(drawX, drawY, drawW, drawH);
    }

    getBounds() {
      return {
        x: this.x,
        y: this.y,
        width: this.width,
        height: this.height,
      };
    }
  }

  class Obstacle {
    constructor(game) {
      this.game = game;
      this.width = 25 + Math.random() * 30;
      this.height = 30 + Math.random() * 55;
      this.x = game.width + 20;
      this.y = game.groundY - this.height;
      this.passed = false;
      this.color = '#1e293b';
    }

    update(speed) {
      this.x -= speed;
    }

    draw(ctx) {
      ctx.fillStyle = this.color;
      ctx.fillRect(this.x, this.y, this.width, this.height);
    }

    isOffscreen() {
      return this.x + this.width < 0;
    }

    getBounds() {
      return {
        x: this.x,
        y: this.y,
        width: this.width,
        height: this.height,
      };
    }
  }

  class Game {
    constructor() {
      this.width = 900;
      this.height = 420;
      this.groundHeight = 70;
      this.groundY = this.height - this.groundHeight;

      this.player = new Player(this);
      this.obstacles = [];

      this.running = false;
      this.lastTime = 0;
      this.spawnTimer = 0;
      this.spawnEvery = 1200;
      this.baseSpeed = 5.5;
      this.currentSpeed = this.baseSpeed;
      this.score = 0;
      this.groundOffset = 0;

      this.bindInput();
      this.resizeCanvas();
      this.drawIdleScreen();
    }

    bindInput() {
      const triggerJump = () => {
        if (!this.running) {
          return;
        }
        this.player.jump();
      };

      window.addEventListener('keydown', (event) => {
        if (event.code === 'Space') {
          event.preventDefault();
          triggerJump();
        }
      });

      canvas.addEventListener('pointerdown', () => {
        triggerJump();
      });

      window.addEventListener('resize', () => {
        this.resizeCanvas();
      });
    }

    resizeCanvas() {
      const rect = canvas.getBoundingClientRect();
      this.width = Math.max(320, Math.floor(rect.width || window.innerWidth - 24));
      this.height = Math.max(280, Math.floor(rect.height || 420));
      canvas.width = this.width;
      canvas.height = this.height;

      this.groundHeight = Math.max(55, this.height * 0.17);
      this.groundY = this.height - this.groundHeight;
      this.player.y = Math.min(this.player.y, this.groundY - this.player.height);

      this.obstacles.forEach((obs) => {
        obs.y = this.groundY - obs.height;
      });

      if (!this.running) {
        this.drawIdleScreen();
      }
    }

    start() {
      this.running = true;
      this.lastTime = performance.now();
      this.score = 0;
      this.currentSpeed = this.baseSpeed;
      this.spawnTimer = 0;
      this.obstacles = [];
      this.groundOffset = 0;
      this.player.reset();

      scoreValueEl.textContent = '0';
      startScreen.classList.remove('visible');
      gameOverScreen.classList.remove('visible');

      requestAnimationFrame((time) => this.loop(time));
    }

    gameOver() {
      this.running = false;
      finalScoreEl.textContent = Math.floor(this.score);
      gameOverScreen.classList.add('visible');
    }

    update(deltaTime) {
      const deltaMultiplier = deltaTime / 16.67;

      this.currentSpeed += 0.0004 * deltaTime;
      this.groundOffset += this.currentSpeed * deltaMultiplier;

      this.player.update();

      this.spawnTimer += deltaTime;
      if (this.spawnTimer >= this.spawnEvery) {
        this.spawnTimer = 0;
        this.spawnEvery = 850 + Math.random() * 800;
        this.obstacles.push(new Obstacle(this));
      }

      this.obstacles.forEach((obs) => obs.update(this.currentSpeed * deltaMultiplier));
      this.obstacles = this.obstacles.filter((obs) => !obs.isOffscreen());

      if (this.hasCollision()) {
        this.gameOver();
      }

      this.score += deltaTime * 0.02;
      scoreValueEl.textContent = Math.floor(this.score).toString();
    }

    hasCollision() {
      const a = this.player.getBounds();

      return this.obstacles.some((obs) => {
        const b = obs.getBounds();
        return (
          a.x < b.x + b.width &&
          a.x + a.width > b.x &&
          a.y < b.y + b.height &&
          a.y + a.height > b.y
        );
      });
    }

    drawGround() {
      // Ground base
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(0, this.groundY, this.width, this.groundHeight);

      // Moving stripes to imply side-scrolling motion
      ctx.fillStyle = '#4d7c0f';
      const stripeWidth = 48;
      const offset = this.groundOffset % stripeWidth;
      for (let x = -offset; x < this.width; x += stripeWidth) {
        ctx.fillRect(x, this.groundY + this.groundHeight * 0.45, stripeWidth * 0.5, this.groundHeight * 0.2);
      }
    }

    drawBackground() {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 0, this.width, this.groundY);

      // Decorative clouds
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 3; i += 1) {
        const x = ((this.groundOffset * 0.2 + i * 220) % (this.width + 160)) - 80;
        const y = 60 + i * 35;
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, Math.PI * 2);
        ctx.arc(x + 25, y + 5, 18, 0, Math.PI * 2);
        ctx.arc(x - 22, y + 8, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    draw() {
      ctx.clearRect(0, 0, this.width, this.height);
      this.drawBackground();
      this.drawGround();
      this.player.draw(ctx);
      this.obstacles.forEach((obs) => obs.draw(ctx));
    }

    drawIdleScreen() {
      ctx.clearRect(0, 0, this.width, this.height);
      this.drawBackground();
      this.drawGround();
      this.player.draw(ctx);
    }

    loop(timestamp) {
      if (!this.running) {
        return;
      }

      const deltaTime = Math.min(40, timestamp - this.lastTime);
      this.lastTime = timestamp;

      this.update(deltaTime);
      this.draw();

      if (this.running) {
        requestAnimationFrame((time) => this.loop(time));
      }
    }
  }

  const game = new Game();

  startBtn.addEventListener('click', () => game.start());
  restartBtn.addEventListener('click', () => game.start());
})();

/**
 * WRONG BUTTON — Complete Game Engine
 * Early-2000s Newgrounds / Flash Retro Browser Game
 */

// Official 30-Step Secret Sequence (Button IDs 1 to 6)
const SECRET_SEQUENCE = [
  1, 3, 4, 3, 4, 1, 5, 1, 2, 6,
  5, 2, 1, 3, 4, 3, 4, 1, 5, 2,
  2, 1, 3, 4, 3, 4, 1, 5, 1, 6
];

// Game State Definitions
const GameState = {
  PLAYING: 'PLAYING',
  ANIMATING: 'ANIMATING',
  EXPLODING: 'EXPLODING',
  COMPLETED: 'COMPLETED'
};

class WrongButtonGame {
  constructor() {
    this.currentStep = 0;
    this.state = GameState.PLAYING;
    this.isLocked = false;
    this.isMuted = false;

    // DOM Elements
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.counterEl = document.getElementById('progress-counter');
    this.completionOverlay = document.getElementById('completion-overlay');
    this.playAgainBtn = document.getElementById('play-again-btn');
    this.muteBtn = document.getElementById('mute-toggle-btn');
    this.fsBtn = document.getElementById('fullscreen-btn');
    this.buttons = document.querySelectorAll('.flash-btn');

    // Stickman World Settings
    this.stickman = {
      x: 0,
      y: 0,
      defaultX: 0,
      groundY: 0,
      stepDistance: 38,
      facing: 1, // 1 = right, -1 = left
      pose: 'idle',
      animTime: 0,
      animDuration: 0
    };

    // Particles & Explosion debris
    this.debris = [];
    this.smokePuffs = [];
    this.bloodDrops = [];
    this.blastWave = null;
    this.respawnPuff = null;

    // Audio Engine
    this.audioCtx = null;

    this.init();
  }

  init() {
    this.setupCanvas();
    window.addEventListener('resize', () => this.setupCanvas());
    
    // Prevent double-tap zoom on buttons
    document.addEventListener('touchstart', (e) => {
      if (e.target.closest('.flash-btn, .flash-bar-btn, .play-again-btn')) {
        // Allow tap
      }
    }, { passive: false });

    // Attach Button Listeners
    this.buttons.forEach((btn) => {
      const btnId = parseInt(btn.dataset.id, 10);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.handleButtonPress(btnId);
      });
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        btn.classList.add('active-pressed');
      }, { passive: false });
      btn.addEventListener('touchend', (e) => {
        btn.classList.remove('active-pressed');
        this.handleButtonPress(btnId);
      });
    });

    // Play Again button
    this.playAgainBtn.addEventListener('click', () => this.resetGame());

    // Mute button
    this.muteBtn.addEventListener('click', () => this.toggleMute());

    // Fullscreen button
    if (this.fsBtn) {
      this.fsBtn.addEventListener('click', () => this.toggleFullscreen());
      const handleFsChange = () => this.updateFullscreenButton();
      ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach((ev) => {
        document.addEventListener(ev, handleFsChange);
      });
    }

    // Switch to Landscape button on portrait overlay
    const switchLandscapeBtn = document.getElementById('switch-landscape-btn');
    if (switchLandscapeBtn) {
      switchLandscapeBtn.addEventListener('click', async () => {
        try {
          if (document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen();
          }
          if (screen.orientation && screen.orientation.lock) {
            await screen.orientation.lock('landscape');
          }
        } catch (err) {
          console.log('Orientation lock note:', err);
        }
      });
    }

    // Audio Context Initializer on first gesture
    const unlockAudio = () => {
      this.initAudio();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
    window.addEventListener('click', unlockAudio);
    window.addEventListener('touchstart', unlockAudio);

    // Start Game Loop
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  setupCanvas() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.resetTransform();
    this.ctx.scale(dpr, dpr);

    this.stageWidth = rect.width;
    this.stageHeight = rect.height;

    this.stickman.groundY = this.stageHeight - 45;
    this.stickman.defaultX = this.stageWidth / 2;

    if (this.stickman.x === 0 || this.state === GameState.PLAYING && this.currentStep === 0) {
      this.stickman.x = this.stickman.defaultX;
    }
    this.stickman.y = this.stickman.groundY;
  }

  /* ================= AUDIO SYNTHESIZER ================= */
  initAudio() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.muteBtn.textContent = this.isMuted ? 'UNMUTE' : 'MUTE';
  }

  updateFullscreenButton() {
    if (!this.fsBtn) return;
    const isFs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
    this.fsBtn.textContent = isFs ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
  }

  toggleFullscreen() {
    const doc = document;
    const docEl = document.documentElement;
    const isFs = doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement || doc.msFullscreenElement;

    if (!isFs) {
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      } else if (docEl.mozRequestFullScreen) {
        docEl.mozRequestFullScreen();
      } else if (docEl.msRequestFullscreen) {
        docEl.msRequestFullscreen();
      }
    } else {
      if (doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else if (doc.mozCancelFullScreen) {
        doc.mozCancelFullScreen();
      } else if (doc.msExitFullscreen) {
        doc.msExitFullscreen();
      }
    }
  }

  playJumpSound() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.28);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch (e) {}
  }

  playDabSound() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';

      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.linearRampToValueAtTime(540, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.24);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch (e) {}
  }

  playStepSound() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';

      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch (e) {}
  }

  playSaluteSound() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';

      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.05);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch (e) {}
  }

  // CRITICAL REQUIREMENT: Both correct Button 6 and wrong clicks use this EXACT same blast sound!
  playBlastSound() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // 1. Punchy low sine boom
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(160, now);
      subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.45);

      subGain.gain.setValueAtTime(0.6, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.5);

      // 2. Filtered noise explosion burst
      const bufferSize = ctx.sampleRate * 0.55;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(90, now + 0.5);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.55, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      whiteNoise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      whiteNoise.start(now);
      whiteNoise.stop(now + 0.55);
    } catch (e) {}
  }

  playRespawnPopSound() {
    if (this.isMuted || !this.audioCtx) return;
    try {
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';

      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(450, now);
      osc.frequency.exponentialRampToValueAtTime(1100, now + 0.08);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {}
  }

  /* ================= INPUT HANDLING & SEQUENCE LOGIC ================= */
  handleButtonPress(buttonId) {
    this.initAudio();

    // Prevent multiple inputs during animation or after completion
    if (this.isLocked || this.state !== GameState.PLAYING) {
      return;
    }

    this.isLocked = true;
    this.setButtonsDisabled(true);

    const expectedButtonId = SECRET_SEQUENCE[this.currentStep];
    const isCorrect = (buttonId === expectedButtonId);

    if (isCorrect) {
      // Correct button selected!
      if (buttonId === 6) {
        // SITUATION A: Correct Button 6 (at Step 10 or Step 30)
        // Central joke: Explodes identical to a failure, but increments counter & continues!
        this.triggerExplosion(() => {
          this.currentStep++;
          this.updateCounterUI();

          if (this.currentStep === 30) {
            // Victory! Step 30 reached!
            this.state = GameState.COMPLETED;
            this.showCompletionScreen();
          } else {
            // Step 10: Respawn stickman at center, counter now shows 10/30, continue!
            this.respawnStickman();
            this.state = GameState.PLAYING;
            this.isLocked = false;
            this.setButtonsDisabled(false);
          }
        });
      } else {
        // Button 1 (Jump), 2 (Dab), 3 (Left), 4 (Right), 5 (Salute)
        this.executeNormalAction(buttonId, () => {
          this.currentStep++;
          this.updateCounterUI();
          this.state = GameState.PLAYING;
          this.isLocked = false;
          this.setButtonsDisabled(false);
        });
      }
    } else {
      // SITUATION B: Incorrect button selected!
      // Immediately triggers identical explosion, resets progress to 0/30, immediate restart!
      this.triggerExplosion(() => {
        // Reset sequence
        this.currentStep = 0;
        this.updateCounterUI();
        this.respawnStickman();

        this.state = GameState.PLAYING;
        this.isLocked = false;
        this.setButtonsDisabled(false);
      });
    }
  }

  setButtonsDisabled(disabled) {
    this.buttons.forEach((btn) => {
      if (disabled) {
        btn.classList.add('disabled');
      } else {
        btn.classList.remove('disabled');
      }
    });
  }

  updateCounterUI() {
    this.counterEl.textContent = `${this.currentStep}/30`;
  }

  executeNormalAction(buttonId, onComplete) {
    this.state = GameState.ANIMATING;
    this.stickman.animTime = 0;

    switch (buttonId) {
      case 1: // JUMP
        this.playJumpSound();
        this.stickman.pose = 'jump';
        this.stickman.animDuration = 480; // ms
        break;

      case 2: // DAB
        this.playDabSound();
        this.stickman.pose = 'dab';
        this.stickman.animDuration = 440; // ms
        break;

      case 3: // MOVE LEFT (discrete foot step)
        this.playStepSound();
        this.stickman.facing = -1;
        this.stickman.pose = 'move_left';
        this.stickman.animDuration = 220; // ms
        this.stickman.x = Math.max(50, this.stickman.x - this.stickman.stepDistance);
        break;

      case 4: // MOVE RIGHT (discrete foot step)
        this.playStepSound();
        this.stickman.facing = 1;
        this.stickman.pose = 'move_right';
        this.stickman.animDuration = 220; // ms
        this.stickman.x = Math.min(this.stageWidth - 50, this.stickman.x + this.stickman.stepDistance);
        break;

      case 5: // SALUTE
        this.playSaluteSound();
        this.stickman.pose = 'salute';
        this.stickman.animDuration = 420; // ms
        break;
    }

    setTimeout(() => {
      this.stickman.pose = 'idle';
      this.stickman.animTime = 0;
      onComplete();
    }, this.stickman.animDuration);
  }

  /* ================= EXPLOSION & RESPAWN MECHANIC ================= */
  triggerExplosion(onComplete) {
    this.state = GameState.EXPLODING;
    this.playBlastSound();

    const originX = this.stickman.x;
    const originY = this.stickman.groundY;

    // Expand cartoon blast flash
    this.blastWave = {
      x: originX,
      y: originY - 35,
      radius: 12,
      maxRadius: 75,
      alpha: 1.0,
      spikes: 12
    };

    // Detach stickman into 6 cartoon flying limbs
    this.debris = [
      // 1. Head with cartoon X eyes
      { type: 'head', x: originX, y: originY - 60, vx: (Math.random() - 0.5) * 6, vy: -7 - Math.random() * 3, rot: 0, vrot: 0.18, size: 12 },
      // 2. Torso
      { type: 'torso', x: originX, y: originY - 35, vx: (Math.random() - 0.5) * 4, vy: -6 - Math.random() * 2, rot: 0, vrot: -0.15, len: 26 },
      // 3. Left arm
      { type: 'arm', x: originX - 5, y: originY - 45, vx: -4 - Math.random() * 3, vy: -5 - Math.random() * 3, rot: 0, vrot: -0.22, len: 18 },
      // 4. Right arm
      { type: 'arm', x: originX + 5, y: originY - 45, vx: 4 + Math.random() * 3, vy: -5 - Math.random() * 3, rot: 0, vrot: 0.22, len: 18 },
      // 5. Left leg
      { type: 'leg', x: originX - 4, y: originY - 15, vx: -3 - Math.random() * 3, vy: -4 - Math.random() * 2, rot: 0, vrot: -0.12, len: 22 },
      // 6. Right leg
      { type: 'leg', x: originX + 4, y: originY - 15, vx: 3 + Math.random() * 3, vy: -4 - Math.random() * 2, rot: 0, vrot: 0.12, len: 22 }
    ];

    // Flying cartoon blood splatter dots
    this.bloodDrops = [];
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8;
      this.bloodDrops.push({
        x: originX,
        y: originY - 35,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: 2.5 + Math.random() * 3.5,
        alpha: 1.0
      });
    }

    // Comic smoke puffs
    this.smokePuffs = [];
    for (let i = 0; i < 6; i++) {
      this.smokePuffs.push({
        x: originX + (Math.random() - 0.5) * 30,
        y: originY - 35 + (Math.random() - 0.5) * 30,
        radius: 10 + Math.random() * 14,
        maxRadius: 28 + Math.random() * 16,
        alpha: 0.9,
        growth: 0.6 + Math.random() * 0.5
      });
    }

    // Explosion animation duration: 800ms
    setTimeout(() => {
      this.debris = [];
      this.bloodDrops = [];
      this.smokePuffs = [];
      this.blastWave = null;
      onComplete();
    }, 820);
  }

  respawnStickman() {
    this.stickman.x = this.stickman.defaultX;
    this.stickman.y = this.stickman.groundY;
    this.stickman.facing = 1;
    this.stickman.pose = 'idle';

    this.playRespawnPopSound();

    // Respawn cartoon smoke puff
    this.respawnPuff = {
      x: this.stickman.x,
      y: this.stickman.groundY - 30,
      radius: 6,
      maxRadius: 36,
      alpha: 1.0
    };
  }

  showCompletionScreen() {
    this.completionOverlay.classList.add('show');
  }

  resetGame() {
    this.completionOverlay.classList.remove('show');
    this.currentStep = 0;
    this.updateCounterUI();
    this.respawnStickman();
    this.state = GameState.PLAYING;
    this.isLocked = false;
    this.setButtonsDisabled(false);
  }

  /* ================= GAME LOOP & RENDERING ================= */
  gameLoop(currentTime) {
    const dt = Math.min(32, currentTime - this.lastTime);
    this.lastTime = currentTime;

    this.update(dt);
    this.render();

    requestAnimationFrame((t) => this.gameLoop(t));
  }

  update(dt) {
    // Update stickman action animation time
    if (this.state === GameState.ANIMATING) {
      this.stickman.animTime += dt;
    }

    // Update debris physics during explosion
    if (this.state === GameState.EXPLODING) {
      const gravity = 0.35;
      const floor = this.stickman.groundY;

      // Blast wave shockwave expansion
      if (this.blastWave) {
        this.blastWave.radius += (this.blastWave.maxRadius - this.blastWave.radius) * 0.18;
        this.blastWave.alpha -= 0.04;
        if (this.blastWave.alpha <= 0) this.blastWave = null;
      }

      // Flying body parts
      this.debris.forEach((part) => {
        part.x += part.vx;
        part.y += part.vy;
        part.vy += gravity;
        part.rot += part.vrot;

        // Bounce on floor
        if (part.y >= floor) {
          part.y = floor;
          part.vy = -part.vy * 0.35;
          part.vx *= 0.65;
          part.vrot *= 0.6;
        }
      });

      // Blood drops
      this.bloodDrops.forEach((b) => {
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.28;
        b.alpha -= 0.015;
        if (b.y >= floor + 5) {
          b.y = floor + 5;
          b.vx = 0;
          b.vy = 0;
        }
      });

      // Smoke puffs
      this.smokePuffs.forEach((puff) => {
        puff.radius += puff.growth;
        puff.y -= 0.3;
        puff.alpha -= 0.02;
      });
    }

    // Respawn puff expansion
    if (this.respawnPuff) {
      this.respawnPuff.radius += 2.2;
      this.respawnPuff.alpha -= 0.06;
      if (this.respawnPuff.alpha <= 0) {
        this.respawnPuff = null;
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.stageWidth;
    const h = this.stageHeight;

    ctx.clearRect(0, 0, w, h);

    // Draw Floor Line (Crude Flash style ground)
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, this.stickman.groundY + 2);
    ctx.lineTo(w, this.stickman.groundY + 2);
    ctx.stroke();

    // Subtle hatch lines under floor for 2000s Flash look
    ctx.strokeStyle = '#8a8570';
    ctx.lineWidth = 1.5;
    for (let x = 10; x < w; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, this.stickman.groundY + 6);
      ctx.lineTo(x - 8, this.stickman.groundY + 16);
      ctx.stroke();
    }

    // If not exploding, draw Stickman character
    if (this.state !== GameState.EXPLODING) {
      this.drawStickman();
    }

    // If exploding, draw explosion wave, limbs, smoke, and blood
    if (this.state === GameState.EXPLODING) {
      this.drawExplosion();
    }

    // Draw respawn puff
    if (this.respawnPuff) {
      ctx.save();
      ctx.strokeStyle = `rgba(100, 100, 100, ${this.respawnPuff.alpha})`;
      ctx.fillStyle = `rgba(255, 255, 255, ${this.respawnPuff.alpha * 0.7})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.respawnPuff.x, this.respawnPuff.y, this.respawnPuff.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawStickman() {
    const ctx = this.ctx;
    const s = this.stickman;
    const x = s.x;
    const groundY = s.groundY;
    const pose = s.pose;
    const pTime = s.animTime;
    const pDur = s.animDuration || 1;
    const progress = Math.min(1, pTime / pDur);

    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (pose === 'idle') {
      // Idle pose: slight comedic stance with stickman face
      const headY = groundY - 60;
      const hipY = groundY - 24;

      // Head
      ctx.beginPath();
      ctx.arc(x, headY, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Eyes
      ctx.fillRect(x + 2, headY - 2, 2, 3);
      ctx.fillRect(x + 6, headY - 2, 2, 3);

      // Torso
      ctx.beginPath();
      ctx.moveTo(x, headY + 11);
      ctx.lineTo(x, hipY);
      ctx.stroke();

      // Arms (resting casually)
      ctx.beginPath();
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x - 12, headY + 32);
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x + 12, headY + 32);
      ctx.stroke();

      // Legs
      ctx.beginPath();
      ctx.moveTo(x, hipY);
      ctx.lineTo(x - 10, groundY);
      ctx.moveTo(x, hipY);
      ctx.lineTo(x + 10, groundY);
      ctx.stroke();

    } else if (pose === 'jump') {
      // Exaggerated Mario-Style Jump Pose!
      // Vertical parabolic curve: jumps up high and lands back
      const jumpHeight = Math.sin(progress * Math.PI) * 85;
      const curY = groundY - jumpHeight;
      const headY = curY - 58;
      const hipY = curY - 22;

      // Head (tilted back slightly)
      ctx.beginPath();
      ctx.arc(x, headY, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Confident jump eye & smile
      ctx.fillRect(x + 3, headY - 3, 2.5, 3);
      ctx.beginPath();
      ctx.arc(x + 3, headY + 2, 4, 0, Math.PI);
      ctx.stroke();

      // Torso angled upward
      ctx.beginPath();
      ctx.moveTo(x, headY + 11);
      ctx.lineTo(x - 3, hipY);
      ctx.stroke();

      // Right arm: punching straight up Mario-style!
      ctx.beginPath();
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x + 10, headY + 2);
      ctx.lineTo(x + 14, headY - 14); // Raised fist!
      ctx.stroke();
      // Fist circle
      ctx.beginPath();
      ctx.arc(x + 15, headY - 15, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Left arm: angled down and back
      ctx.beginPath();
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x - 16, headY + 28);
      ctx.stroke();

      // Legs: Front knee bent upward (Mario pose), back leg extended back
      ctx.beginPath();
      // Bent front leg
      ctx.moveTo(x - 3, hipY);
      ctx.lineTo(x + 14, hipY + 4);
      ctx.lineTo(x + 12, hipY + 18);
      // Extended back leg
      ctx.moveTo(x - 3, hipY);
      ctx.lineTo(x - 14, hipY + 16);
      ctx.lineTo(x - 18, hipY + 26);
      ctx.stroke();

    } else if (pose === 'dab') {
      // Comedic Dab Pose!
      const headY = groundY - 56;
      const hipY = groundY - 24;

      // Head tilted into bent elbow (towards left)
      ctx.beginPath();
      ctx.arc(x - 4, headY + 2, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Eyes closed into crook of arm
      ctx.beginPath();
      ctx.moveTo(x - 8, headY + 1);
      ctx.lineTo(x - 4, headY + 3);
      ctx.stroke();

      // Torso leaning slightly
      ctx.beginPath();
      ctx.moveTo(x - 2, headY + 13);
      ctx.lineTo(x, hipY);
      ctx.stroke();

      // Left Arm: Bent across face/forehead
      ctx.beginPath();
      ctx.moveTo(x - 2, headY + 18);
      ctx.lineTo(x - 18, headY + 6);
      ctx.lineTo(x - 6, headY + 2);
      ctx.stroke();

      // Right Arm: Stretched straight up diagonally (dab angle ~45 deg)
      ctx.beginPath();
      ctx.moveTo(x - 2, headY + 18);
      ctx.lineTo(x + 28, headY - 12);
      ctx.stroke();

      // Wide dab stance legs
      ctx.beginPath();
      ctx.moveTo(x, hipY);
      ctx.lineTo(x - 16, groundY);
      ctx.moveTo(x, hipY);
      ctx.lineTo(x + 16, groundY);
      ctx.stroke();

    } else if (pose === 'move_left' || pose === 'move_right') {
      // Walking / discrete step animation
      const dir = pose === 'move_left' ? -1 : 1;
      const legCycle = Math.sin(progress * Math.PI * 2);
      const headY = groundY - 60 - Math.abs(legCycle) * 4;
      const hipY = groundY - 24;

      // Head
      ctx.beginPath();
      ctx.arc(x, headY, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Eye looking in direction
      ctx.fillRect(x + dir * 4, headY - 2, 2.5, 3);

      // Leaning torso
      ctx.beginPath();
      ctx.moveTo(x, headY + 11);
      ctx.lineTo(x - dir * 3, hipY);
      ctx.stroke();

      // Swinging arms
      ctx.beginPath();
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x + dir * 14 * legCycle, headY + 30);
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x - dir * 14 * legCycle, headY + 30);
      ctx.stroke();

      // Stepping legs
      ctx.beginPath();
      ctx.moveTo(x - dir * 3, hipY);
      ctx.lineTo(x + dir * 16 * legCycle, groundY);
      ctx.moveTo(x - dir * 3, hipY);
      ctx.lineTo(x - dir * 16 * legCycle, groundY);
      ctx.stroke();

    } else if (pose === 'salute') {
      // Crisp Cartoon Military Salute
      const headY = groundY - 62;
      const hipY = groundY - 24;

      // Head standing tall
      ctx.beginPath();
      ctx.arc(x, headY, 11, 0, Math.PI * 2);
      ctx.stroke();

      // Serious eyes
      ctx.fillRect(x + 2, headY - 3, 2.5, 2.5);
      ctx.fillRect(x + 6, headY - 3, 2.5, 2.5);

      // Rigid upright torso (puffed chest)
      ctx.beginPath();
      ctx.moveTo(x, headY + 11);
      ctx.lineTo(x, hipY);
      ctx.stroke();

      // Left Arm: Rigid at side
      ctx.beginPath();
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x - 8, headY + 36);
      ctx.stroke();

      // Right Arm: Exaggerated sharp salute to forehead!
      ctx.beginPath();
      ctx.moveTo(x, headY + 18);
      ctx.lineTo(x + 18, headY + 14); // elbow out
      ctx.lineTo(x + 8, headY - 2);   // hand at temple
      ctx.stroke();

      // Flat hand line
      ctx.beginPath();
      ctx.moveTo(x + 6, headY - 4);
      ctx.lineTo(x + 12, headY - 1);
      ctx.stroke();

      // Straight legs at attention
      ctx.beginPath();
      ctx.moveTo(x, hipY);
      ctx.lineTo(x - 5, groundY);
      ctx.moveTo(x, hipY);
      ctx.lineTo(x + 5, groundY);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawExplosion() {
    const ctx = this.ctx;

    ctx.save();

    // 1. Spiky cartoon burst flash
    if (this.blastWave) {
      const bw = this.blastWave;
      ctx.save();
      ctx.fillStyle = `rgba(255, 220, 0, ${bw.alpha})`;
      ctx.strokeStyle = `rgba(230, 40, 0, ${bw.alpha})`;
      ctx.lineWidth = 4;
      ctx.beginPath();

      const spikes = bw.spikes;
      const outerR = bw.radius;
      const innerR = bw.radius * 0.52;
      for (let i = 0; i < spikes * 2; i++) {
        const r = (i % 2 === 0) ? outerR : innerR;
        const a = (i * Math.PI) / spikes;
        const px = bw.x + Math.cos(a) * r;
        const py = bw.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. Cartoon smoke puffs
    this.smokePuffs.forEach((p) => {
      ctx.save();
      ctx.fillStyle = `rgba(180, 180, 180, ${p.alpha})`;
      ctx.strokeStyle = `rgba(50, 50, 50, ${p.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // 3. Blood drops (stylized cartoon red splatter)
    this.bloodDrops.forEach((b) => {
      ctx.save();
      ctx.fillStyle = `rgba(210, 20, 20, ${b.alpha})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 4. Flying Stickman Body Parts
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';

    this.debris.forEach((part) => {
      ctx.save();
      ctx.translate(part.x, part.y);
      ctx.rotate(part.rot);

      if (part.type === 'head') {
        // Flying Head with X eyes
        ctx.beginPath();
        ctx.arc(0, 0, part.size, 0, Math.PI * 2);
        ctx.stroke();

        // X eyes
        ctx.lineWidth = 2;
        // Left eye X
        ctx.beginPath();
        ctx.moveTo(-5, -4); ctx.lineTo(-1, 0);
        ctx.moveTo(-1, -4); ctx.lineTo(-5, 0);
        ctx.stroke();
        // Right eye X
        ctx.beginPath();
        ctx.moveTo(1, -4); ctx.lineTo(5, 0);
        ctx.moveTo(5, -4); ctx.lineTo(1, 0);
        ctx.stroke();
        // Agaped open mouth
        ctx.beginPath();
        ctx.arc(0, 4, 3, 0, Math.PI);
        ctx.stroke();

      } else if (part.type === 'torso') {
        ctx.beginPath();
        ctx.moveTo(0, -part.len / 2);
        ctx.lineTo(0, part.len / 2);
        ctx.stroke();

      } else if (part.type === 'arm' || part.type === 'leg') {
        ctx.beginPath();
        ctx.moveTo(0, -part.len / 2);
        ctx.lineTo(0, part.len / 2);
        ctx.stroke();
      }

      ctx.restore();
    });

    ctx.restore();
  }
}

// Instantiate game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
  window.wrongButtonGame = new WrongButtonGame();
});

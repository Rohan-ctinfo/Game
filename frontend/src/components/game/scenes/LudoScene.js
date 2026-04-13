import { Scene } from 'phaser';

const BOARD_SIZE = 600;
const CELL = BOARD_SIZE / 15;

const COLOR_HEX = {
  RED: 0xe53935,
  GREEN: 0x43a047,
  YELLOW: 0xfdd835,
  BLUE: 0x1e88e5
};

const COLOR_STR = {
  RED: '#e53935',
  GREEN: '#43a047',
  YELLOW: '#fdd835',
  BLUE: '#1e88e5'
};

const SAFE_ABS = [0, 8, 13, 21, 26, 34, 39, 47];

const PATH_CELLS = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0], [6, 0]
];

const HOME_CELLS = {
  RED: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  GREEN: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  YELLOW: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  BLUE: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]]
};

const BASE_SLOTS = {
  RED: [[2, 2], [4, 2], [2, 4], [4, 4]],
  GREEN: [[10, 2], [12, 2], [10, 4], [12, 4]],
  BLUE: [[2, 10], [4, 10], [2, 12], [4, 12]],
  YELLOW: [[10, 10], [12, 10], [10, 12], [12, 12]]
};

function centerPoint(col, row) {
  return { x: (col + 0.5) * CELL, y: (row + 0.5) * CELL };
}

function visualPathIndex(absPos) {
  return (52 - (absPos % 52)) % 52;
}

function tokenTarget(player, token) {
  const p = token.progress;
  if (p === -1) {
    const [c, r] = (BASE_SLOTS[player.color] || BASE_SLOTS.RED)[token.tokenId] || [2, 2];
    return centerPoint(c, r);
  }
  if (p === 99) return centerPoint(7, 7);
  if (p >= 52) {
    const idx = Math.max(0, Math.min(5, p - 52));
    const [c, r] = (HOME_CELLS[player.color] || HOME_CELLS.RED)[idx];
    return centerPoint(c, r);
  }
  const abs = (player.startIndex + p) % 52;
  const [c, r] = PATH_CELLS[visualPathIndex(abs)] || [7, 7];
  return centerPoint(c, r);
}

export default class LudoScene extends Scene {
  constructor() {
    super({ key: 'LudoScene' });
    this.tokenSprites = {};
    this.glowSprites = {};
    this.safeMarkers = [];
    this.prevMovableKeys = new Set();
    this.diceText = null;
    this.diceBox = null;
    this.particles = null;
  }

  init(data) {
    this.externalCallbacks = data.callbacks || {};
    this.storeRef = data.storeRef || null;
  }

  create() {
    this.drawBoard();
    this.drawSafeMarkers();
    this.drawCenterTriangles();
    this.createDiceDisplay();

    this.time.addEvent({
      delay: 60,
      loop: true,
      callback: () => this.syncFromStore()
    });
  }

  drawBoard() {
    const gfx = this.add.graphics();

    // White grid background
    gfx.fillStyle(0xffffff, 1);
    gfx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // Grid lines
    gfx.lineStyle(0.8, 0x111111, 1);
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        gfx.strokeRect(c * CELL, r * CELL, CELL, CELL);
      }
    }

    // Home bases
    const bases = [
      { x: 0, y: 0, color: COLOR_HEX.RED },
      { x: 9 * CELL, y: 0, color: COLOR_HEX.GREEN },
      { x: 0, y: 9 * CELL, color: COLOR_HEX.BLUE },
      { x: 9 * CELL, y: 9 * CELL, color: COLOR_HEX.YELLOW }
    ];

    for (const base of bases) {
      gfx.fillStyle(base.color, 1);
      gfx.fillRect(base.x, base.y, 6 * CELL, 6 * CELL);

      // White inner box for tokens
      gfx.fillStyle(0xffffff, 1);
      gfx.lineStyle(0.8, 0x111111, 1);
      gfx.fillRect(base.x + CELL, base.y + CELL, 4 * CELL, 4 * CELL);
      gfx.strokeRect(base.x + CELL, base.y + CELL, 4 * CELL, 4 * CELL);
    }

    // Colored paths
    const colorPaths = [
      ...[[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]].map(([c, r]) => ({ c, r, color: COLOR_HEX.RED })),
      ...[[9, 7], [10, 7], [11, 7], [12, 7], [13, 7]].map(([c, r]) => ({ c, r, color: COLOR_HEX.GREEN })),
      ...[[7, 9], [7, 10], [7, 11], [7, 12], [7, 13]].map(([c, r]) => ({ c, r, color: COLOR_HEX.YELLOW })),
      ...[[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]].map(([c, r]) => ({ c, r, color: COLOR_HEX.BLUE }))
    ];

    for (const cell of colorPaths) {
      gfx.fillStyle(cell.color, 1);
      gfx.fillRect(cell.c * CELL, cell.r * CELL, CELL, CELL);
      gfx.lineStyle(0.8, 0x111111, 1);
      gfx.strokeRect(cell.c * CELL, cell.r * CELL, CELL, CELL);
    }
  }

  drawCenterTriangles() {
    const gfx = this.add.graphics();
    const cx = 7.5 * CELL;
    const cy = 7.5 * CELL;
    const left = 6 * CELL;
    const right = 9 * CELL;
    const top = 6 * CELL;
    const bottom = 9 * CELL;

    // Red triangle (top)
    gfx.fillStyle(COLOR_HEX.RED, 1);
    gfx.fillTriangle(left, top, right, top, cx, cy);

    // Green triangle (right)
    gfx.fillStyle(COLOR_HEX.GREEN, 1);
    gfx.fillTriangle(right, top, right, bottom, cx, cy);

    // Yellow triangle (bottom)
    gfx.fillStyle(COLOR_HEX.YELLOW, 1);
    gfx.fillTriangle(left, bottom, right, bottom, cx, cy);

    // Blue triangle (left)
    gfx.fillStyle(COLOR_HEX.BLUE, 1);
    gfx.fillTriangle(left, top, left, bottom, cx, cy);
  }

  drawSafeMarkers() {
    for (const abs of SAFE_ABS) {
      const [c, r] = PATH_CELLS[visualPathIndex(abs)] || [7, 7];
      const p = centerPoint(c, r);

      // Draw star shape for safe zone
      const star = this.add.graphics();
      this.drawStar(star, p.x, p.y, 5, CELL * 0.32, CELL * 0.16, 0x111111);
      this.safeMarkers.push(star);
    }
  }

  drawStar(graphics, cx, cy, points, outerR, innerR, color) {
    graphics.fillStyle(color, 0.85);
    graphics.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (Math.PI * i) / points - Math.PI / 2;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      if (i === 0) graphics.moveTo(x, y);
      else graphics.lineTo(x, y);
    }
    graphics.closePath();
    graphics.fillPath();
  }

  createDiceDisplay() {
    const diceX = BOARD_SIZE + 20;
    const diceY = 30;

    // Dice background
    this.diceBox = this.add.graphics();
    this.diceBox.fillStyle(0xffffff, 1);
    this.diceBox.lineStyle(2, 0xcbd5e1, 1);
    this.diceBox.fillRoundedRect(diceX, diceY, 56, 56, 10);
    this.diceBox.strokeRoundedRect(diceX, diceY, 56, 56, 10);

    this.diceText = this.add.text(diceX + 28, diceY + 28, '-', {
      fontSize: '28px',
      fontFamily: 'Trebuchet MS, sans-serif',
      fontStyle: 'bold',
      color: '#1c1d22',
      align: 'center'
    }).setOrigin(0.5);
  }

  syncFromStore() {
    if (!this.storeRef) return;
    const state = this.storeRef();
    if (!state) return;

    const { ludoPlayers, movableTokenIds, diceValue, myUserId, canSelectTokens } = state;

    // Update dice display
    if (this.diceText) {
      this.diceText.setText(diceValue > 0 ? String(diceValue) : '-');
    }

    // Animate dice box on new roll
    if (diceValue > 0 && this.diceBox && !this._lastDiceAnimated) {
      this._lastDiceAnimated = diceValue;
      this.tweens.add({
        targets: this.diceBox,
        scaleX: 1.15,
        scaleY: 1.15,
        duration: 120,
        yoyo: true,
        ease: 'Quad.easeOut'
      });
    }
    if (diceValue === 0) {
      this._lastDiceAnimated = 0;
    }

    // Track current movable keys for glow removal
    const currentMovableKeys = new Set();

    for (const player of ludoPlayers) {
      for (const token of player.tokens) {
        const key = `${player.userId}_${token.tokenId}`;
        const target = tokenTarget(player, token);
        const colorHex = COLOR_HEX[player.color] || 0x111827;
        const isMine = Number(player.userId) === Number(myUserId);
        const isMovable = canSelectTokens && isMine && movableTokenIds.includes(token.tokenId);

        if (isMovable) currentMovableKeys.add(key);

        if (!this.tokenSprites[key]) {
          this.createToken(key, target.x, target.y, colorHex, token.tokenId, isMovable);
        }

        this.updateToken(key, target, colorHex, token.tokenId, isMovable);
      }
    }

    // Remove glows for tokens that are no longer movable
    for (const prevKey of this.prevMovableKeys) {
      if (!currentMovableKeys.has(prevKey)) {
        this.removeGlow(prevKey);
      }
    }
    this.prevMovableKeys = currentMovableKeys;
  }

  createToken(key, x, y, colorHex, tokenId, isMovable) {
    const container = this.add.container(x, y);

    // Token circle
    const circle = this.add.graphics();
    circle.fillStyle(colorHex, 1);
    circle.lineStyle(2, 0xffffff, 1);
    circle.fillCircle(0, 0, 12);
    circle.strokeCircle(0, 0, 12);

    // Token number
    const text = this.add.text(0, 0, String(tokenId + 1), {
      fontSize: '11px',
      fontFamily: 'Trebuchet MS, sans-serif',
      fontStyle: 'bold',
      color: '#ffffff',
      align: 'center'
    }).setOrigin(0.5);

    container.add([circle, text]);
    container.setSize(30, 30);
    container.setInteractive();

    container.on('pointerover', () => {
      if (this.isTokenMovable(key)) {
        this.input.setDefaultCursor('pointer');
        this.tweens.add({
          targets: container,
          scaleX: 1.15,
          scaleY: 1.15,
          duration: 100,
          ease: 'Quad.easeOut'
        });
      }
    });

    container.on('pointerout', () => {
      this.input.setDefaultCursor('default');
      this.tweens.add({
        targets: container,
        scaleX: 1,
        scaleY: 1,
        duration: 100,
        ease: 'Quad.easeOut'
      });
    });

    container.on('pointerdown', () => {
      if (this.isTokenMovable(key) && this.externalCallbacks.onTokenClick) {
        this.externalCallbacks.onTokenClick(tokenId);

        // Click feedback animation
        this.tweens.add({
          targets: container,
          scaleX: 0.85,
          scaleY: 0.85,
          duration: 80,
          yoyo: true,
          ease: 'Quad.easeInOut'
        });
      }
    });

    this.tokenSprites[key] = {
      container,
      circle,
      text,
      currentX: x,
      currentY: y
    };
  }

  isTokenMovable(key) {
    return this.prevMovableKeys.has(key);
  }

  updateToken(key, target, colorHex, tokenId, isMovable) {
    const sprite = this.tokenSprites[key];
    if (!sprite) return;

    const { container } = sprite;
    const dx = Math.abs(container.x - target.x);
    const dy = Math.abs(container.y - target.y);

    // Animate movement with tweens if position changed significantly
    if (dx > 1 || dy > 1) {
      this.tweens.add({
        targets: container,
        x: target.x,
        y: target.y,
        duration: 320,
        ease: 'Quad.easeInOut',
        onComplete: () => {
          // Arrival bounce
          this.tweens.add({
            targets: container,
            scaleX: 1.2,
            scaleY: 1.2,
            duration: 100,
            yoyo: true,
            ease: 'Quad.easeOut'
          });
        }
      });
    }

    // Update glow for movable tokens
    if (isMovable) {
      this.addGlow(key, container, colorHex);
    } else {
      this.removeGlow(key);
    }

    // Redraw circle with correct styling
    sprite.circle.clear();
    if (isMovable) {
      sprite.circle.lineStyle(3, 0x111111, 0.85);
      sprite.circle.strokeCircle(0, 0, 18);
      sprite.circle.fillStyle(colorHex, 1);
      sprite.circle.lineStyle(3, 0x111111, 1);
      sprite.circle.fillCircle(0, 0, 14);
      sprite.circle.strokeCircle(0, 0, 14);
    } else {
      sprite.circle.fillStyle(colorHex, 1);
      sprite.circle.lineStyle(2, 0xffffff, 1);
      sprite.circle.fillCircle(0, 0, 12);
      sprite.circle.strokeCircle(0, 0, 12);
    }
  }

  addGlow(key, container, colorHex) {
    if (this.glowSprites[key]) return;

    const glow = this.add.graphics();
    this.glowSprites[key] = glow;

    // Pulsating glow ring
    this.tweens.add({
      targets: { val: 0 },
      val: 1,
      duration: 800,
      repeat: -1,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onUpdate: (tween) => {
        const v = tween.getValue();
        glow.clear();
        glow.lineStyle(2.5, colorHex, 0.3 + v * 0.5);
        glow.strokeCircle(container.x, container.y, 20 + v * 5);
      }
    });
  }

  removeGlow(key) {
    if (this.glowSprites[key]) {
      this.glowSprites[key].destroy();
      delete this.glowSprites[key];
    }
  }

  emitKillEffect(x, y, colorHex) {
    // Create particle burst at kill location
    const particles = [];
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;
      const particle = this.add.graphics();
      particle.fillStyle(colorHex, 1);
      particle.fillCircle(0, 0, 3);
      particle.setPosition(x, y);
      particles.push(particle);

      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * 30,
        y: y + Math.sin(angle) * 30,
        alpha: 0,
        duration: 500,
        ease: 'Quad.easeOut',
        onComplete: () => particle.destroy()
      });
    }
  }
}

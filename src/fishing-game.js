import * as THREE from 'three';
import { CATCH_DEFINITIONS, evaluateCatchRoll, rollCatchFaces } from './fishing-rules.js';

const MAX_BAITS = 5;
const SELECTION_SECONDS = 10;
const LINE_SEGMENTS = 18;
const CATCH_COLLISION_PROFILES = Object.freeze({
  1: { halfWidth: 0.13, halfHeight: 0.105 },
  2: { halfWidth: 0.1, halfHeight: 0.15 },
  3: { halfWidth: 0.125, halfHeight: 0.13 },
  4: { halfWidth: 0.1, halfHeight: 0.135 },
  5: { halfWidth: 0.13, halfHeight: 0.105 },
  6: { halfWidth: 0.14, halfHeight: 0.14 },
});

export function createFishingGame(options) {
  return new FishingGame(options);
}

class FishingGame {
  constructor({ app, platform, camera, renderer, fishingRod, boatFront, fisherBody, topY, debug }) {
    this.app = app;
    this.platform = platform;
    this.camera = camera;
    this.renderer = renderer;
    this.fishingRod = fishingRod;
    this.boatFront = boatFront;
    this.fisherBody = fisherBody;
    this.topY = topY;
    this.debug = debug;
    this.phase = 'idle';
    this.baits = MAX_BAITS;
    this.score = 0;
    this.lineProgress = 0;
    this.currentRoll = null;
    this.selectedGroups = new Set();
    this.timeouts = new Set();
    this.selectionInterval = 0;
    this.messageToken = 0;
    this.keptCatchMeshes = [];
    this.textureLoader = new THREE.TextureLoader();
    this.catchTextures = new Map();
    this.catchGeometry = new THREE.PlaneGeometry(0.48, 0.48, 1, 1);
    this.rodTipLocal = new THREE.Vector3(-1.78, 1.08, -0.06);
    this.rodTipWorld = new THREE.Vector3();
    this.surfaceTargetWorld = new THREE.Vector3();
    this.waterTargetWorld = new THREE.Vector3();
    this.lineEndWorld = new THREE.Vector3();
    this.catchTargetWorld = new THREE.Vector3();
    this.cargoLocal = new THREE.Vector3();
    this.cargoWorld = new THREE.Vector3();

    Object.values(CATCH_DEFINITIONS).forEach((definition) => {
      const texture = this.textureLoader.load(definition.asset);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      this.catchTextures.set(definition.face, texture);
    });

    this.createFishingLine();
    this.createInterface();
    this.bindEvents();
    this.updateHud();
    this.enterIdle();
  }

  createFishingLine() {
    const positions = new Float32Array(LINE_SEGMENTS * 3);
    this.lineGeometry = new THREE.BufferGeometry();
    this.lineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.line = new THREE.Line(
      this.lineGeometry,
      new THREE.LineBasicMaterial({
        color: 0xf6fbff,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        depthTest: false,
      })
    );
    this.line.visible = false;
    this.platform.add(this.line);

    const underwaterPositions = new Float32Array(LINE_SEGMENTS * 3);
    this.underwaterLineGeometry = new THREE.BufferGeometry();
    this.underwaterLineGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(underwaterPositions, 3)
    );
    this.underwaterLine = new THREE.Line(
      this.underwaterLineGeometry,
      new THREE.LineBasicMaterial({
        color: 0x91edff,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        depthTest: false,
      })
    );
    this.underwaterLine.visible = false;
    this.platform.add(this.underwaterLine);
  }

  createInterface() {
    this.root = document.createElement('section');
    this.root.className = `fishing-game${this.debug ? ' fishing-game--debug' : ''}`;
    this.root.setAttribute('aria-label', 'Jogo de pesca');
    this.root.innerHTML = `
      <div class="fishing-baits" aria-live="polite">
        <div class="fishing-hud-label">Iscas <strong data-fishing-bait-count>5/5</strong></div>
        <div class="fishing-bait-bars" data-fishing-bait-bars aria-hidden="true">
          ${Array.from({ length: MAX_BAITS }, () => '<span></span>').join('')}
        </div>
      </div>
      <div class="fishing-score" aria-live="polite">
        <span class="fishing-hud-label">Pontos</span>
        <strong data-fishing-score>000000</strong>
      </div>
      <div class="fishing-timer" data-fishing-timer hidden aria-live="assertive">
        <span>Tempo</span>
        <strong>10</strong>
      </div>
      <div class="fishing-message" data-fishing-message aria-live="assertive"></div>
      <button class="fishing-action" data-fishing-action type="button">
        <kbd>SPACE</kbd>
        <span>Lançar isca</span>
      </button>
      <div class="fishing-catches" data-fishing-catches></div>
    `;
    this.app.append(this.root);

    this.baitCountNode = this.root.querySelector('[data-fishing-bait-count]');
    this.baitBarsNode = this.root.querySelector('[data-fishing-bait-bars]');
    this.scoreNode = this.root.querySelector('[data-fishing-score]');
    this.timerNode = this.root.querySelector('[data-fishing-timer]');
    this.timerValueNode = this.timerNode.querySelector('strong');
    this.messageNode = this.root.querySelector('[data-fishing-message]');
    this.actionNode = this.root.querySelector('[data-fishing-action]');
    this.actionLabelNode = this.actionNode.querySelector('span');
    this.catchesNode = this.root.querySelector('[data-fishing-catches]');
  }

  bindEvents() {
    this.onKeyDown = (event) => {
      if (event.code !== 'Space' || event.repeat || this.isTypingTarget(event.target)) {
        return;
      }

      event.preventDefault();
      this.handleAction();
    };
    window.addEventListener('keydown', this.onKeyDown);
    this.actionNode.addEventListener('click', () => this.handleAction());
  }

  isTypingTarget(target) {
    return Boolean(
      target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"], .debug-panel')
    );
  }

  handleAction() {
    if (this.phase === 'idle') {
      this.castLine();
      return;
    }

    if (this.phase === 'ready') {
      this.pullLine();
      return;
    }

    if (this.phase === 'selecting' && this.selectedGroups.size > 0) {
      this.finishSelection();
    }
  }

  castLine() {
    if (this.baits <= 0) {
      return;
    }

    this.clearRoundElements();
    this.selectedGroups.clear();
    this.phase = 'casting';
    this.lineProgress = 0.02;
    this.hideAction();
    this.setMessage('Lançando a linha');

    this.setGameTimeout(() => {
      this.phase = 'waiting';
      this.setMessage('Aguardando uma fisgada');
      this.setGameTimeout(() => this.spawnCatches(), 700 + Math.random() * 700);
    }, 620);
  }

  spawnCatches() {
    if (this.phase !== 'waiting') {
      return;
    }

    this.phase = 'approaching';
    const faces = rollCatchFaces(this.baits);
    this.currentRoll = evaluateCatchRoll(faces);
    const hook = this.getProjectedWaterTarget();
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.currentRoll.items.forEach((item, index) => {
      const definition = CATCH_DEFINITIONS[item.face];
      const element = document.createElement('button');
      const comesFromRight = Math.random() > 0.5;
      const startX = comesFromRight ? width + 90 : -90;
      const startY = height * (0.64 + Math.random() * 0.3);
      const targetX = hook.x + (index - (this.currentRoll.items.length - 1) / 2) * 42;
      const targetY = hook.y + 72 + Math.sin(index * 1.9) * 26;

      element.type = 'button';
      element.className = 'fishing-catch';
      element.dataset.catchId = item.id;
      element.setAttribute('aria-label', definition.name);
      element.innerHTML = `<img src="${definition.asset}" alt="" draggable="false">`;
      element.querySelector('img').style.transform = comesFromRight ? 'scaleX(-1)' : 'scaleX(1)';
      element.style.transition = 'none';
      this.positionCatchElement(element, startX, startY, comesFromRight ? -10 : 10, 0.72);
      element.addEventListener('click', (event) => {
        event.stopPropagation();
        this.selectCatchGroup(item);
      });
      this.catchesNode.append(element);
      item.element = element;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          element.style.transition = '';
          element.classList.add('fishing-catch--swimming', 'fishing-catch--underwater');
          this.positionCatchElement(element, targetX, targetY, (index - 2) * 5, 0.98);
        });
      });
    });

    this.setMessage('Algo se aproximou');
    this.setGameTimeout(() => {
      if (this.phase !== 'approaching') {
        return;
      }

      this.phase = 'ready';
      this.setMessage('Fisgou!');
      this.showAction('Puxar');
    }, 1320);
  }

  pullLine() {
    if (this.phase !== 'ready' || !this.currentRoll) {
      return;
    }

    this.phase = 'pulling';
    this.hideAction();
    this.setMessage('Puxando');
    const hangingPoint = this.getProjectedLinePoint(0.5);

    this.currentRoll.items.forEach((item, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      item.element.classList.remove('fishing-catch--swimming', 'fishing-catch--underwater');
      item.element.classList.add('fishing-catch--hanging');
      this.positionCatchElement(
        item.element,
        hangingPoint.x + (column - 1) * 44,
        hangingPoint.y + row * 52 + Math.abs(column - 1) * 12,
        (column - 1) * 8,
        0.7
      );
    });

    this.setGameTimeout(() => this.scatterCatches(), 920);
  }

  scatterCatches() {
    if (this.phase !== 'pulling') {
      return;
    }

    this.phase = 'scattering';
    const positions = this.getScatterPositions(this.currentRoll.items.length);
    this.currentRoll.items.forEach((item, index) => {
      item.element.classList.remove('fishing-catch--hanging');
      item.element.classList.add('fishing-catch--scattering');
      this.positionCatchElement(
        item.element,
        positions[index].x,
        positions[index].y,
        (index % 2 === 0 ? -1 : 1) * (7 + index * 2),
        1
      );
    });
    this.setMessage('Observe as capturas');
    this.setGameTimeout(() => this.startSelection(), 620);
  }

  startSelection() {
    if (this.phase !== 'scattering') {
      return;
    }

    this.phase = 'selecting';
    this.currentRoll.items.forEach((item) => {
      item.element.classList.remove('fishing-catch--scattering');
      item.element.classList.add('fishing-catch--selectable');
      item.element.disabled = false;
    });

    if (this.currentRoll.groups.length === 0) {
      this.setMessage('Nenhuma captura pontua', 'muted');
      this.rejectRemainingCatches(3000, () => this.loseRun());
      return;
    }

    this.setMessage('Escolha o que pontua');
    this.timerNode.hidden = false;
    this.timerNode.classList.remove('fishing-timer--urgent');
    const deadline = Date.now() + SELECTION_SECONDS * 1000;

    const updateTimer = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      this.timerValueNode.textContent = String(seconds);
      this.timerNode.classList.toggle('fishing-timer--urgent', seconds <= 3);

      if (seconds === 0) {
        this.finishSelection();
      }
    };

    updateTimer();
    this.selectionInterval = window.setInterval(updateTimer, 100);
  }

  selectCatchGroup(item) {
    if (this.phase !== 'selecting') {
      return;
    }

    const group = this.currentRoll.groups.find((candidate) => candidate.id === item.groupId);
    if (!group) {
      item.element.classList.remove('fishing-catch--invalid');
      void item.element.offsetWidth;
      item.element.classList.add('fishing-catch--invalid');
      this.setMessage('Essa captura não pontua', 'muted', 900);
      return;
    }

    if (this.selectedGroups.has(group.id)) {
      return;
    }

    this.selectedGroups.add(group.id);
    this.score += group.score;
    this.baits = Math.max(0, this.baits - group.itemIds.length);
    this.updateHud();
    this.flashScore(group.score);
    this.setMessage(`+${group.score} pontos`, 'success', 900);

    group.itemIds.forEach((itemId, groupIndex) => {
      const selectedItem = this.currentRoll.items.find((candidate) => candidate.id === itemId);
      const target = this.getCargoScreenPoint(this.keptCatchMeshes.length + groupIndex);
      selectedItem.element.disabled = true;
      selectedItem.element.classList.remove('fishing-catch--selectable');
      selectedItem.element.classList.add('fishing-catch--kept');
      this.positionCatchElement(
        selectedItem.element,
        target.x + groupIndex * 9,
        target.y - groupIndex * 5,
        groupIndex * 7 - 5,
        0.42
      );

      this.setGameTimeout(() => {
        this.addKeptCatch(selectedItem.face);
        selectedItem.element.remove();
      }, 520);
    });

    if (this.hasSelectedAllScoreGroups()) {
      this.rejectRemainingCatches(2000, () => this.completeScoredRound());
      return;
    }

    this.showAction('Continuar');
    if (this.baits === 0) {
      this.setGameTimeout(() => this.finishSelection(), 760);
    }
  }

  hasSelectedAllScoreGroups() {
    return (
      this.currentRoll?.groups.length > 0 &&
      this.currentRoll.groups.every((group) => this.selectedGroups.has(group.id))
    );
  }

  rejectRemainingCatches(duration, onComplete) {
    this.phase = 'rejecting';
    this.clearSelectionTimer();
    this.timerNode.hidden = true;
    this.hideAction();

    this.currentRoll.items.forEach((item) => {
      if (!item.element?.isConnected || item.element.classList.contains('fishing-catch--kept')) {
        return;
      }

      item.element.disabled = true;
      item.element.classList.remove('fishing-catch--selectable');
      item.element.classList.add('fishing-catch--rejecting');
      item.element.classList.toggle('fishing-catch--rejecting-short', duration === 2000);
    });

    this.setGameTimeout(() => {
      this.currentRoll.items.forEach((item) => {
        if (!item.element?.isConnected || item.element.classList.contains('fishing-catch--kept')) {
          return;
        }

        item.element.remove();
      });
      onComplete();
    }, duration);
  }

  completeScoredRound() {
    if (this.baits === 0) {
      this.setGameTimeout(() => this.refillBaits(), 180);
      return;
    }

    this.setMessage(`${this.baits} ${this.baits === 1 ? 'isca restante' : 'iscas restantes'}`);
    this.setGameTimeout(() => this.enterIdle(), 420);
  }

  finishSelection() {
    if (this.phase !== 'selecting') {
      return;
    }

    this.phase = 'resolving';
    this.clearSelectionTimer();
    this.timerNode.hidden = true;
    this.hideAction();
    const scored = this.selectedGroups.size > 0;

    this.currentRoll.items.forEach((item) => {
      if (!item.element?.isConnected || item.element.classList.contains('fishing-catch--kept')) {
        return;
      }

      item.element.disabled = true;
      item.element.classList.remove('fishing-catch--selectable');
      item.element.classList.add('fishing-catch--discarded');
    });

    if (!scored) {
      this.setGameTimeout(() => this.loseRun(), 520);
      return;
    }

    if (this.baits === 0) {
      this.setGameTimeout(() => this.refillBaits(), 640);
      return;
    }

    this.setMessage(`${this.baits} ${this.baits === 1 ? 'isca restante' : 'iscas restantes'}`);
    this.setGameTimeout(() => this.enterIdle(), 760);
  }

  loseRun() {
    this.phase = 'lost';
    this.clearRoundElements();
    this.clearKeptCatches();
    this.score = 0;
    this.baits = MAX_BAITS;
    this.updateHud();
    this.root.classList.add('fishing-game--lost');
    this.setMessage('Perdeu tudo', 'danger');

    this.setGameTimeout(() => {
      this.root.classList.remove('fishing-game--lost');
      this.enterIdle();
    }, 1900);
  }

  refillBaits() {
    this.phase = 'refilling';
    this.clearRoundElements();
    this.baits = 0;
    this.updateHud();
    this.root.classList.add('fishing-game--refilling');
    this.setMessage('Todas pontuaram · novas iscas', 'success');

    const addBait = () => {
      this.baits += 1;
      this.updateHud();
      if (this.baits < MAX_BAITS) {
        this.setGameTimeout(addBait, 180);
        return;
      }

      this.setGameTimeout(() => {
        this.root.classList.remove('fishing-game--refilling');
        this.enterIdle();
      }, 520);
    };

    this.setGameTimeout(addBait, 260);
  }

  enterIdle() {
    this.phase = 'idle';
    this.currentRoll = null;
    this.selectedGroups.clear();
    this.clearRoundElements();
    this.timerNode.hidden = true;
    this.setMessage('');
    this.showAction('Lançar isca');
  }

  update(delta) {
    this.updateFishingLine(delta);
    this.updateKeptCatches(delta);
  }

  updateFishingLine(delta) {
    const lineTarget = ['casting', 'waiting', 'approaching', 'ready'].includes(this.phase)
      ? 1
      : this.phase === 'pulling'
        ? 0.5
        : 0;
    const speed = this.phase === 'casting' ? 4.2 : 6.5;
    this.lineProgress = THREE.MathUtils.lerp(
      this.lineProgress,
      lineTarget,
      Math.min(1, delta * speed)
    );
    this.line.visible = this.lineProgress > 0.015;
    this.underwaterLine.visible = this.lineProgress > 0.34;

    if (!this.line.visible) {
      return;
    }

    this.getRodAndWaterWorldPoints();
    const surfaceProgress = THREE.MathUtils.clamp(this.lineProgress / 0.45, 0, 1);
    this.lineEndWorld.lerpVectors(this.rodTipWorld, this.surfaceTargetWorld, surfaceProgress);
    this.writeSurfaceLine(this.rodTipWorld, this.lineEndWorld);

    if (this.underwaterLine.visible) {
      const underwaterProgress = THREE.MathUtils.clamp((this.lineProgress - 0.34) / 0.66, 0, 1);
      this.lineEndWorld.lerpVectors(
        this.surfaceTargetWorld,
        this.waterTargetWorld,
        underwaterProgress
      );
      this.writeUnderwaterLine(this.surfaceTargetWorld, this.lineEndWorld);
    }

    this.line.renderOrder = this.fishingRod.renderOrder + 0.1;
    this.underwaterLine.renderOrder = this.fishingRod.renderOrder + 0.11;
  }

  writeSurfaceLine(start, end) {
    const positions = this.lineGeometry.attributes.position.array;

    for (let index = 0; index < LINE_SEGMENTS; index += 1) {
      const t = index / (LINE_SEGMENTS - 1);
      const inverse = 1 - t;
      const controlX = (start.x + end.x) / 2 + 0.16;
      const controlY = (start.y + end.y) / 2 - 0.08;
      const controlZ = (start.z + end.z) / 2;
      positions[index * 3] =
        inverse * inverse * start.x + 2 * inverse * t * controlX + t * t * end.x;
      positions[index * 3 + 1] =
        inverse * inverse * start.y + 2 * inverse * t * controlY + t * t * end.y;
      positions[index * 3 + 2] =
        inverse * inverse * start.z + 2 * inverse * t * controlZ + t * t * end.z;
    }

    this.lineGeometry.attributes.position.needsUpdate = true;
  }

  writeUnderwaterLine(start, end) {
    const positions = this.underwaterLineGeometry.attributes.position.array;

    for (let index = 0; index < LINE_SEGMENTS; index += 1) {
      const t = index / (LINE_SEGMENTS - 1);
      const wave = Math.sin(t * Math.PI * 2.4) * Math.sin(t * Math.PI) * 0.055;
      positions[index * 3] = THREE.MathUtils.lerp(start.x, end.x, t) + wave;
      positions[index * 3 + 1] = THREE.MathUtils.lerp(start.y, end.y, t);
      positions[index * 3 + 2] = THREE.MathUtils.lerp(start.z, end.z, t) + wave * 0.25;
    }

    this.underwaterLineGeometry.attributes.position.needsUpdate = true;
  }

  getRodAndWaterWorldPoints() {
    this.fishingRod.updateWorldMatrix(true, false);
    this.rodTipWorld.copy(this.rodTipLocal);
    this.fishingRod.localToWorld(this.rodTipWorld);
    this.surfaceTargetWorld.set(
      this.rodTipWorld.x - 0.14,
      this.topY + 0.02,
      this.rodTipWorld.z + 0.38
    );
    this.waterTargetWorld.set(
      this.surfaceTargetWorld.x - 0.06,
      this.topY - 0.94,
      this.surfaceTargetWorld.z + 0.08
    );
  }

  getProjectedWaterTarget() {
    this.getRodAndWaterWorldPoints();
    this.catchTargetWorld.copy(this.waterTargetWorld);
    this.catchTargetWorld.y = this.topY - 0.64;
    return this.projectWorldPoint(this.catchTargetWorld);
  }

  getProjectedLinePoint(progress) {
    this.getRodAndWaterWorldPoints();
    this.lineEndWorld.lerpVectors(this.rodTipWorld, this.waterTargetWorld, progress);
    return this.projectWorldPoint(this.lineEndWorld);
  }

  projectWorldPoint(worldPoint) {
    const projected = worldPoint.clone().project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((projected.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - projected.y) / 2) * rect.height,
    };
  }

  getScatterPositions(count) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const leftInset = this.debug && width > 760 ? Math.min(410, width * 0.34) : Math.max(28, width * 0.08);
    const usableWidth = Math.max(280, width - leftInset - 44);
    const layout = [
      [0.12, 0.36],
      [0.4, 0.24],
      [0.72, 0.34],
      [0.27, 0.63],
      [0.62, 0.62],
    ];

    return layout.slice(0, count).map(([x, y]) => ({
      x: leftInset + usableWidth * x,
      y: Math.max(120, height * y),
    }));
  }

  getCargoScreenPoint(index) {
    this.boatFront.updateWorldMatrix(true, false);
    const slot = index % 15;
    const column = slot % 5;
    this.cargoLocal.set(0.28 + column * 0.18, 0.34, -0.02);
    this.cargoWorld.copy(this.cargoLocal);
    this.boatFront.localToWorld(this.cargoWorld);
    return this.projectWorldPoint(this.cargoWorld);
  }

  addKeptCatch(face) {
    const texture = this.catchTextures.get(face);
    if (!texture) {
      return;
    }

    if (this.keptCatchMeshes.length >= 15) {
      const oldest = this.keptCatchMeshes.shift();
      this.platform.remove(oldest);
      oldest.material.dispose();
    }

    const mesh = new THREE.Mesh(
      this.catchGeometry,
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.03,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      })
    );
    mesh.userData.face = face;
    const slot = this.keptCatchMeshes.length % 15;
    const collision = CATCH_COLLISION_PROFILES[face] || CATCH_COLLISION_PROFILES[6];
    mesh.userData.physics = {
      position: new THREE.Vector2(0.3 + (slot % 5) * 0.18, 0.34 + Math.random() * 0.08),
      velocity: new THREE.Vector2((Math.random() - 0.5) * 0.58, -0.08 - Math.random() * 0.18),
      halfWidth: collision.halfWidth,
      halfHeight: collision.halfHeight,
      spin: (Math.random() - 0.5) * 0.24,
    };
    this.platform.add(mesh);
    this.keptCatchMeshes.push(mesh);
    this.updateKeptCatches();
  }

  updateKeptCatches(delta = 0) {
    if (!this.keptCatchMeshes.length) {
      return;
    }

    this.boatFront.updateWorldMatrix(true, false);
    const renderOrder = Math.min(this.boatFront.renderOrder, this.fisherBody.renderOrder) - 0.2;
    const physicsDelta = Math.min(delta, 1 / 30);

    if (physicsDelta > 0) {
      this.keptCatchMeshes.forEach((mesh) => {
        const physics = mesh.userData.physics;
        physics.velocity.y -= 1.65 * physicsDelta;
        physics.position.addScaledVector(physics.velocity, physicsDelta);
        physics.spin += physics.velocity.x * physicsDelta * 0.45;

        if (
          physics.position.x - physics.halfWidth < 0.2 ||
          physics.position.x + physics.halfWidth > 1.28
        ) {
          physics.position.x = THREE.MathUtils.clamp(
            physics.position.x,
            0.2 + physics.halfWidth,
            1.28 - physics.halfWidth
          );
          physics.velocity.x *= -0.36;
        }

        if (physics.position.y - physics.halfHeight < -0.18) {
          physics.position.y = -0.18 + physics.halfHeight;
          physics.velocity.y = Math.abs(physics.velocity.y) * 0.26;
          physics.velocity.x *= 0.78;
        }
      });

      for (let firstIndex = 0; firstIndex < this.keptCatchMeshes.length; firstIndex += 1) {
        const first = this.keptCatchMeshes[firstIndex].userData.physics;
        for (let secondIndex = firstIndex + 1; secondIndex < this.keptCatchMeshes.length; secondIndex += 1) {
          const second = this.keptCatchMeshes[secondIndex].userData.physics;
          const offset = second.position.clone().sub(first.position);
          const combinedHalfWidth = first.halfWidth + second.halfWidth;
          const combinedHalfHeight = first.halfHeight + second.halfHeight;
          const normalizedDistance = Math.hypot(
            offset.x / combinedHalfWidth,
            offset.y / combinedHalfHeight
          );

          if (normalizedDistance >= 1) {
            continue;
          }

          const normal = new THREE.Vector2(
            offset.x / (combinedHalfWidth * combinedHalfWidth),
            offset.y / (combinedHalfHeight * combinedHalfHeight)
          ).normalize();
          const overlap = (1 - normalizedDistance) * Math.min(combinedHalfWidth, combinedHalfHeight) * 0.5;
          first.position.addScaledVector(normal, -overlap);
          second.position.addScaledVector(normal, overlap);
          const closingSpeed = second.velocity.clone().sub(first.velocity).dot(normal);

          if (closingSpeed < 0) {
            const impulse = (-closingSpeed * 0.42) / 2;
            first.velocity.addScaledVector(normal, -impulse);
            second.velocity.addScaledVector(normal, impulse);
          }
        }
      }
    }

    this.keptCatchMeshes.forEach((mesh) => {
      const physics = mesh.userData.physics;
      this.cargoLocal.set(physics.position.x, physics.position.y, -0.02);
      this.cargoWorld.copy(this.cargoLocal);
      this.boatFront.localToWorld(this.cargoWorld);
      mesh.position.copy(this.cargoWorld);
      mesh.quaternion.copy(this.camera.quaternion);
      mesh.rotateZ(physics.spin);
      mesh.scale.setScalar(this.boatFront.scale.x * 1.02);
      mesh.renderOrder = renderOrder;
    });
  }

  clearKeptCatches() {
    this.keptCatchMeshes.forEach((mesh) => {
      this.platform.remove(mesh);
      mesh.material.dispose();
    });
    this.keptCatchMeshes.length = 0;
  }

  clearRoundElements() {
    this.clearSelectionTimer();
    this.catchesNode.querySelectorAll('.fishing-catch').forEach((element) => element.remove());
  }

  clearSelectionTimer() {
    if (!this.selectionInterval) {
      return;
    }

    window.clearInterval(this.selectionInterval);
    this.selectionInterval = 0;
  }

  setGameTimeout(callback, delay) {
    const timeout = window.setTimeout(() => {
      this.timeouts.delete(timeout);
      callback();
    }, delay);
    this.timeouts.add(timeout);
    return timeout;
  }

  positionCatchElement(element, x, y, rotation, scale) {
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    element.style.setProperty('--catch-rotation', `${rotation}deg`);
    element.style.setProperty('--catch-scale', String(scale));
  }

  updateHud() {
    this.baitCountNode.textContent = `${this.baits}/${MAX_BAITS}`;
    this.scoreNode.textContent = String(this.score).padStart(6, '0');
    Array.from(this.baitBarsNode.children).forEach((bar, index) => {
      bar.classList.toggle('fishing-bait-bar--active', index < this.baits);
    });
  }

  flashScore(points) {
    this.scoreNode.dataset.pop = `+${points}`;
    this.scoreNode.classList.remove('fishing-score--pop');
    void this.scoreNode.offsetWidth;
    this.scoreNode.classList.add('fishing-score--pop');
  }

  setMessage(message, tone = '', duration = 0) {
    const token = ++this.messageToken;
    this.messageNode.textContent = message;
    this.messageNode.dataset.tone = tone;
    this.messageNode.classList.toggle('fishing-message--visible', Boolean(message));

    if (duration > 0) {
      this.setGameTimeout(() => {
        if (this.messageToken === token) {
          this.setMessage('');
        }
      }, duration);
    }
  }

  showAction(label) {
    this.actionLabelNode.textContent = label;
    this.actionNode.hidden = false;
  }

  hideAction() {
    this.actionNode.hidden = true;
  }
}

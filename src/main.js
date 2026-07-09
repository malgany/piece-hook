import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './styles.css';

const app = document.querySelector('#app');
const isLocalDebug = import.meta.env.DEV || ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const debugStorageKey = 'futebol-embaixadinha:debug';
const debugObjectsVersion = 13;
const debugWaterColorsVersion = 2;
const waterColorDefaults = {
  surfaceDeep: '#0b8eb8',
  surfaceLight: '#7ee8ff',
  foam: '#e8fff4',
  volumeNear: '#1799b8',
  volumeFog: '#1f6d83',
  volumeDeep: '#123d55',
  curtainSurface: '#0f7088',
  curtainMid: '#0e4f68',
  curtainDeep: '#082b3e',
};
const debugState = loadDebugState();
const waterColors = normalizeWaterColors(debugState.waterColors);

const scene = new THREE.Scene();
const textureLoader = new THREE.TextureLoader();
const skyTexture = textureLoader.load('/assets/sunset-sky.webp');
skyTexture.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTexture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 100);
const cameraPosition = new THREE.Vector3(0.51, 1.7, 10.67);
const cameraTarget = new THREE.Vector3(0, -0.13, 0);
const cameraOffset = new THREE.Vector3().subVectors(cameraPosition, cameraTarget);
let useSavedCamera = Boolean(debugState.camera);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const clock = new THREE.Clock();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 2.5;
controls.maxDistance = 32;
controls.maxPolarAngle = Math.PI * 0.48;
controls.target.copy(cameraTarget);

const keyboardPanKeys = new Set();
const cameraMove = new THREE.Vector3();
const cameraForward = new THREE.Vector3();
const cameraRight = new THREE.Vector3();
const cameraUp = new THREE.Vector3();
let cameraSaveTimer = 0;
let objectSaveTimer = 0;

const platform = new THREE.Group();
scene.add(platform);

const gridColumns = 20;
const gridRows = 10;
const heightCells = 12;
const cellSize = 0.84;
const platformWidth = cellSize * gridColumns;
const platformDepth = cellSize * gridRows;
const platformHeight = cellSize * heightCells;
const topY = 0;
const bottomY = -platformHeight;

const waterVolumeGeometry = new THREE.BoxGeometry(platformWidth, platformHeight, platformDepth);
const baseMaterial = makeWaterVolumeMaterial(platformDepth, platformHeight);
const base = new THREE.Mesh(waterVolumeGeometry, baseMaterial);
base.position.y = -platformHeight / 2;
base.renderOrder = 1.8;
base.castShadow = true;
base.receiveShadow = true;
platform.add(base);

const underwaterCurtain = new THREE.Mesh(
  new THREE.PlaneGeometry(platformWidth * 1.04, platformHeight * 1.04, 80, 36),
  makeUnderwaterCurtainMaterial(platformHeight)
);
underwaterCurtain.position.set(0, -platformHeight / 2, -platformDepth / 2 - 0.012);
underwaterCurtain.renderOrder = 1.6;
platform.add(underwaterCurtain);

const waterTopMaterial = makeWaterTopMaterial();
const waterTop = new THREE.Mesh(
  new THREE.PlaneGeometry(platformWidth, platformDepth, 120, 120),
  waterTopMaterial
);
waterTop.rotation.x = -Math.PI / 2;
waterTop.position.y = topY + 0.025;
waterTop.renderOrder = 2;
platform.add(waterTop);

const waterEdgeFoamMaterial = makeWaterEdgeFoamMaterial();
const waterEdgeFoam = new THREE.Mesh(
  new THREE.PlaneGeometry(platformWidth * 0.96, 0.22, 90, 1),
  waterEdgeFoamMaterial
);
waterEdgeFoam.position.set(0, topY + 0.035, platformDepth / 2 + 0.018);
waterEdgeFoam.renderOrder = 5;
platform.add(waterEdgeFoam);

const ridgeTexture = textureLoader.load('/assets/background-ridge.webp');
ridgeTexture.colorSpace = THREE.SRGBColorSpace;
ridgeTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
ridgeTexture.minFilter = THREE.LinearMipmapLinearFilter;
ridgeTexture.magFilter = THREE.LinearFilter;

const ridgeWidth = platformWidth * 1.18;
const ridgeHeight = ridgeWidth * (315 / 1672);
const backgroundRidge = new THREE.Mesh(
  new THREE.PlaneGeometry(ridgeWidth, ridgeHeight, 1, 1),
  new THREE.MeshBasicMaterial({
    map: ridgeTexture,
    transparent: true,
    alphaTest: 0.03,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
);
const ridgeTransform = getSavedObjectTransform('backgroundRidge', {
  x: 0.6898,
  y: 1.8758,
  z: -4.4907,
  scale: 1.0729,
  rotationZ: 0,
});
applyRidgeVisualTransform();
backgroundRidge.renderOrder = 1.5;
platform.add(backgroundRidge);

const boatBackTexture = loadSceneTexture('/assets/barco2.png');
const boatFrontTexture = loadSceneTexture('/assets/barco1.png');

const boatHeight = 0.72;
const boatWidth = boatHeight * (1269 / 334);
const boatBackWidth = boatWidth * (1195 / 1269);
const boatBackHeight = boatBackWidth * (165 / 1195);
const boatGeometry = new THREE.PlaneGeometry(boatWidth, boatHeight, 1, 1);
const boatBackGeometry = new THREE.PlaneGeometry(boatBackWidth, boatBackHeight, 1, 1);
const boatBack = new THREE.Mesh(boatBackGeometry, makeBoatMaterial(boatBackTexture));
const boatFront = new THREE.Mesh(boatGeometry, makeBoatMaterial(boatFrontTexture));
boatBack.renderOrder = 4.6;
boatFront.renderOrder = 6;
platform.add(boatBack, boatFront);
const boatFrontTransform = getSavedObjectTransform('barco1', {
  x: 0.8464,
  y: 0.2685,
  z: 2.9245,
  scale: 1.3252,
  rotationZ: 0,
});
const boatBackTransform = getSavedObjectTransform('barco2', {
  x: 0.9179,
  y: 0.4112,
  z: 2.6774,
  scale: 1.3992,
  rotationZ: 0,
});

const boatFoamMaterial = makeBoatFoamMaterial();
const boatFoam = new THREE.Mesh(
  new THREE.PlaneGeometry(boatWidth * 1.02, 0.24, 1, 1),
  boatFoamMaterial
);
boatFoam.position.set(0.02, topY - 0.005, 0.9);
boatFoam.renderOrder = 10;
platform.add(boatFoam);
const boatFoamBaseY = boatFoam.position.y;
const boatFoamOffset = new THREE.Vector3(0.02, 0, 0.2);
applyBoatVisualTransform(0, 0);

const fisherBodyTexture = loadCharacterTexture('/assets/character/body.png');
const fisherHeadTexture = loadCharacterTexture('/assets/character/head.png');
const fisherArmTexture = loadCharacterTexture('/assets/character/arm.png');
const fisherBackArmTexture = loadCharacterTexture('/assets/character/arm-back.png');
const fisherBodyHeight = 1.32;
const fisherBodyWidth = fisherBodyHeight * (501 / 373);
const fisherHeadHeight = 1;
const fisherHeadWidth = fisherHeadHeight * (359 / 373);
const fisherArmHeight = 0.68;
const fisherArmWidth = fisherArmHeight * (333 / 257);
const fisherBackArmHeight = 0.46;
const fisherBackArmWidth = fisherBackArmHeight * (236 / 149);
const fisherBody = makeCharacterPart(fisherBodyTexture, fisherBodyWidth, fisherBodyHeight, 5);
const fisherHead = makeCharacterPart(fisherHeadTexture, fisherHeadWidth, fisherHeadHeight, 5.25);
const fisherArm = makeCharacterPart(fisherArmTexture, fisherArmWidth, fisherArmHeight, 5.35);
const fisherBackArm = makeCharacterPart(fisherBackArmTexture, fisherBackArmWidth, fisherBackArmHeight, 4.9);
const fisherRig = new THREE.Group();
const fisherHeadPivot = new THREE.Group();
const fisherArmPivot = new THREE.Group();
const fisherBackArmPivot = new THREE.Group();
const fisherAnimationState = {
  bodyTilt: 0,
  headTilt: 0,
  headBob: 0,
  armSwing: 0,
  backArmSwing: 0,
};
const fisherBodyTransform = getSavedObjectTransform('fisherBody', {
  x: 0.035,
  y: 0.6018,
  z: 2.687,
  scale: 0.82,
  rotationZ: 0,
  anchorX: -0.4514,
  anchorY: -0.0269,
  anchorZ: -0.1792,
});
const fisherHeadTransform = getSavedObjectTransform('fisherHead', {
  x: 0.1373,
  y: 0.7473,
  z: 0.0093,
  scale: 1,
  rotationZ: -0.2924,
  anchorX: 0.2828,
  anchorY: 0.5141,
  anchorZ: -0.0017,
});
const fisherArmTransform = getSavedObjectTransform('fisherArm', {
  x: 0.1926,
  y: 0.0315,
  z: 0.093,
  scale: 1.2409,
  rotationZ: -0.2264,
  anchorX: 0.4791,
  anchorY: 0.2257,
  anchorZ: 0.0791,
});
const fisherBackArmTransform = getSavedObjectTransform('fisherBackArm', {
  x: -0.2178,
  y: 0.1451,
  z: 0.0122,
  scale: 1,
  rotationZ: -5.9328,
  anchorX: 0.1244,
  anchorY: 0.1797,
  anchorZ: 0.0153,
});
fisherBackArmPivot.add(fisherBackArm);
fisherArmPivot.add(fisherArm);
fisherHeadPivot.add(fisherHead);
fisherRig.add(fisherBackArmPivot, fisherBody, fisherHeadPivot, fisherArmPivot);
platform.add(fisherRig);
applyFisherVisualTransform(0, 0, 0, 0);

const editableObjects = [
  {
    id: 'barco2',
    mesh: boatBack,
    transform: boatBackTransform,
    width: boatBackWidth,
    height: boatBackHeight,
    apply: applyBoatBackVisualTransform,
  },
  {
    id: 'barco1',
    mesh: boatFront,
    transform: boatFrontTransform,
    width: boatWidth,
    height: boatHeight,
    apply: applyBoatFrontVisualTransform,
  },
  {
    id: 'fisherBackArm',
    mesh: fisherBackArm,
    pivot: fisherBackArmPivot,
    transform: fisherBackArmTransform,
    width: fisherBackArmWidth,
    height: fisherBackArmHeight,
    dragMode: 'rotate',
    apply: applyFisherBackArmVisualTransform,
  },
  {
    id: 'fisherBody',
    mesh: fisherBody,
    connectionParent: boatFront,
    transform: fisherBodyTransform,
    width: fisherBodyWidth,
    height: fisherBodyHeight,
    apply: applyFisherBodyVisualTransform,
  },
  {
    id: 'fisherArm',
    mesh: fisherArm,
    pivot: fisherArmPivot,
    transform: fisherArmTransform,
    width: fisherArmWidth,
    height: fisherArmHeight,
    dragMode: 'rotate',
    apply: applyFisherArmVisualTransform,
  },
  {
    id: 'fisherHead',
    mesh: fisherHead,
    pivot: fisherHeadPivot,
    transform: fisherHeadTransform,
    width: fisherHeadWidth,
    height: fisherHeadHeight,
    dragMode: 'rotate',
    apply: applyFisherHeadVisualTransform,
  },
  {
    id: 'backgroundRidge',
    mesh: backgroundRidge,
    transform: ridgeTransform,
    width: ridgeWidth,
    height: ridgeHeight,
    apply: applyRidgeVisualTransform,
  },
];
const objectEditor = createObjectEditor();

const edgeMaterial = new THREE.LineBasicMaterial({
  color: 0x061d22,
  transparent: true,
  opacity: 0.72,
});

const faceLines = new THREE.Group();
faceLines.renderOrder = 3;
faceLines.add(makeHorizontalGrid(platformWidth, platformDepth, topY + 0.075, gridColumns, gridRows, edgeMaterial));
faceLines.add(makeHorizontalGrid(platformWidth, platformDepth, bottomY - 0.006, gridColumns, gridRows, edgeMaterial));
faceLines.add(makeDepthFaceGrid(platformWidth, platformHeight, platformDepth / 2 + 0.006, gridColumns, heightCells, edgeMaterial));
faceLines.add(makeDepthFaceGrid(platformWidth, platformHeight, -platformDepth / 2 - 0.006, gridColumns, heightCells, edgeMaterial));
faceLines.add(makeWidthFaceGrid(platformDepth, platformHeight, platformWidth / 2 + 0.006, gridRows, heightCells, edgeMaterial));
faceLines.add(makeWidthFaceGrid(platformDepth, platformHeight, -platformWidth / 2 - 0.006, gridRows, heightCells, edgeMaterial));
faceLines.visible = debugState.gridVisible;
platform.add(faceLines);

const outline = new THREE.LineSegments(
  new THREE.EdgesGeometry(waterVolumeGeometry, 20),
  new THREE.LineBasicMaterial({
    color: 0x052025,
    transparent: true,
    opacity: 0.82,
  })
);
outline.position.y = -platformHeight / 2;
outline.renderOrder = 4;
outline.visible = debugState.gridVisible;
platform.add(outline);

const ambient = new THREE.HemisphereLight(0xfff1dc, 0x8b4a1c, 1.8);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
keyLight.position.set(4, 7, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xffb15f, 0.8);
fillLight.position.set(-5, 3, -2);
scene.add(fillLight);

if (useSavedCamera) {
  restoreCamera(debugState.camera);
}

if (isLocalDebug) {
  setupDebugPanel();
}

function makeWaterTopMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(waterColors.surfaceDeep) },
      uLightColor: { value: new THREE.Color(waterColors.surfaceLight) },
      uFoamColor: { value: new THREE.Color(waterColors.foam) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        vUv = uv;
        vec3 p = position;
        float waveA = sin((p.x * 3.5) + (uTime * 1.4));
        float waveB = sin((p.y * 4.2) - (uTime * 1.1));
        float waveC = sin(((p.x + p.y) * 5.5) + (uTime * 0.8));
        vWave = (waveA + waveB + waveC) / 3.0;
        p.z += vWave * 0.035;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uLightColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        float streakA = sin((vUv.x * 34.0) + (vUv.y * 8.0) + uTime * 0.8);
        float streakB = sin((vUv.x * 18.0) - (vUv.y * 12.0) - uTime * 0.55);
        float highlight = smoothstep(0.88, 1.0, streakA) * 0.09;
        highlight += smoothstep(0.94, 1.0, streakB) * 0.04;
        float softWave = vWave * 0.5 + 0.5;
        vec3 water = mix(uDeepColor, uLightColor, softWave * 0.45 + 0.18);
        water = mix(water, uFoamColor, highlight);
        gl_FragColor = vec4(water, 0.78);
      }
    `,
  });
}

function makeWaterVolumeMaterial(depth, height) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uCellSize: { value: cellSize },
      uHalfDepth: { value: depth / 2 },
      uHalfHeight: { value: height / 2 },
      uNearColor: { value: new THREE.Color(waterColors.volumeNear) },
      uFogColor: { value: new THREE.Color(waterColors.volumeFog) },
      uDeepColor: { value: new THREE.Color(waterColors.volumeDeep) },
    },
    vertexShader: `
      varying vec3 vLocalPosition;

      void main() {
        vLocalPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uCellSize;
      uniform float uHalfDepth;
      uniform float uHalfHeight;
      uniform vec3 uNearColor;
      uniform vec3 uFogColor;
      uniform vec3 uDeepColor;
      varying vec3 vLocalPosition;

      void main() {
        float cellsFromFront = (uHalfDepth - vLocalPosition.z) / uCellSize;
        float cellsFromSurface = (uHalfHeight - vLocalPosition.y) / uCellSize;

        float distanceFog = smoothstep(5.0, 8.0, cellsFromFront);
        float depthFog = smoothstep(0.8, 4.8, cellsFromSurface);
        float fog = max(distanceFog, depthFog * 0.82);

        vec3 color = mix(uNearColor, uFogColor, fog);
        color = mix(color, uDeepColor, depthFog * 0.34);

        float alpha = mix(0.38, 0.9, fog);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

function makeUnderwaterCurtainMaterial(height) {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uHalfHeight: { value: height / 2 },
      uSurfaceColor: { value: new THREE.Color(waterColors.curtainSurface) },
      uMidColor: { value: new THREE.Color(waterColors.curtainMid) },
      uDeepColor: { value: new THREE.Color(waterColors.curtainDeep) },
    },
    vertexShader: `
      varying vec3 vLocalPosition;

      void main() {
        vLocalPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uHalfHeight;
      uniform vec3 uSurfaceColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      varying vec3 vLocalPosition;

      void main() {
        float depthFromSurface = clamp((uHalfHeight - vLocalPosition.y) / (uHalfHeight * 2.0), 0.0, 1.0);
        float depthFog = smoothstep(0.0, 0.72, depthFromSurface);
        float deepFog = smoothstep(0.38, 1.0, depthFromSurface);

        vec3 color = mix(uSurfaceColor, uMidColor, depthFog);
        color = mix(color, uDeepColor, deepFog * 0.56);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

function makeWaterEdgeFoamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFoamColor: { value: new THREE.Color(waterColors.foam) },
      uSoftColor: { value: new THREE.Color(waterColors.surfaceLight) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        vUv = uv;
        vec3 p = position;
        float waveA = sin((p.x * 3.5) + (uTime * 1.4));
        float waveB = sin((p.x * 7.2) - (uTime * 0.9));
        vWave = waveA * 0.65 + waveB * 0.35;
        p.y += vWave * 0.035;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uFoamColor;
      uniform vec3 uSoftColor;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        float center = 0.55 + vWave * 0.12;
        float mainLine = 1.0 - smoothstep(0.025, 0.16, abs(vUv.y - center));
        float lowerLine = 1.0 - smoothstep(0.02, 0.11, abs(vUv.y - center + 0.18));
        float broken = sin(vUv.x * 52.0 + uTime * 1.15) * 0.5 + 0.5;
        float smallRipples = smoothstep(0.58, 1.0, broken) * 0.42;
        float edgeFade = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
        float alpha = (mainLine * 0.82 + lowerLine * smallRipples * 0.55) * edgeFade;
        vec3 color = mix(uSoftColor, uFoamColor, mainLine);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

function loadSceneTexture(path) {
  const texture = textureLoader.load(path);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function makeBoatMaterial(texture) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.DoubleSide,
    alphaTest: 0.08,
    depthWrite: true,
  });
}

function loadCharacterTexture(path) {
  return loadSceneTexture(path);
}

function makeCharacterPart(texture, width, height, renderOrder) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height, 1, 1),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  mesh.renderOrder = renderOrder;
  return mesh;
}

function makeBoatFoamMaterial() {
  const texture = makeBoatFoamTexture();
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
}

function makeBoatFoamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  drawFoamStroke(ctx, 72, 0.86, 5, 0);
  drawFoamStroke(ctx, 86, 0.58, 3, 1.6);
  drawFoamStroke(ctx, 58, 0.42, 2, 3.1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function drawFoamStroke(ctx, baseY, alpha, width, phase) {
  ctx.strokeStyle = `rgba(226, 255, 245, ${alpha})`;
  ctx.lineWidth = width;
  ctx.beginPath();

  for (let x = 30; x <= 994; x += 12) {
    const y = baseY + Math.sin(x * 0.026 + phase) * 7 + Math.sin(x * 0.071 + phase) * 3;
    if (x === 30) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.stroke();

  for (let i = 0; i < 18; i += 1) {
    const x = 70 + i * 52 + Math.sin(i * 2.2 + phase) * 14;
    const y = baseY + 4 + Math.sin(i * 1.8 + phase) * 12;
    const size = 2 + (i % 3);
    ctx.globalAlpha = alpha * 0.48;
    ctx.fillStyle = '#e4fff7';
    ctx.beginPath();
    ctx.ellipse(x, y, size * 1.8, size * 0.55, Math.sin(i) * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function makeHorizontalGrid(width, depth, y, columns, rows, material) {
  const positions = [];
  const left = -width / 2;
  const right = width / 2;
  const back = -depth / 2;
  const front = depth / 2;

  for (let i = 1; i < columns; i += 1) {
    const x = left + (width / columns) * i;
    positions.push(x, y, back, x, y, front);
  }

  for (let i = 1; i < rows; i += 1) {
    const z = back + (depth / rows) * i;
    positions.push(left, y, z, right, y, z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, material);
}

function makeDepthFaceGrid(width, height, z, columns, levels, material) {
  const positions = [];
  const left = -width / 2;

  for (let i = 1; i < columns; i += 1) {
    const x = left + (width / columns) * i;
    positions.push(x, bottomY, z, x, topY, z);
  }

  for (let i = 1; i < levels; i += 1) {
    const y = topY - (height / levels) * i;
    positions.push(left, y, z, -left, y, z);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, material);
}

function makeWidthFaceGrid(depth, height, x, rows, levels, material) {
  const positions = [];
  const back = -depth / 2;
  const front = depth / 2;

  for (let i = 1; i < rows; i += 1) {
    const z = back + (depth / rows) * i;
    positions.push(x, bottomY, z, x, topY, z);
  }

  for (let i = 1; i < levels; i += 1) {
    const y = topY - (height / levels) * i;
    positions.push(x, y, back, x, y, front);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, material);
}

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  const cameraScale = aspect < 1 ? THREE.MathUtils.clamp((1 / aspect) * 2, 2.2, 5) : 1;
  const controlScale = aspect < 1 ? cameraScale : 1.72;

  camera.aspect = aspect;
  if (!useSavedCamera) {
    camera.position.copy(cameraTarget).addScaledVector(cameraOffset, cameraScale);
    camera.lookAt(cameraTarget);
    controls.target.copy(cameraTarget);
  }
  camera.updateProjectionMatrix();
  controls.minDistance = 2.35 * controlScale;
  controls.maxDistance = 22 * controlScale;
  controls.update();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', resize);
setupKeyboardCameraPan();
resize();

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);

  waterTopMaterial.uniforms.uTime.value = clock.elapsedTime;
  waterEdgeFoamMaterial.uniforms.uTime.value = clock.elapsedTime;
  updateBoatBob(clock.elapsedTime);
  updateFisherCharacter(clock.elapsedTime);
  updateKeyboardCameraPan(delta);
  controls.update();
  updateDebugCameraInfo();
  updateObjectEditorOverlay();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();

function updateBoatBob(time) {
  const bob = Math.sin(time * 0.9) * 0.035 + Math.sin(time * 1.55 + 0.8) * 0.012;
  const tilt = Math.sin(time * 0.72 + 0.4) * 0.018;

  applyBoatVisualTransform(bob, tilt);
}

function updateFisherCharacter(time) {
  const bodyTilt = Math.sin(time * 0.72 + 0.8) * 0.03;
  const headTilt = Math.sin(time * 1.15 + 1.6) * 0.07;
  const armSwing = Math.sin(time * 1.05 + 0.35) * 0.11;
  const backArmSwing = Math.sin(time * 0.9 + 2.1) * 0.07;

  applyFisherVisualTransform(bodyTilt, headTilt, armSwing, backArmSwing);
}

function applyBoatVisualTransform(bob, tilt) {
  applyBoatFrontVisualTransform(bob, tilt);
  applyBoatBackVisualTransform(bob * 0.75, tilt);
}

function applyBoatFrontVisualTransform(bob = 0, tilt = 0) {
  const scale = boatFrontTransform.scale;
  boatFront.position.set(boatFrontTransform.x, boatFrontTransform.y + bob, boatFrontTransform.z);
  boatFront.rotation.z = boatFrontTransform.rotationZ + tilt;
  boatFront.scale.setScalar(scale);

  boatFoam.position.set(
    boatFrontTransform.x + boatFoamOffset.x * scale,
    boatFoamBaseY + bob * 0.55,
    boatFrontTransform.z + boatFoamOffset.z * scale
  );
  boatFoam.scale.set(scale, 1, 1);
}

function applyBoatBackVisualTransform(bob = 0, tilt = 0) {
  const scale = boatBackTransform.scale;
  boatBack.position.set(boatBackTransform.x, boatBackTransform.y + bob, boatBackTransform.z);
  boatBack.rotation.z = boatBackTransform.rotationZ + tilt;
  boatBack.scale.setScalar(scale);
}

function applyFisherVisualTransform(bodyTilt, headTilt, armSwing, backArmSwing) {
  fisherAnimationState.bodyTilt = bodyTilt;
  fisherAnimationState.headTilt = headTilt - bodyTilt * 0.4;
  fisherAnimationState.headBob = Math.sin(clock.elapsedTime * 0.9) * 0.025;
  fisherAnimationState.armSwing = armSwing;
  fisherAnimationState.backArmSwing = backArmSwing;

  applyFisherBodyVisualTransform();
  applyFisherHeadVisualTransform();
  applyFisherArmVisualTransform();
  applyFisherBackArmVisualTransform();
}

function applyFisherBodyVisualTransform(rotationOffset = fisherAnimationState.bodyTilt) {
  fisherRig.position.set(fisherBodyTransform.x, fisherBodyTransform.y, fisherBodyTransform.z);
  fisherRig.rotation.z = fisherBodyTransform.rotationZ + rotationOffset;
  fisherRig.scale.setScalar(fisherBodyTransform.scale);

  fisherBody.position.set(0, 0, 0);
  fisherBody.rotation.z = 0;
  fisherBody.scale.setScalar(1);
}

function applyFisherHeadVisualTransform(
  rotationOffset = fisherAnimationState.headTilt,
  yOffset = fisherAnimationState.headBob
) {
  applyAnchoredPartVisualTransform(
    fisherHeadPivot,
    fisherHead,
    fisherHeadTransform,
    getTransformAnchor(fisherHeadTransform),
    rotationOffset,
    yOffset
  );
}

function applyFisherArmVisualTransform(rotationOffset = fisherAnimationState.armSwing) {
  applyAnchoredPartVisualTransform(
    fisherArmPivot,
    fisherArm,
    fisherArmTransform,
    getTransformAnchor(fisherArmTransform),
    rotationOffset
  );
}

function applyFisherBackArmVisualTransform(rotationOffset = fisherAnimationState.backArmSwing) {
  applyAnchoredPartVisualTransform(
    fisherBackArmPivot,
    fisherBackArm,
    fisherBackArmTransform,
    getTransformAnchor(fisherBackArmTransform),
    rotationOffset
  );
}

function getTransformAnchor(transform) {
  return new THREE.Vector3(transform.anchorX || 0, transform.anchorY || 0, transform.anchorZ || 0);
}

function applyAnchoredPartVisualTransform(pivot, mesh, transform, anchor, rotationOffset = 0, yOffset = 0) {
  pivot.position.set(anchor.x, anchor.y + yOffset, anchor.z);
  pivot.rotation.z = transform.rotationZ + rotationOffset;
  pivot.scale.setScalar(transform.scale);

  mesh.position.set(transform.x - anchor.x, transform.y - anchor.y, transform.z - anchor.z);
  mesh.rotation.z = 0;
  mesh.scale.setScalar(1);
}

function applyRidgeVisualTransform() {
  const scale = ridgeTransform.scale;
  backgroundRidge.position.set(ridgeTransform.x, ridgeTransform.y, ridgeTransform.z);
  backgroundRidge.rotation.z = ridgeTransform.rotationZ;
  backgroundRidge.scale.setScalar(scale);
}

function loadDebugState() {
  const defaults = {
    gridVisible: false,
    objectMoveEnabled: false,
    objectResizeEnabled: false,
    objectConnectionPointsEnabled: false,
    objects: {},
    objectsVersion: debugObjectsVersion,
    waterColors: waterColorDefaults,
    waterColorsVersion: debugWaterColorsVersion,
    panelOpen: false,
    panelX: null,
    panelY: null,
    camera: null,
  };

  if (!isLocalDebug) {
    return defaults;
  }

  try {
    const saved = JSON.parse(window.localStorage.getItem(debugStorageKey) || '{}');
    const nextState = { ...defaults, ...saved };

    if (saved.objectsVersion !== debugObjectsVersion) {
      nextState.objects = {};
      nextState.objectsVersion = debugObjectsVersion;
      window.localStorage.setItem(debugStorageKey, JSON.stringify(nextState));
    }

    if (saved.waterColorsVersion !== debugWaterColorsVersion) {
      nextState.waterColors = waterColorDefaults;
      nextState.waterColorsVersion = debugWaterColorsVersion;
      window.localStorage.setItem(debugStorageKey, JSON.stringify(nextState));
    }

    return nextState;
  } catch {
    return defaults;
  }
}

function saveDebugState(nextState) {
  if (!isLocalDebug) {
    return;
  }

  Object.assign(debugState, nextState);
  window.localStorage.setItem(debugStorageKey, JSON.stringify(debugState));
}

function normalizeWaterColors(value = {}) {
  return Object.fromEntries(
    Object.entries(waterColorDefaults).map(([key, fallback]) => [
      key,
      normalizeHexColor(value[key], fallback),
    ])
  );
}

function normalizeHexColor(value, fallback) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}

function applyWaterColors(nextColors = waterColors) {
  const normalized = normalizeWaterColors(nextColors);
  Object.assign(waterColors, normalized);

  waterTopMaterial.uniforms.uDeepColor.value.set(waterColors.surfaceDeep);
  waterTopMaterial.uniforms.uLightColor.value.set(waterColors.surfaceLight);
  waterTopMaterial.uniforms.uFoamColor.value.set(waterColors.foam);
  baseMaterial.uniforms.uNearColor.value.set(waterColors.volumeNear);
  baseMaterial.uniforms.uFogColor.value.set(waterColors.volumeFog);
  baseMaterial.uniforms.uDeepColor.value.set(waterColors.volumeDeep);
  underwaterCurtain.material.uniforms.uSurfaceColor.value.set(waterColors.curtainSurface);
  underwaterCurtain.material.uniforms.uMidColor.value.set(waterColors.curtainMid);
  underwaterCurtain.material.uniforms.uDeepColor.value.set(waterColors.curtainDeep);
  waterEdgeFoamMaterial.uniforms.uFoamColor.value.set(waterColors.foam);
  waterEdgeFoamMaterial.uniforms.uSoftColor.value.set(waterColors.surfaceLight);

  return normalized;
}

function saveWaterColors(nextColors) {
  const normalized = applyWaterColors(nextColors);
  saveDebugState({ waterColors: normalized });
  return normalized;
}

function getSavedObjectTransform(id, defaults) {
  const saved = debugState.objects?.[id] || {};
  return normalizeObjectTransform({ ...defaults, ...saved }, defaults);
}

function normalizeObjectTransform(value, defaults) {
  const transform = {
    x: Number.isFinite(value.x) ? value.x : defaults.x,
    y: Number.isFinite(value.y) ? value.y : defaults.y,
    z: Number.isFinite(value.z) ? value.z : defaults.z,
    scale: Number.isFinite(value.scale) ? THREE.MathUtils.clamp(value.scale, 0.18, 4) : defaults.scale,
    rotationZ: Number.isFinite(value.rotationZ) ? value.rotationZ : defaults.rotationZ,
  };

  if (Number.isFinite(defaults.anchorX)) {
    transform.anchorX = Number.isFinite(value.anchorX) ? value.anchorX : defaults.anchorX;
    transform.anchorY = Number.isFinite(value.anchorY) ? value.anchorY : defaults.anchorY;
    transform.anchorZ = Number.isFinite(value.anchorZ) ? value.anchorZ : defaults.anchorZ;
  }

  return transform;
}

function saveObjectTransformsSoon() {
  if (!isLocalDebug) {
    return;
  }

  updateDebugObjectOutput();
  window.clearTimeout(objectSaveTimer);
  objectSaveTimer = window.setTimeout(() => {
    saveObjectTransforms();
  }, 180);
}

function saveObjectTransforms() {
  const objects = { ...(debugState.objects || {}) };

  editableObjects.forEach((editableObject) => {
    objects[editableObject.id] = serializeObjectTransform(editableObject.transform);
  });

  saveDebugState({ objects });
  updateDebugObjectOutput();
}

function serializeObjectTransform(transform) {
  const serialized = {
    x: roundTransformValue(transform.x),
    y: roundTransformValue(transform.y),
    z: roundTransformValue(transform.z),
    scale: roundTransformValue(transform.scale),
    rotationZ: roundTransformValue(transform.rotationZ),
  };

  if (Number.isFinite(transform.anchorX)) {
    serialized.anchorX = roundTransformValue(transform.anchorX);
    serialized.anchorY = roundTransformValue(transform.anchorY);
    serialized.anchorZ = roundTransformValue(transform.anchorZ);
  }

  return serialized;
}

function roundTransformValue(value) {
  return Number(value.toFixed(4));
}

function scheduleCameraSave() {
  if (!isLocalDebug) {
    return;
  }

  window.clearTimeout(cameraSaveTimer);
  cameraSaveTimer = window.setTimeout(() => {
    saveDebugState({ camera: serializeCamera() });
  }, 250);
}

function serializeCamera() {
  return {
    position: camera.position.toArray(),
    target: controls.target.toArray(),
    zoom: camera.zoom,
  };
}

function restoreCamera(savedCamera) {
  if (!savedCamera?.position || !savedCamera?.target) {
    return;
  }

  camera.position.fromArray(savedCamera.position);
  controls.target.fromArray(savedCamera.target);
  camera.zoom = savedCamera.zoom || 1;
  camera.lookAt(controls.target);
  camera.updateProjectionMatrix();
  controls.update();
}

function getCameraDebugInfo() {
  const offset = camera.position.clone().sub(controls.target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  return {
    position: camera.position,
    target: controls.target,
    distance: offset.length(),
    polarDeg: THREE.MathUtils.radToDeg(spherical.phi),
    azimuthDeg: THREE.MathUtils.radToDeg(spherical.theta),
  };
}

function formatVector(vector) {
  return `${vector.x.toFixed(2)}, ${vector.y.toFixed(2)}, ${vector.z.toFixed(2)}`;
}

function createObjectEditor() {
  const editor = {
    moveEnabled: Boolean(debugState.objectMoveEnabled),
    resizeEnabled: Boolean(debugState.objectResizeEnabled),
    connectionPointsEnabled: Boolean(debugState.objectConnectionPointsEnabled),
    selected: null,
    dragging: null,
    resizing: null,
    movingConnectionPoint: null,
    overlay: null,
    connectionHandle: null,
    lastPick: null,
    setMoveEnabled,
    setResizeEnabled,
    setConnectionPointsEnabled,
    applyLocalChanges,
    copyProperties,
    getExportText,
  };

  if (!isLocalDebug) {
    return editor;
  }

  editor.overlay = document.createElement('div');
  editor.overlay.className = 'object-selection';
  editor.overlay.hidden = true;
  editor.overlay.innerHTML = `
    <button class="object-selection__handle object-selection__handle--nw" type="button" data-corner="nw" aria-label="Redimensionar canto superior esquerdo"></button>
    <button class="object-selection__handle object-selection__handle--ne" type="button" data-corner="ne" aria-label="Redimensionar canto superior direito"></button>
    <button class="object-selection__handle object-selection__handle--sw" type="button" data-corner="sw" aria-label="Redimensionar canto inferior esquerdo"></button>
    <button class="object-selection__handle object-selection__handle--se" type="button" data-corner="se" aria-label="Redimensionar canto inferior direito"></button>
  `;
  document.body.appendChild(editor.overlay);
  editor.connectionHandle = document.createElement('button');
  editor.connectionHandle.className = 'object-connection-point';
  editor.connectionHandle.type = 'button';
  editor.connectionHandle.hidden = true;
  editor.connectionHandle.title = 'Mover ponto de conexao';
  editor.connectionHandle.setAttribute('aria-label', 'Mover ponto de conexao');
  Object.assign(editor.connectionHandle.style, {
    position: 'fixed',
    zIndex: '21',
    width: '16px',
    height: '16px',
    padding: '0',
    border: '2px solid #fff5f3',
    borderRadius: '50%',
    background: '#ff3b30',
    boxShadow: '0 0 0 2px rgb(60 0 0 / 54%), 0 3px 10px rgb(0 0 0 / 35%)',
    cursor: 'grab',
    transform: 'translate(-50%, -50%)',
  });
  document.body.appendChild(editor.connectionHandle);

  renderer.domElement.addEventListener('pointerdown', handleObjectPointerDown);
  window.addEventListener('pointermove', handleObjectPointerMove);
  window.addEventListener('pointerup', handleObjectPointerUp);
  window.addEventListener('blur', stopObjectInteraction);
  editor.connectionHandle.addEventListener('pointerdown', handleConnectionPointPointerDown);

  editor.overlay.querySelectorAll('.object-selection__handle').forEach((handle) => {
    handle.addEventListener('pointerdown', handleResizePointerDown);
  });

  document.body.classList.toggle('object-editor-active', editor.moveEnabled);

  if (editor.moveEnabled) {
    editor.selected = editableObjects[0];
  }

  editor.overlay.classList.toggle('object-selection--resize', editor.resizeEnabled);
  return editor;

  function setMoveEnabled(enabled) {
    editor.moveEnabled = enabled;
    document.body.classList.toggle('object-editor-active', enabled);

    if (enabled && !editor.selected) {
      editor.selected = editableObjects[0];
    }

    if (!enabled) {
      stopObjectInteraction();
      editor.selected = null;
      editor.connectionPointsEnabled = false;
    }

    saveDebugState({
      objectMoveEnabled: enabled,
      objectConnectionPointsEnabled: editor.connectionPointsEnabled,
    });
    updateObjectEditorOverlay();
  }

  function setResizeEnabled(enabled) {
    editor.resizeEnabled = enabled;
    saveDebugState({ objectResizeEnabled: enabled });
    updateObjectEditorOverlay();
  }

  function setConnectionPointsEnabled(enabled) {
    editor.connectionPointsEnabled = enabled;
    saveDebugState({ objectConnectionPointsEnabled: enabled });
    updateObjectEditorOverlay();
  }

  function applyLocalChanges() {
    saveObjectTransforms();
    return getExportText();
  }

  async function copyProperties() {
    const text = getExportText();
    await navigator.clipboard.writeText(text);
    return text;
  }

  function getExportText() {
    const objects = {};

    editableObjects.forEach((editableObject) => {
      objects[editableObject.id] = serializeObjectTransform(editableObject.transform);
    });

    return JSON.stringify(
      {
        sceneObjectProperties: objects,
        grid: {
          columns: gridColumns,
          rows: gridRows,
          cellSize: roundTransformValue(cellSize),
          snapStep: roundTransformValue(cellSize / 2),
          snapMode: 'free movement for editable objects',
        },
      },
      null,
      2
    );
  }

  function handleObjectPointerDown(event) {
    if (!editor.moveEnabled || event.button !== 0) {
      return;
    }

    const candidates = getEditableObjectHits(event);

    if (!candidates.length) {
      editor.lastPick = null;
      editor.selected = null;
      updateObjectEditorOverlay();
      return;
    }

    const editableObject = getDragTargetFromCandidates(candidates);
    const isRotationDrag = editableObject.dragMode === 'rotate';
    const worldPosition = getEditableObjectWorldPosition(editableObject);
    const pivotWorldPosition = getEditableObjectPivotWorldPosition(editableObject);
    const startPoint = isRotationDrag ? null : getPointerPointOnCameraPlane(event, worldPosition);

    if (!isRotationDrag && !startPoint) {
      return;
    }

    const pivotScreenPoint = isRotationDrag ? getScreenPoint(pivotWorldPosition) : null;
    const startPointerAngle = pivotScreenPoint
      ? Math.atan2(event.clientY - pivotScreenPoint.y, event.clientX - pivotScreenPoint.x)
      : 0;

    event.preventDefault();
    renderer.domElement.setPointerCapture(event.pointerId);
    controls.enabled = false;
    editor.selected = editableObject;
    editor.dragging = {
      pointerId: event.pointerId,
      editableObject,
      candidates,
      startClientX: event.clientX,
      startClientY: event.clientY,
      moved: false,
      startPoint,
      startTransform: { ...editableObject.transform },
      pivotScreenPoint,
      startPointerAngle,
      plane: isRotationDrag ? null : getCameraDragPlane(worldPosition),
    };
    updateObjectEditorOverlay();
  }

  function handleObjectPointerMove(event) {
    if (editor.movingConnectionPoint) {
      updateConnectionPoint(event);
      return;
    }

    if (editor.resizing) {
      updateResize(event);
      return;
    }

    if (!editor.dragging || editor.dragging.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    const { editableObject, pivotScreenPoint, startPointerAngle, startPoint, startTransform } = editor.dragging;
    const movedDistance = distance2d(
      editor.dragging.startClientX,
      editor.dragging.startClientY,
      event.clientX,
      event.clientY
    );

    if (movedDistance > 4) {
      editor.dragging.moved = true;
    }

    if (editableObject.dragMode === 'rotate') {
      if (!pivotScreenPoint) {
        return;
      }

      const currentPointerAngle = Math.atan2(
        event.clientY - pivotScreenPoint.y,
        event.clientX - pivotScreenPoint.x
      );
      editableObject.transform.rotationZ = startTransform.rotationZ + currentPointerAngle - startPointerAngle;
    } else {
      const currentPoint = getPointerPointOnPlane(event, editor.dragging.plane);

      if (!currentPoint) {
        return;
      }

      const delta = currentPoint.clone().sub(startPoint);
      editableObject.transform.x = startTransform.x + delta.x;
      editableObject.transform.y = startTransform.y + delta.y;
      editableObject.transform.z = startTransform.z + delta.z;
    }

    editableObject.apply(0, 0);
    saveObjectTransformsSoon();
  }

  function handleObjectPointerUp(event) {
    if (editor.movingConnectionPoint && editor.movingConnectionPoint.pointerId === event.pointerId) {
      stopObjectInteraction();
      saveObjectTransforms();
      return;
    }

    if (editor.resizing && editor.resizing.pointerId === event.pointerId) {
      stopObjectInteraction();
      saveObjectTransforms();
      return;
    }

    if (!editor.dragging || editor.dragging.pointerId !== event.pointerId) {
      return;
    }

    const dragging = editor.dragging;
    const didMove = dragging.moved;

    stopObjectInteraction();

    if (!didMove) {
      editor.selected = cyclePickedObject(event, dragging.candidates);
      updateObjectEditorOverlay();
      return;
    }

    saveObjectTransforms();
  }

  function handleConnectionPointPointerDown(event) {
    if (
      !editor.moveEnabled ||
      !editor.connectionPointsEnabled ||
      !hasConnectionPoint(editor.selected) ||
      event.button !== 0
    ) {
      return;
    }

    const editableObject = editor.selected;
    const connectionPosition = getEditableObjectConnectionWorldPosition(editableObject);
    const startPoint = getPointerPointOnCameraPlane(event, connectionPosition);

    if (!startPoint) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    editor.connectionHandle.setPointerCapture(event.pointerId);
    controls.enabled = false;
    editableObject.mesh.updateMatrixWorld(true);
    editor.movingConnectionPoint = {
      pointerId: event.pointerId,
      editableObject,
      plane: getCameraDragPlane(connectionPosition),
      startPoint,
      startAnchor: getTransformAnchor(editableObject.transform),
      connectionParent: getConnectionParent(editableObject),
      visualLocalCenter: editableObject.pivot
        ? getObjectLocalPoint(editableObject.mesh, editableObject.pivot.parent)
        : null,
    };
  }

  function updateConnectionPoint(event) {
    if (!editor.movingConnectionPoint || editor.movingConnectionPoint.pointerId !== event.pointerId) {
      return;
    }

    const currentPoint = getPointerPointOnPlane(event, editor.movingConnectionPoint.plane);

    if (!currentPoint) {
      return;
    }

    event.preventDefault();
    const { editableObject, startPoint, startAnchor, connectionParent, visualLocalCenter } =
      editor.movingConnectionPoint;
    const currentLocalPoint = connectionParent.worldToLocal(currentPoint.clone());
    const startLocalPoint = connectionParent.worldToLocal(startPoint.clone());
    const nextAnchor = startAnchor.clone().add(currentLocalPoint.sub(startLocalPoint));

    editableObject.transform.anchorX = nextAnchor.x;
    editableObject.transform.anchorY = nextAnchor.y;
    editableObject.transform.anchorZ = nextAnchor.z;

    if (visualLocalCenter) {
      preserveAnchoredPartVisualCenter(editableObject, visualLocalCenter, nextAnchor);
    }

    editableObject.apply();
    saveObjectTransformsSoon();
    updateObjectEditorOverlay();
  }

  function handleResizePointerDown(event) {
    if (!editor.moveEnabled || !editor.resizeEnabled || !editor.selected) {
      return;
    }

    const center = getScreenPoint(getEditableObjectWorldPosition(editor.selected));

    if (!center) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    controls.enabled = false;
    editor.resizing = {
      pointerId: event.pointerId,
      editableObject: editor.selected,
      center,
      startDistance: Math.max(12, distance2d(center.x, center.y, event.clientX, event.clientY)),
      startScale: editor.selected.transform.scale,
    };
  }

  function updateResize(event) {
    if (!editor.resizing || editor.resizing.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    const { editableObject, center, startDistance, startScale } = editor.resizing;
    const currentDistance = distance2d(center.x, center.y, event.clientX, event.clientY);
    const nextScale = THREE.MathUtils.clamp(startScale * (currentDistance / startDistance), 0.22, 4);
    editableObject.transform.scale = nextScale;
    editableObject.apply(0, 0);
    saveObjectTransformsSoon();
  }

  function stopObjectInteraction() {
    if (editor.dragging) {
      try {
        renderer.domElement.releasePointerCapture(editor.dragging.pointerId);
      } catch {
        // Pointer capture can already be released by the browser.
      }
    }

    if (editor.movingConnectionPoint) {
      try {
        editor.connectionHandle.releasePointerCapture(editor.movingConnectionPoint.pointerId);
      } catch {
        // Pointer capture can already be released by the browser.
      }
    }

    editor.dragging = null;
    editor.resizing = null;
    editor.movingConnectionPoint = null;
    controls.enabled = true;
  }
}

function getDragTargetFromCandidates(candidates) {
  if (objectEditor.selected && candidates.includes(objectEditor.selected)) {
    return objectEditor.selected;
  }

  return candidates[0];
}

function cyclePickedObject(event, candidates) {
  const pointer = { x: event.clientX, y: event.clientY };
  const ids = candidates.map((editableObject) => editableObject.id);
  const canCycle =
    objectEditor.lastPick &&
    distance2d(objectEditor.lastPick.x, objectEditor.lastPick.y, pointer.x, pointer.y) < 12 &&
    ids.length === objectEditor.lastPick.ids.length &&
    ids.every((id, index) => id === objectEditor.lastPick.ids[index]);
  const currentIndex = objectEditor.selected ? candidates.indexOf(objectEditor.selected) : -1;
  const baseIndex = canCycle ? objectEditor.lastPick.index : currentIndex;
  const index = baseIndex >= 0 ? (baseIndex + 1) % candidates.length : 0;

  objectEditor.lastPick = {
    ...pointer,
    ids,
    index,
  };

  return candidates[index];
}

function getEditableObjectHits(event) {
  const raycaster = new THREE.Raycaster();
  platform.updateMatrixWorld(true);
  raycaster.setFromCamera(getPointerNdc(event), camera);
  const hits = raycaster.intersectObjects(
    editableObjects.map((editableObject) => editableObject.mesh),
    false
  );

  if (!hits.length) {
    return [];
  }

  const hitObjects = [];
  const seen = new Set();

  hits.forEach((hit) => {
    const editableObject = editableObjects.find((object) => object.mesh === hit.object);

    if (!editableObject || seen.has(editableObject.id)) {
      return;
    }

    seen.add(editableObject.id);
    hitObjects.push(editableObject);
  });

  const foregroundHits =
    hitObjects.length > 1 ? hitObjects.filter((object) => object.id !== 'backgroundRidge') : hitObjects;

  return foregroundHits.sort((a, b) => {
    const renderDelta = (b.mesh.renderOrder || 0) - (a.mesh.renderOrder || 0);
    return renderDelta || editableObjects.indexOf(a) - editableObjects.indexOf(b);
  });
}

function getPointerNdc(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  return new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -(((event.clientY - rect.top) / rect.height) * 2 - 1)
  );
}

function getCameraDragPlane(point) {
  const normal = new THREE.Vector3();
  camera.getWorldDirection(normal);
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
}

function getPointerPointOnCameraPlane(event, point) {
  return getPointerPointOnPlane(event, getCameraDragPlane(point));
}

function getPointerPointOnPlane(event, plane) {
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector3();
  raycaster.setFromCamera(getPointerNdc(event), camera);
  return raycaster.ray.intersectPlane(plane, point) ? point : null;
}

function snapObjectPosition(position) {
  const halfWidth = platformWidth / 2;
  const halfDepth = platformDepth / 2;
  const insideWaterFootprint =
    position.x >= -halfWidth &&
    position.x <= halfWidth &&
    position.z >= -halfDepth &&
    position.z <= halfDepth;

  if (!insideWaterFootprint) {
    return position;
  }

  const step = cellSize / 2;
  const shouldSnapY = position.y >= bottomY - step && position.y <= topY + step * 3;

  return {
    x: snapToStep(position.x, step),
    y: shouldSnapY ? snapToStep(position.y, step) : position.y,
    z: snapToStep(position.z, step),
  };
}

function snapToStep(value, step) {
  return Math.round(value / step) * step;
}

function distance2d(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function getEditableObjectWorldPosition(editableObject) {
  return editableObject.mesh.getWorldPosition(new THREE.Vector3());
}

function getEditableObjectPivotWorldPosition(editableObject) {
  return (editableObject.pivot || editableObject.mesh).getWorldPosition(new THREE.Vector3());
}

function hasConnectionPoint(editableObject) {
  return Boolean(editableObject && Number.isFinite(editableObject.transform.anchorX));
}

function getConnectionParent(editableObject) {
  return editableObject.connectionParent || editableObject.pivot?.parent || platform;
}

function getEditableObjectConnectionWorldPosition(editableObject) {
  const parent = getConnectionParent(editableObject);
  const anchor = getTransformAnchor(editableObject.transform);
  parent.updateMatrixWorld(true);
  return parent.localToWorld(anchor);
}

function getObjectLocalPoint(object, parent) {
  return parent.worldToLocal(object.getWorldPosition(new THREE.Vector3()));
}

function preserveAnchoredPartVisualCenter(editableObject, visualLocalCenter, nextAnchor) {
  const { pivot, transform } = editableObject;

  if (!pivot) {
    return;
  }

  const inverseRotation = new THREE.Matrix4().makeRotationZ(-pivot.rotation.z);
  const offset = visualLocalCenter.clone().sub(nextAnchor).applyMatrix4(inverseRotation);
  const scale = transform.scale || 1;
  transform.x = nextAnchor.x + offset.x / scale;
  transform.y = nextAnchor.y + offset.y / scale;
  transform.z = nextAnchor.z + offset.z / scale;
}

function updateObjectEditorOverlay() {
  if (!objectEditor?.overlay) {
    return;
  }

  const editableObject = objectEditor.selected;
  const shouldShow = objectEditor.moveEnabled && editableObject;
  objectEditor.overlay.hidden = !shouldShow;
  updateConnectionPointOverlay(editableObject, shouldShow);

  if (!shouldShow) {
    return;
  }

  editableObject.mesh.updateMatrixWorld(true);
  const points = [
    new THREE.Vector3(-editableObject.width / 2, -editableObject.height / 2, 0),
    new THREE.Vector3(editableObject.width / 2, -editableObject.height / 2, 0),
    new THREE.Vector3(-editableObject.width / 2, editableObject.height / 2, 0),
    new THREE.Vector3(editableObject.width / 2, editableObject.height / 2, 0),
  ]
    .map((point) => point.applyMatrix4(editableObject.mesh.matrixWorld))
    .map(getScreenPoint)
    .filter(Boolean);

  if (points.length !== 4) {
    objectEditor.overlay.hidden = true;
    updateConnectionPointOverlay(editableObject, false);
    return;
  }

  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));

  objectEditor.overlay.style.left = `${minX}px`;
  objectEditor.overlay.style.top = `${minY}px`;
  objectEditor.overlay.style.width = `${maxX - minX}px`;
  objectEditor.overlay.style.height = `${maxY - minY}px`;
  objectEditor.overlay.classList.toggle('object-selection--resize', objectEditor.resizeEnabled);
  updateConnectionPointOverlay(editableObject, true);
}

function updateConnectionPointOverlay(editableObject, selectionVisible) {
  if (!objectEditor?.connectionHandle) {
    return;
  }

  const shouldShow =
    selectionVisible &&
    objectEditor.connectionPointsEnabled &&
    hasConnectionPoint(editableObject);
  objectEditor.connectionHandle.hidden = !shouldShow;

  if (!shouldShow) {
    return;
  }

  const point = getScreenPoint(getEditableObjectConnectionWorldPosition(editableObject));

  if (!point) {
    objectEditor.connectionHandle.hidden = true;
    return;
  }

  objectEditor.connectionHandle.style.left = `${point.x}px`;
  objectEditor.connectionHandle.style.top = `${point.y}px`;
}

function getScreenPoint(worldPoint) {
  const rect = renderer.domElement.getBoundingClientRect();
  const projected = worldPoint.clone().project(camera);

  if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y)) {
    return null;
  }

  return {
    x: rect.left + ((projected.x + 1) / 2) * rect.width,
    y: rect.top + ((1 - projected.y) / 2) * rect.height,
  };
}

function setupDebugPanel() {
  let cameraInfoNode;

  const button = document.createElement('button');
  button.className = 'debug-launcher';
  button.type = 'button';
  button.title = 'Abrir debug';
  button.setAttribute('aria-label', 'Abrir debug');
  button.textContent = 'D';
  document.body.appendChild(button);

  const panel = document.createElement('section');
  panel.className = 'debug-panel';
  panel.setAttribute('aria-label', 'Debug local');
  panel.innerHTML = `
    <header class="debug-panel__header">
      <strong>Debug local</strong>
      <button class="debug-panel__minimize" type="button" title="Minimizar" aria-label="Minimizar">_</button>
    </header>
    <div class="debug-panel__body">
      <label class="debug-toggle">
        <input class="debug-grid-toggle" type="checkbox" />
        <span>Grade visivel</span>
      </label>
      <label class="debug-toggle">
        <input class="debug-object-move-toggle" type="checkbox" />
        <span>Movimentar objetos</span>
      </label>
      <label class="debug-toggle debug-toggle--nested">
        <input class="debug-object-resize-toggle" type="checkbox" />
        <span>Redimensionar</span>
      </label>
      <label class="debug-toggle debug-toggle--nested debug-connection-points-row">
        <input class="debug-connection-points-toggle" type="checkbox" />
        <span>Pontos de conexao</span>
      </label>
      <details class="debug-water-colors">
        <summary>Cores da agua</summary>
        <div class="debug-color-grid">
          <label><span>Superficie escura</span><input class="debug-water-color" type="color" data-water-color="surfaceDeep" /></label>
          <label><span>Superficie clara</span><input class="debug-water-color" type="color" data-water-color="surfaceLight" /></label>
          <label><span>Espuma</span><input class="debug-water-color" type="color" data-water-color="foam" /></label>
          <label><span>Volume perto</span><input class="debug-water-color" type="color" data-water-color="volumeNear" /></label>
          <label><span>Volume meio</span><input class="debug-water-color" type="color" data-water-color="volumeFog" /></label>
          <label><span>Volume fundo</span><input class="debug-water-color" type="color" data-water-color="volumeDeep" /></label>
          <label><span>Cortina topo</span><input class="debug-water-color" type="color" data-water-color="curtainSurface" /></label>
          <label><span>Cortina meio</span><input class="debug-water-color" type="color" data-water-color="curtainMid" /></label>
          <label><span>Cortina fundo</span><input class="debug-water-color" type="color" data-water-color="curtainDeep" /></label>
        </div>
        <button class="debug-reset-water-colors" type="button">Reset cores</button>
      </details>
      <div class="debug-readout" aria-live="polite"></div>
      <div class="debug-actions">
        <button class="debug-apply-objects" type="button">Aplicar</button>
        <button class="debug-copy-objects" type="button">Copiar propriedades</button>
      </div>
      <textarea class="debug-object-output" rows="7" readonly aria-label="Propriedades dos objetos"></textarea>
      <p class="debug-status" aria-live="polite"></p>
      <button class="debug-reset-camera" type="button">Reset camera</button>
    </div>
  `;
  document.body.appendChild(panel);

  const gridToggle = panel.querySelector('.debug-grid-toggle');
  const objectMoveToggle = panel.querySelector('.debug-object-move-toggle');
  const objectResizeToggle = panel.querySelector('.debug-object-resize-toggle');
  const objectResizeRow = objectResizeToggle.closest('.debug-toggle');
  const connectionPointsToggle = panel.querySelector('.debug-connection-points-toggle');
  const connectionPointsRow = panel.querySelector('.debug-connection-points-row');
  const applyObjectsButton = panel.querySelector('.debug-apply-objects');
  const copyObjectsButton = panel.querySelector('.debug-copy-objects');
  const objectOutput = panel.querySelector('.debug-object-output');
  const debugStatus = panel.querySelector('.debug-status');
  const resetCameraButton = panel.querySelector('.debug-reset-camera');
  const resetWaterColorsButton = panel.querySelector('.debug-reset-water-colors');
  const waterColorInputs = [...panel.querySelectorAll('.debug-water-color')];
  const minimizeButton = panel.querySelector('.debug-panel__minimize');
  const header = panel.querySelector('.debug-panel__header');
  cameraInfoNode = panel.querySelector('.debug-readout');

  gridToggle.checked = debugState.gridVisible;
  objectMoveToggle.checked = objectEditor.moveEnabled;
  objectResizeToggle.checked = objectEditor.resizeEnabled;
  objectResizeToggle.disabled = !objectEditor.moveEnabled;
  connectionPointsToggle.checked = objectEditor.connectionPointsEnabled;
  connectionPointsToggle.disabled = !objectEditor.moveEnabled;
  objectResizeRow.hidden = !objectEditor.moveEnabled;
  connectionPointsRow.hidden = !objectEditor.moveEnabled;
  syncWaterColorInputs();
  objectOutput.value = objectEditor.getExportText();
  setPanelOpen(debugState.panelOpen);
  positionPanel(panel);

  button.addEventListener('click', () => {
    setPanelOpen(true);
    saveDebugState({ panelOpen: true });
  });

  minimizeButton.addEventListener('click', () => {
    setPanelOpen(false);
    saveDebugState({ panelOpen: false });
  });

  gridToggle.addEventListener('change', () => {
    const gridVisible = gridToggle.checked;
    faceLines.visible = gridVisible;
    outline.visible = gridVisible;
    saveDebugState({ gridVisible });
  });

  objectMoveToggle.addEventListener('change', () => {
    const enabled = objectMoveToggle.checked;
    objectEditor.setMoveEnabled(enabled);
    objectResizeToggle.disabled = !enabled;
    connectionPointsToggle.disabled = !enabled;
    objectResizeRow.hidden = !enabled;
    connectionPointsRow.hidden = !enabled;

    if (!enabled) {
      objectResizeToggle.checked = false;
      connectionPointsToggle.checked = false;
      objectEditor.setResizeEnabled(false);
      objectEditor.setConnectionPointsEnabled(false);
    }

    objectOutput.value = objectEditor.getExportText();
  });

  objectResizeToggle.addEventListener('change', () => {
    objectEditor.setResizeEnabled(objectResizeToggle.checked);
  });

  connectionPointsToggle.addEventListener('change', () => {
    objectEditor.setConnectionPointsEnabled(connectionPointsToggle.checked);
  });

  applyObjectsButton.addEventListener('click', () => {
    objectOutput.value = objectEditor.applyLocalChanges();
    showDebugStatus('Aplicado no localStorage.');
  });

  copyObjectsButton.addEventListener('click', async () => {
    try {
      objectOutput.value = await objectEditor.copyProperties();
      showDebugStatus('Propriedades copiadas.');
    } catch {
      objectOutput.select();
      showDebugStatus('Nao foi possivel copiar automaticamente. O texto esta selecionado.');
    }
  });

  resetCameraButton.addEventListener('click', () => {
    useSavedCamera = false;
    saveDebugState({ camera: null });
    resize();
  });

  waterColorInputs.forEach((input) => {
    input.addEventListener('input', () => {
      const key = input.dataset.waterColor;
      if (!key) {
        return;
      }

      saveWaterColors({ ...waterColors, [key]: input.value });
    });
  });

  resetWaterColorsButton.addEventListener('click', () => {
    saveWaterColors(waterColorDefaults);
    syncWaterColorInputs();
    showDebugStatus('Cores resetadas.');
  });

  controls.addEventListener('change', () => {
    if (!isLocalDebug) {
      return;
    }

    useSavedCamera = true;
    scheduleCameraSave();
  });

  makeDraggable(panel, header);

  function showDebugStatus(message) {
    debugStatus.textContent = message;
    window.clearTimeout(showDebugStatus.timer);
    showDebugStatus.timer = window.setTimeout(() => {
      debugStatus.textContent = '';
    }, 2200);
  }

  function syncWaterColorInputs() {
    waterColorInputs.forEach((input) => {
      const key = input.dataset.waterColor;
      input.value = waterColors[key] || waterColorDefaults[key] || '#000000';
    });
  }

  function setPanelOpen(isOpen) {
    panel.hidden = !isOpen;
    button.hidden = isOpen;
  }

  window.updateDebugObjectOutput = () => {
    objectOutput.value = objectEditor.getExportText();
  };

  function positionPanel(node) {
    const width = 320;
    const height = 260;
    const x = Number.isFinite(debugState.panelX) ? debugState.panelX : window.innerWidth - width - 18;
    const y = Number.isFinite(debugState.panelY) ? debugState.panelY : window.innerHeight - height - 18;
    node.style.left = `${THREE.MathUtils.clamp(x, 12, window.innerWidth - 120)}px`;
    node.style.top = `${THREE.MathUtils.clamp(y, 12, window.innerHeight - 80)}px`;
  }

  window.updateDebugCameraInfo = () => {
    const info = getCameraDebugInfo();
    cameraInfoNode.innerHTML = `
      <dl>
        <div><dt>Camera</dt><dd>${formatVector(info.position)}</dd></div>
        <div><dt>Alvo</dt><dd>${formatVector(info.target)}</dd></div>
        <div><dt>Distancia</dt><dd>${info.distance.toFixed(2)}</dd></div>
        <div><dt>Polar</dt><dd>${info.polarDeg.toFixed(1)} deg</dd></div>
        <div><dt>Azimute</dt><dd>${info.azimuthDeg.toFixed(1)} deg</dd></div>
      </dl>
    `;
  };
}

function updateDebugCameraInfo() {
  window.updateDebugCameraInfo?.();
}

function updateDebugObjectOutput() {
  window.updateDebugObjectOutput?.();
}

function setupKeyboardCameraPan() {
  window.addEventListener('keydown', (event) => {
    if (!isCameraPanKey(event.key)) {
      return;
    }

    event.preventDefault();
    keyboardPanKeys.add(event.key);
    updateKeyboardCameraPan(1 / 30);
  });

  window.addEventListener('keyup', (event) => {
    if (!isCameraPanKey(event.key)) {
      return;
    }

    event.preventDefault();
    keyboardPanKeys.delete(event.key);
    scheduleCameraSave();
  });

  window.addEventListener('blur', () => {
    keyboardPanKeys.clear();
  });
}

function updateKeyboardCameraPan(delta) {
  if (keyboardPanKeys.size === 0) {
    return;
  }

  camera.getWorldDirection(cameraForward);
  cameraRight.crossVectors(cameraForward, camera.up).normalize();
  cameraUp.copy(camera.up).normalize();
  cameraMove.set(0, 0, 0);

  if (keyboardPanKeys.has('ArrowLeft')) {
    cameraMove.addScaledVector(cameraRight, -1);
  }

  if (keyboardPanKeys.has('ArrowRight')) {
    cameraMove.add(cameraRight);
  }

  if (keyboardPanKeys.has('ArrowUp')) {
    cameraMove.add(cameraUp);
  }

  if (keyboardPanKeys.has('ArrowDown')) {
    cameraMove.addScaledVector(cameraUp, -1);
  }

  if (cameraMove.lengthSq() === 0) {
    return;
  }

  const distance = camera.position.distanceTo(controls.target);
  const panSpeed = THREE.MathUtils.clamp(distance * 0.82, 2.2, 12);
  cameraMove.normalize().multiplyScalar(panSpeed * delta);
  camera.position.add(cameraMove);
  controls.target.add(cameraMove);
  useSavedCamera = true;
  scheduleCameraSave();
}

function isCameraPanKey(key) {
  return key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown';
}

function makeDraggable(panel, handle) {
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let dragging = false;

  handle.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button, input, textarea, select, label')) {
      return;
    }

    dragging = true;
    dragOffsetX = event.clientX - panel.offsetLeft;
    dragOffsetY = event.clientY - panel.offsetTop;
    handle.setPointerCapture(event.pointerId);
  });

  handle.addEventListener('pointermove', (event) => {
    if (!dragging) {
      return;
    }

    const x = THREE.MathUtils.clamp(event.clientX - dragOffsetX, 8, window.innerWidth - panel.offsetWidth - 8);
    const y = THREE.MathUtils.clamp(event.clientY - dragOffsetY, 8, window.innerHeight - panel.offsetHeight - 8);
    panel.style.left = `${x}px`;
    panel.style.top = `${y}px`;
  });

  handle.addEventListener('pointerup', (event) => {
    dragging = false;
    handle.releasePointerCapture(event.pointerId);
    saveDebugState({ panelX: panel.offsetLeft, panelY: panel.offsetTop });
  });
}

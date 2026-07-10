import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createFishingGame } from './fishing-game.js';
import './styles.css';

const app = document.querySelector('#app');
const assetUrl = (path) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
const isLocalDebug = import.meta.env.DEV || ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const debugStorageKey = 'futebol-embaixadinha:debug';
const debugObjectsVersion = 16;
const debugWaterColorsVersion = 2;
const debugAnimationVersion = 1;
const defaultDebugLayerOrder = [
  'barco1',
  'fisherArm',
  'fishingRod',
  'fisherHead',
  'fisherBody',
  'fisherBackArm',
  'barco2',
  'backgroundRidge',
  'backgroundSky',
];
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
const skyTexture = textureLoader.load(assetUrl('assets/sunset-sky.webp'));
skyTexture.colorSpace = THREE.SRGBColorSpace;
scene.background = new THREE.Color(0xb7c2c6);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 100);
const cameraPosition = new THREE.Vector3(0.51, 1.7, 10.67);
const cameraTarget = new THREE.Vector3(0, -0.13, 0);
const cameraOffset = new THREE.Vector3().subVectors(cameraPosition, cameraTarget);
let useSavedCamera = false;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: isLocalDebug });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const clock = new THREE.Clock();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enabled = isLocalDebug;
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 2.5;
controls.maxDistance = 44.8;
controls.maxPolarAngle = Math.PI * 0.48;
controls.target.copy(cameraTarget);

const keyboardPanKeys = new Set();
const cameraMove = new THREE.Vector3();
const cameraForward = new THREE.Vector3();
const cameraRight = new THREE.Vector3();
const cameraUp = new THREE.Vector3();
let selectionFlash = null;
const debugAnimationPlayback = {
  animationId: null,
  playing: false,
  segmentIndex: 0,
  segmentElapsed: 0,
};

const platform = new THREE.Group();
scene.add(platform);

const gridColumns = 30;
const gridRows = 10;
const heightCells = 10;
const cellSize = 0.84;
const platformWidth = cellSize * gridColumns;
const platformDepth = cellSize * gridRows;
const platformHeight = cellSize * heightCells;
const topY = 0;
const bottomY = -platformHeight;

const water3dLayer = new THREE.Group();
platform.add(water3dLayer);

const waterVolumeGeometry = new THREE.BoxGeometry(platformWidth, platformHeight, platformDepth);
const baseMaterial = makeWaterVolumeMaterial(platformDepth, platformHeight);
const base = new THREE.Mesh(waterVolumeGeometry, baseMaterial);
base.position.y = -platformHeight / 2;
base.renderOrder = 1.8;
base.castShadow = true;
base.receiveShadow = true;
water3dLayer.add(base);

const underwaterCurtain = new THREE.Mesh(
  new THREE.PlaneGeometry(platformWidth * 1.04, platformHeight * 1.04, 80, 36),
  makeUnderwaterCurtainMaterial(platformHeight)
);
underwaterCurtain.position.set(
  0,
  -platformHeight / 2 - cellSize * 0.42,
  -platformDepth / 2 - 0.012
);
underwaterCurtain.renderOrder = 1.6;
water3dLayer.add(underwaterCurtain);

const waterTopMaterial = makeWaterTopMaterial();
const waterTop = new THREE.Mesh(
  new THREE.PlaneGeometry(platformWidth, platformDepth, 120, 120),
  waterTopMaterial
);
waterTop.rotation.x = -Math.PI / 2;
waterTop.position.y = topY + 0.025;
waterTop.renderOrder = 2;
water3dLayer.add(waterTop);

const waterEdgeFoamMaterial = makeWaterEdgeFoamMaterial();
const waterEdgeFoam = new THREE.Mesh(
  new THREE.PlaneGeometry(platformWidth * 0.96, 0.22, 90, 1),
  waterEdgeFoamMaterial
);
waterEdgeFoam.position.set(0, topY + 0.035, platformDepth / 2 + 0.018);
waterEdgeFoam.renderOrder = 5;
water3dLayer.add(waterEdgeFoam);

skyTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
skyTexture.minFilter = THREE.LinearMipmapLinearFilter;
skyTexture.magFilter = THREE.LinearFilter;

const backgroundSkyWidth = platformWidth * 1.45;
const backgroundSkyHeight = backgroundSkyWidth * (1081 / 1920);
const backgroundSky = new THREE.Mesh(
  new THREE.PlaneGeometry(backgroundSkyWidth, backgroundSkyHeight, 1, 1),
  new THREE.MeshBasicMaterial({
    map: skyTexture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  })
);
const backgroundSkyTransform = getSavedObjectTransform('backgroundSky', {
  x: -0.0193,
  y: 1.5553,
  z: -4.7935,
  scale: 0.6974,
  rotationZ: 0,
});
applyBackgroundSkyVisualTransform();
backgroundSky.renderOrder = 1.2;
platform.add(backgroundSky);

const ridgeTexture = textureLoader.load(assetUrl('assets/background-ridge.webp'));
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
    depthTest: false,
    side: THREE.DoubleSide,
  })
);
const ridgeTransform = getSavedObjectTransform('backgroundRidge', {
  x: -0.0816,
  y: 2.3887,
  z: -4.5778,
  scale: 0.8839,
  rotationZ: 0,
});
applyRidgeVisualTransform();
backgroundRidge.renderOrder = 1.5;
platform.add(backgroundRidge);

const boatBackTexture = loadSceneTexture(assetUrl('assets/barco2.png'));
const boatFrontTexture = loadSceneTexture(assetUrl('assets/barco1.png'));

const boatHeight = 0.72;
const boatWidth = boatHeight * (1269 / 334);
const boatBackWidth = boatWidth * (1195 / 1269);
const boatBackHeight = boatBackWidth * (165 / 1195);
const boatGeometry = new THREE.PlaneGeometry(boatWidth, boatHeight, 1, 1);
const boatBackGeometry = new THREE.PlaneGeometry(boatBackWidth, boatBackHeight, 1, 1);
const boatBack = new THREE.Mesh(boatBackGeometry, makeBoatMaterial(boatBackTexture));
const boatFront = new THREE.Mesh(boatGeometry, makeBoatMaterial(boatFrontTexture));
const boatFrontWaterTint = new THREE.Mesh(
  boatGeometry,
  makeSubmergedBoatMaterial(boatFrontTexture, topY + 0.025)
);
boatBack.renderOrder = 4.6;
boatFront.renderOrder = 6;
boatFrontWaterTint.renderOrder = 6.2;
platform.add(boatBack, boatFront, boatFrontWaterTint);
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

const fisherBodyTexture = loadCharacterTexture(assetUrl('assets/character/body.png'));
const fisherHeadTexture = loadCharacterTexture(assetUrl('assets/character/head.png'));
const fisherHeadEffortTexture = loadCharacterTexture(assetUrl('assets/character/head-effort.png'));
const fisherArmTexture = loadCharacterTexture(assetUrl('assets/character/arm.png'));
const fisherBackArmTexture = loadCharacterTexture(assetUrl('assets/character/arm-back.png'));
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
const fishingRod = makeFishingRod();
const fisherRig = new THREE.Group();
const fisherHeadPivot = new THREE.Group();
const fisherArmPivot = new THREE.Group();
const fisherBackArmPivot = new THREE.Group();
const fishingRodPivot = new THREE.Group();
const fisherAnimationState = {
  bodyTilt: 0,
  headTilt: 0,
  headBob: 0,
  armSwing: 0,
  backArmSwing: 0,
};
const fisherBodyTransform = getSavedObjectTransform('fisherBody', {
  x: -0.6123,
  y: 0.2515,
  z: -0.1792,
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
const fishingRodTransform = getSavedObjectTransform('fishingRod', {
  x: -0.5323,
  y: -0.4992,
  z: 0.1531,
  scale: 1,
  rotationZ: -0.0523,
  anchorX: -0.5513,
  anchorY: -0.3589,
  anchorZ: 0.1348,
});
fisherBackArmPivot.add(fisherBackArm);
fishingRodPivot.add(fishingRod);
fisherArmPivot.add(fishingRodPivot, fisherArm);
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
    thumbnail: assetUrl('assets/debug-thumbs/barco2.webp'),
    apply: applyBoatBackVisualTransform,
  },
  {
    id: 'barco1',
    mesh: boatFront,
    transform: boatFrontTransform,
    width: boatWidth,
    height: boatHeight,
    thumbnail: assetUrl('assets/debug-thumbs/barco1.webp'),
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
    thumbnail: assetUrl('assets/debug-thumbs/fisher-back-arm.webp'),
    apply: applyFisherBackArmVisualTransform,
  },
  {
    id: 'fisherBody',
    mesh: fisherBody,
    pivot: fisherRig,
    connectionParent: boatFront,
    transform: fisherBodyTransform,
    width: fisherBodyWidth,
    height: fisherBodyHeight,
    dragMode: 'rotate',
    thumbnail: assetUrl('assets/debug-thumbs/fisher-body.webp'),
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
    thumbnail: assetUrl('assets/debug-thumbs/fisher-arm.webp'),
    apply: applyFisherArmVisualTransform,
  },
  {
    id: 'fishingRod',
    mesh: fishingRod,
    pivot: fishingRodPivot,
    connectionParent: fisherArmPivot,
    transform: fishingRodTransform,
    width: 2.55,
    height: 1.85,
    dragMode: 'rotate',
    apply: applyFishingRodVisualTransform,
  },
  {
    id: 'fisherHead',
    mesh: fisherHead,
    pivot: fisherHeadPivot,
    transform: fisherHeadTransform,
    width: fisherHeadWidth,
    height: fisherHeadHeight,
    dragMode: 'rotate',
    thumbnail: assetUrl('assets/debug-thumbs/fisher-head.webp'),
    variantIndex: 0,
    variants: [
      { label: '1', texture: fisherHeadTexture },
      { label: '2', texture: fisherHeadEffortTexture },
    ],
    apply: applyFisherHeadVisualTransform,
  },
  {
    id: 'backgroundSky',
    mesh: backgroundSky,
    transform: backgroundSkyTransform,
    width: backgroundSkyWidth,
    height: backgroundSkyHeight,
    thumbnail: assetUrl('assets/debug-thumbs/background-sky.webp'),
    apply: applyBackgroundSkyVisualTransform,
  },
  {
    id: 'backgroundRidge',
    mesh: backgroundRidge,
    transform: ridgeTransform,
    width: ridgeWidth,
    height: ridgeHeight,
    thumbnail: assetUrl('assets/debug-thumbs/background-ridge.webp'),
    apply: applyRidgeVisualTransform,
  },
];
const debugLayerObjects = [...editableObjects];
applyDebugLayerOrder(defaultDebugLayerOrder);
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

const fishingGame = createFishingGame({
  app,
  platform,
  camera,
  renderer,
  fishingRod,
  boatFront,
  fisherBody,
  topY,
  debug: isLocalDebug,
});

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
    transparent: true,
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
    depthWrite: false,
    depthTest: false,
  });
}

function makeSubmergedBoatMaterial(texture, waterLevel) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uWaterLevel: { value: waterLevel },
      uWaterTint: { value: new THREE.Color(waterColors.volumeNear) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPosition;

      void main() {
        vUv = uv;
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uWaterLevel;
      uniform vec3 uWaterTint;
      varying vec2 vUv;
      varying vec3 vWorldPosition;

      void main() {
        if (vWorldPosition.y > uWaterLevel) {
          discard;
        }

        vec4 boatColor = texture2D(uMap, vUv);
        if (boatColor.a < 0.08) {
          discard;
        }

        vec3 submergedColor = mix(boatColor.rgb, uWaterTint, 0.48);
        gl_FragColor = vec4(submergedColor, boatColor.a * 0.52);
      }
    `,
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
      depthTest: false,
      side: THREE.DoubleSide,
    })
  );
  mesh.renderOrder = renderOrder;
  return mesh;
}

function makeFishingRod() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.16, 0.34, -0.01),
    new THREE.Vector3(-0.52, 0.72, -0.025),
    new THREE.Vector3(-1.08, 0.98, -0.045),
    new THREE.Vector3(-1.78, 1.08, -0.06),
  ]);
  const geometry = new THREE.TubeGeometry(curve, 40, 0.018, 8, false);
  const material = new THREE.MeshBasicMaterial({
    color: 0x4a0d09,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 5.32;

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.03, 0.28, 10),
    new THREE.MeshBasicMaterial({
      color: 0x24100b,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })
  );
  grip.rotation.z = -0.18;
  grip.position.set(-0.03, 0.11, 0);
  grip.renderOrder = 5.33;
  mesh.add(grip);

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
if (isLocalDebug) {
  setupKeyboardCameraPan();
}
resize();

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);

  waterTopMaterial.uniforms.uTime.value = clock.elapsedTime;
  waterEdgeFoamMaterial.uniforms.uTime.value = clock.elapsedTime;
  if (debugAnimationPlayback.playing) {
    updateDebugAnimationPlayback(delta);
  } else {
    updateBoatBob(clock.elapsedTime);
    updateFisherCharacter(clock.elapsedTime);
    updateKeyboardCameraPan(delta);
  }
  controls.update();
  fishingGame.update(delta);
  updateDebugCameraInfo();
  updateObjectEditorOverlay();
  updateSelectionFlash(clock.elapsedTime);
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

function startDebugAnimationPlayback(animation) {
  if (!animation?.snapshots?.length) {
    return false;
  }

  stopDebugAnimationPlayback(false);
  debugAnimationPlayback.animationId = animation.id;
  debugAnimationPlayback.playing = animation.snapshots.length > 1;
  debugAnimationPlayback.segmentIndex = 0;
  debugAnimationPlayback.segmentElapsed = 0;
  controls.enabled = false;
  applyDebugSceneState(animation.snapshots[0].state);

  if (!debugAnimationPlayback.playing) {
    controls.enabled = true;
  }

  window.syncDebugAnimationPlayback?.();
  return true;
}

function stopDebugAnimationPlayback(applyCurrentState = true) {
  if (applyCurrentState && debugAnimationPlayback.playing) {
    const animation = getDebugAnimationById(debugAnimationPlayback.animationId);
    const snapshot = animation?.snapshots?.[debugAnimationPlayback.segmentIndex];
    applyDebugSceneState(snapshot?.state);
  }

  debugAnimationPlayback.animationId = null;
  debugAnimationPlayback.playing = false;
  debugAnimationPlayback.segmentIndex = 0;
  debugAnimationPlayback.segmentElapsed = 0;
  controls.enabled = true;
  window.syncDebugAnimationPlayback?.();
}

function updateDebugAnimationPlayback(delta) {
  const animation = getDebugAnimationById(debugAnimationPlayback.animationId);
  const snapshots = animation?.snapshots || [];

  if (!animation || snapshots.length < 2) {
    stopDebugAnimationPlayback(false);
    return;
  }

  const currentSnapshot = snapshots[debugAnimationPlayback.segmentIndex];
  const nextSnapshot = snapshots[debugAnimationPlayback.segmentIndex + 1];

  if (!currentSnapshot || !nextSnapshot) {
    applyDebugSceneState(snapshots[snapshots.length - 1]?.state);
    stopDebugAnimationPlayback(false);
    return;
  }

  const duration = normalizeSnapshotDuration(currentSnapshot.duration);
  debugAnimationPlayback.segmentElapsed += delta;

  if (debugAnimationPlayback.segmentElapsed >= duration) {
    debugAnimationPlayback.segmentIndex += 1;
    debugAnimationPlayback.segmentElapsed = 0;

    if (debugAnimationPlayback.segmentIndex >= snapshots.length - 1) {
      applyDebugSceneState(snapshots[snapshots.length - 1].state);
      stopDebugAnimationPlayback(false);
      return;
    }
  }

  const fromSnapshot = snapshots[debugAnimationPlayback.segmentIndex];
  const toSnapshot = snapshots[debugAnimationPlayback.segmentIndex + 1];
  const segmentDuration = normalizeSnapshotDuration(fromSnapshot.duration);
  const progress = debugAnimationPlayback.segmentElapsed / segmentDuration;
  applyDebugSceneState(interpolateDebugSceneState(fromSnapshot.state, toSnapshot.state, progress));
  window.syncDebugAnimationPlayback?.();
}

function getDebugAnimationById(id) {
  return debugState.animations?.find((animation) => animation.id === id) || null;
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

  boatFrontWaterTint.position.copy(boatFront.position);
  boatFrontWaterTint.rotation.copy(boatFront.rotation);
  boatFrontWaterTint.scale.copy(boatFront.scale);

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
  applyFishingRodVisualTransform();
}

function applyFisherBodyVisualTransform(rotationOffset = fisherAnimationState.bodyTilt) {
  const anchor = getTransformAnchor(fisherBodyTransform);
  const visualOffset = getFisherBodyVisualOffset();
  boatFront.updateMatrixWorld(true);

  fisherRig.position.copy(boatFront.localToWorld(anchor.clone()));
  fisherRig.rotation.z = boatFront.rotation.z + fisherBodyTransform.rotationZ + rotationOffset;
  fisherRig.scale.setScalar(fisherBodyTransform.scale);

  fisherBody.position.copy(visualOffset);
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
    yOffset,
    getFisherBodyVisualOffset()
  );
}

function applyFisherArmVisualTransform(rotationOffset = fisherAnimationState.armSwing) {
  applyAnchoredPartVisualTransform(
    fisherArmPivot,
    fisherArm,
    fisherArmTransform,
    getTransformAnchor(fisherArmTransform),
    rotationOffset,
    0,
    getFisherBodyVisualOffset()
  );
}

function applyFishingRodVisualTransform() {
  applyAnchoredPartVisualTransform(
    fishingRodPivot,
    fishingRod,
    fishingRodTransform,
    getTransformAnchor(fishingRodTransform)
  );
}

function applyFisherBackArmVisualTransform(rotationOffset = fisherAnimationState.backArmSwing) {
  applyAnchoredPartVisualTransform(
    fisherBackArmPivot,
    fisherBackArm,
    fisherBackArmTransform,
    getTransformAnchor(fisherBackArmTransform),
    rotationOffset,
    0,
    getFisherBodyVisualOffset()
  );
}

function getTransformAnchor(transform) {
  return new THREE.Vector3(transform.anchorX || 0, transform.anchorY || 0, transform.anchorZ || 0);
}

function getFisherBodyRigScale() {
  return fisherBodyTransform.scale / boatFrontTransform.scale;
}

function getFisherBodyVisualOffset() {
  return new THREE.Vector3(
    fisherBodyTransform.x - fisherBodyTransform.anchorX,
    fisherBodyTransform.y - fisherBodyTransform.anchorY,
    fisherBodyTransform.z - fisherBodyTransform.anchorZ
  ).divideScalar(getFisherBodyRigScale());
}

function applyAnchoredPartVisualTransform(
  pivot,
  mesh,
  transform,
  anchor,
  rotationOffset = 0,
  yOffset = 0,
  originOffset = new THREE.Vector3()
) {
  pivot.position.set(originOffset.x + anchor.x, originOffset.y + anchor.y + yOffset, originOffset.z + anchor.z);
  pivot.rotation.z = transform.rotationZ + rotationOffset;
  pivot.scale.setScalar(transform.scale);

  mesh.position.set(transform.x - anchor.x, transform.y - anchor.y, transform.z - anchor.z);
  mesh.rotation.z = 0;
  mesh.scale.setScalar(1);
}

function applyBackgroundSkyVisualTransform() {
  backgroundSky.position.set(backgroundSkyTransform.x, backgroundSkyTransform.y, backgroundSkyTransform.z);
  backgroundSky.rotation.z = backgroundSkyTransform.rotationZ;
  backgroundSky.scale.setScalar(backgroundSkyTransform.scale);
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
    animations: [],
    animationVersion: debugAnimationVersion,
    activeAnimationId: null,
    activeDebugTab: 'tools',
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
    nextState.objects = {};
    nextState.objectsVersion = debugObjectsVersion;
    nextState.camera = null;
    nextState.animations = normalizeDebugAnimations(saved.animations);
    nextState.animationVersion = debugAnimationVersion;
    nextState.activeAnimationId = nextState.animations.some((animation) => animation.id === saved.activeAnimationId)
      ? saved.activeAnimationId
      : nextState.animations[0]?.id || null;
    nextState.activeDebugTab = ['tools', 'layers', 'animation'].includes(saved.activeDebugTab)
      ? saved.activeDebugTab
      : 'tools';

    if (saved.camera || saved.objectsVersion !== debugObjectsVersion || Object.keys(saved.objects || {}).length) {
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

function normalizeDebugAnimations(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((animation, index) => normalizeDebugAnimation(animation, index))
    .filter(Boolean);
}

function normalizeDebugAnimation(animation, index) {
  if (!animation || typeof animation !== 'object') {
    return null;
  }

  return {
    id: typeof animation.id === 'string' && animation.id ? animation.id : createDebugId('animation'),
    name: typeof animation.name === 'string' && animation.name.trim() ? animation.name.trim() : `Animation ${index + 1}`,
    snapshots: Array.isArray(animation.snapshots)
      ? animation.snapshots.map((snapshot, snapshotIndex) => normalizeDebugSnapshot(snapshot, snapshotIndex)).filter(Boolean)
      : [],
  };
}

function normalizeDebugSnapshot(snapshot, index) {
  if (!snapshot || typeof snapshot !== 'object') {
    return null;
  }

  return {
    id: typeof snapshot.id === 'string' && snapshot.id ? snapshot.id : createDebugId('snapshot'),
    label: typeof snapshot.label === 'string' && snapshot.label ? snapshot.label : `${index + 1}`,
    duration: normalizeSnapshotDuration(snapshot.duration),
    thumbnail: typeof snapshot.thumbnail === 'string' ? snapshot.thumbnail : '',
    state: snapshot.state && typeof snapshot.state === 'object' ? snapshot.state : null,
  };
}

function normalizeSnapshotDuration(value) {
  return Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0.05, 60) : 1;
}

function createDebugId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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
  boatFrontWaterTint.material.uniforms.uWaterTint.value.set(waterColors.volumeNear);

  return normalized;
}

function saveWaterColors(nextColors) {
  const normalized = applyWaterColors(nextColors);
  saveDebugState({ waterColors: normalized });
  return normalized;
}

function getSavedObjectTransform(id, defaults) {
  return normalizeObjectTransform(defaults, defaults);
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
}

function saveObjectTransforms() {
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

function captureDebugSceneState() {
  return {
    version: 1,
    camera: serializeCamera(),
    waterColors: { ...waterColors },
    layers: getDebugLayerObjects().map((editableObject) => editableObject.id),
    objects: Object.fromEntries(
      editableObjects.map((editableObject) => [
        editableObject.id,
        serializeObjectTransform(editableObject.transform),
      ])
    ),
    variants: Object.fromEntries(
      editableObjects
        .filter(hasObjectVariants)
        .map((editableObject) => [editableObject.id, editableObject.variantIndex || 0])
    ),
  };
}

function makeDebugSnapshotThumbnail() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = Math.max(1, Math.round((renderer.domElement.height / renderer.domElement.width) * canvas.width));
  const context = canvas.getContext('2d');

  if (!context) {
    return '';
  }

  context.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);

  try {
    return canvas.toDataURL('image/webp', 0.55);
  } catch {
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }
}

function applyDebugSceneState(state) {
  if (!state) {
    return;
  }

  applyDebugObjectState(state.objects || {});
  applyDebugVariantState(state.variants || {});
  applyDebugLayerOrder(state.layers || []);
  applyWaterColors(state.waterColors || waterColors);

  if (state.camera) {
    useSavedCamera = true;
    restoreCamera(state.camera);
  }

  applyStaticDebugObjectVisuals();
  updateDebugObjectOutput();
  updateObjectEditorOverlay();
}

function applyDebugVariantState(variants) {
  editableObjects.forEach((editableObject) => {
    if (!hasObjectVariants(editableObject)) {
      return;
    }

    const nextIndex = Number.isFinite(variants[editableObject.id]) ? variants[editableObject.id] : 0;
    applyObjectVariant(editableObject, nextIndex);
  });
}

function applyDebugObjectState(objects) {
  editableObjects.forEach((editableObject) => {
    const savedTransform = objects[editableObject.id];

    if (!savedTransform) {
      return;
    }

    Object.assign(
      editableObject.transform,
      normalizeObjectTransform({ ...editableObject.transform, ...savedTransform }, editableObject.transform)
    );
  });
}

function applyStaticDebugObjectVisuals() {
  fisherAnimationState.bodyTilt = 0;
  fisherAnimationState.headTilt = 0;
  fisherAnimationState.headBob = 0;
  fisherAnimationState.armSwing = 0;
  fisherAnimationState.backArmSwing = 0;

  applyBoatBackVisualTransform(0, 0);
  applyBoatFrontVisualTransform(0, 0);
  applyFisherBodyVisualTransform(0);
  applyFisherHeadVisualTransform(0, 0);
  applyFisherArmVisualTransform(0);
  applyFisherBackArmVisualTransform(0);
  applyFishingRodVisualTransform();
  applyBackgroundSkyVisualTransform();
  applyRidgeVisualTransform();
}

function interpolateDebugSceneState(fromState, toState, progress) {
  const t = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(progress, 0, 1), 0, 1);
  const objects = {};

  editableObjects.forEach((editableObject) => {
    objects[editableObject.id] = interpolateDebugTransform(
      fromState?.objects?.[editableObject.id],
      toState?.objects?.[editableObject.id],
      editableObject.transform,
      t
    );
  });

  return {
    version: 1,
    camera: interpolateDebugCamera(fromState?.camera, toState?.camera, t),
    waterColors: interpolateDebugWaterColors(fromState?.waterColors, toState?.waterColors, t),
    layers: t < 0.5 ? fromState?.layers || [] : toState?.layers || [],
    objects,
    variants: t < 0.5 ? fromState?.variants || {} : toState?.variants || {},
  };
}

function interpolateDebugTransform(fromTransform, toTransform, defaults, t) {
  const from = normalizeObjectTransform({ ...defaults, ...(fromTransform || {}) }, defaults);
  const to = normalizeObjectTransform({ ...defaults, ...(toTransform || {}) }, defaults);
  const result = {};

  Object.keys(from).forEach((key) => {
    result[key] = roundTransformValue(THREE.MathUtils.lerp(from[key], to[key], t));
  });

  return result;
}

function interpolateDebugCamera(fromCamera, toCamera, t) {
  if (!fromCamera || !toCamera) {
    return toCamera || fromCamera || serializeCamera();
  }

  return {
    position: interpolateDebugArray(fromCamera.position, toCamera.position, t),
    target: interpolateDebugArray(fromCamera.target, toCamera.target, t),
    zoom: THREE.MathUtils.lerp(fromCamera.zoom || 1, toCamera.zoom || 1, t),
  };
}

function interpolateDebugArray(fromArray = [], toArray = [], t) {
  return [0, 1, 2].map((index) => THREE.MathUtils.lerp(fromArray[index] || 0, toArray[index] || 0, t));
}

function interpolateDebugWaterColors(fromColors = waterColors, toColors = waterColors, t) {
  return Object.fromEntries(
    Object.keys(waterColorDefaults).map((key) => {
      const fromColor = new THREE.Color(normalizeHexColor(fromColors[key], waterColorDefaults[key]));
      const toColor = new THREE.Color(normalizeHexColor(toColors[key], waterColorDefaults[key]));
      return [key, `#${fromColor.lerp(toColor, t).getHexString()}`];
    })
  );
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

function startSelectionFlash(editableObject) {
  restoreSelectionFlash();

  if (!editableObject?.mesh) {
    return;
  }

  selectionFlash = {
    editableObject,
    startTime: clock.elapsedTime,
    duration: 1.25,
  };
}

function updateSelectionFlash(time) {
  if (!selectionFlash?.editableObject?.mesh) {
    return;
  }

  const progress = (time - selectionFlash.startTime) / selectionFlash.duration;

  if (progress >= 1) {
    restoreSelectionFlash();
    return;
  }

  const pulse = Math.max(0, Math.sin(progress * Math.PI * 4));
  const highlight = new THREE.Color(progress < 0.5 ? 0x8dfff1 : 0xffd36a);
  tintObjectMaterials(selectionFlash.editableObject.mesh, highlight, pulse * 0.62);
}

function restoreSelectionFlash() {
  if (!selectionFlash?.editableObject?.mesh) {
    selectionFlash = null;
    return;
  }

  tintObjectMaterials(selectionFlash.editableObject.mesh, null, 0);
  selectionFlash = null;
}

function tintObjectMaterials(object, highlight, intensity) {
  const materials = Array.isArray(object?.material) ? object.material : [object?.material];

  materials.forEach((material) => {
    if (!material?.color) {
      return;
    }

    if (!material.userData.selectionBaseColor) {
      material.userData.selectionBaseColor = material.color.clone();
    }

    if (!highlight || intensity <= 0) {
      material.color.copy(material.userData.selectionBaseColor);
      return;
    }

    material.color.copy(material.userData.selectionBaseColor).lerp(highlight, intensity);
  });
}

function getDebugLayerObjects() {
  return [...debugLayerObjects].sort((a, b) => {
    const orderDelta = getDebugLayerOrder(b) - getDebugLayerOrder(a);
    return orderDelta || debugLayerObjects.indexOf(a) - debugLayerObjects.indexOf(b);
  });
}

function applyDebugLayerOrder(layerIds) {
  const requestedLayerIds = Array.isArray(layerIds) && layerIds.length ? layerIds : defaultDebugLayerOrder;

  const currentLayers = getDebugLayerObjects();
  const orderedObjects = [];
  const topRenderOrder = 100;
  const backgroundRenderOrder = 0;
  const renderOrderStep = 1;

  requestedLayerIds.forEach((id) => {
    const editableObject = debugLayerObjects.find((object) => object.id === id);

    if (editableObject && !orderedObjects.includes(editableObject)) {
      orderedObjects.push(editableObject);
    }
  });

  currentLayers.forEach((editableObject) => {
    if (!orderedObjects.includes(editableObject)) {
      orderedObjects.push(editableObject);
    }
  });

  let trailingBackgroundIndex = orderedObjects.length;

  while (
    trailingBackgroundIndex > 0 &&
    isDebugBackgroundLayer(orderedObjects[trailingBackgroundIndex - 1])
  ) {
    trailingBackgroundIndex -= 1;
  }

  orderedObjects.forEach((editableObject, index) => {
    const renderOrder =
      index >= trailingBackgroundIndex
        ? backgroundRenderOrder - (index - trailingBackgroundIndex) * renderOrderStep
        : topRenderOrder - index * renderOrderStep;
    setDebugLayerOrder(editableObject, renderOrder);
  });
}

function isDebugBackgroundLayer(editableObject) {
  return ['backgroundRidge', 'backgroundSky'].includes(editableObject?.id);
}

function setDebugLayerOrder(editableObject, renderOrder) {
  editableObject?.mesh?.traverse?.((node) => {
    node.renderOrder = renderOrder;
  });

  if (editableObject?.id === 'barco1') {
    boatFrontWaterTint.renderOrder = renderOrder + 0.2;
    boatFoam.renderOrder = renderOrder + 0.4;
  }
}

function getDebugLayerOrder(editableObject) {
  let renderOrder = editableObject?.mesh?.renderOrder || 0;

  editableObject?.mesh?.traverse?.((node) => {
    renderOrder = Math.max(renderOrder, node.renderOrder || 0);
  });

  return renderOrder;
}

function getDebugLayerName(editableObject) {
  const names = {
    barco1: 'Boat front',
    barco2: 'Boat back',
    fisherArm: 'Fisher arm',
    fishingRod: 'Fishing rod',
    fisherHead: 'Fisher head',
    fisherBody: 'Fisher body',
    fisherBackArm: 'Fisher back arm',
    backgroundRidge: 'Mountain ridge',
    backgroundSky: 'Sunset sky',
  };

  return names[editableObject?.id] || editableObject?.id || 'Layer';
}

function getDebugLayerInitial(editableObject) {
  return getDebugLayerName(editableObject)
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getDebugLayerThumbnailSource(editableObject) {
  return editableObject?.thumbnail || '';
}

function hasObjectVariants(editableObject) {
  return Array.isArray(editableObject?.variants) && editableObject.variants.length > 1;
}

function applyObjectVariant(editableObject, variantIndex) {
  if (!hasObjectVariants(editableObject)) {
    return;
  }

  const nextIndex = THREE.MathUtils.clamp(Math.trunc(variantIndex), 0, editableObject.variants.length - 1);
  const variant = editableObject.variants[nextIndex];

  if (!variant?.texture) {
    return;
  }

  editableObject.variantIndex = nextIndex;
  const materials = Array.isArray(editableObject.mesh.material)
    ? editableObject.mesh.material
    : [editableObject.mesh.material];

  materials.forEach((material) => {
    if (!material) {
      return;
    }

    material.map = variant.texture;
    material.needsUpdate = true;
  });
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
    rotating: null,
    overlay: null,
    moveHandle: null,
    rotationControls: null,
    variantControls: null,
    connectionHandle: null,
    lastPick: null,
    setMoveEnabled,
    setResizeEnabled,
    setConnectionPointsEnabled,
    selectObject,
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
    <div class="object-rotation-controls" hidden>
      <button class="object-rotation-button object-rotation-button--left" type="button" aria-label="Girar anti-horario">&larr;</button>
      <button class="object-rotation-button object-rotation-button--right" type="button" aria-label="Girar horario">&rarr;</button>
    </div>
    <div class="object-variant-tabs" hidden></div>
    <button class="object-move-handle" type="button" aria-label="Mover objeto"></button>
    <button class="object-selection__handle object-selection__handle--nw" type="button" data-corner="nw" aria-label="Redimensionar canto superior esquerdo"></button>
    <button class="object-selection__handle object-selection__handle--ne" type="button" data-corner="ne" aria-label="Redimensionar canto superior direito"></button>
    <button class="object-selection__handle object-selection__handle--sw" type="button" data-corner="sw" aria-label="Redimensionar canto inferior esquerdo"></button>
    <button class="object-selection__handle object-selection__handle--se" type="button" data-corner="se" aria-label="Redimensionar canto inferior direito"></button>
  `;
  document.body.appendChild(editor.overlay);
  editor.moveHandle = editor.overlay.querySelector('.object-move-handle');
  editor.rotationControls = editor.overlay.querySelector('.object-rotation-controls');
  editor.variantControls = editor.overlay.querySelector('.object-variant-tabs');
  ['pointerdown', 'pointerup', 'click'].forEach((eventName) => {
    editor.variantControls.addEventListener(eventName, (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
  });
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
  editor.moveHandle.addEventListener('pointerdown', handleMovePointerDown);
  editor.connectionHandle.addEventListener('pointerdown', handleConnectionPointPointerDown);

  editor.overlay.querySelectorAll('.object-selection__handle').forEach((handle) => {
    handle.addEventListener('pointerdown', handleResizePointerDown);
  });
  setupRotationButton(editor.overlay.querySelector('.object-rotation-button--left'), 1);
  setupRotationButton(editor.overlay.querySelector('.object-rotation-button--right'), -1);

  document.body.classList.toggle('object-editor-active', editor.moveEnabled);

  if (editor.moveEnabled) {
    selectObject(editableObjects[0], false);
  }

  editor.overlay.classList.toggle('object-selection--resize', editor.resizeEnabled);
  return editor;

  function selectObject(editableObject, shouldFlash = true) {
    const changed = editor.selected !== editableObject;
    editor.selected = editableObject;

    if (changed && shouldFlash) {
      startSelectionFlash(editableObject);
    }

    window.updateDebugLayerList?.();
  }

  function setupRotationButton(button, direction) {
    button.addEventListener('pointerdown', (event) => {
      if (!editor.moveEnabled || !editor.selected || event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      button.setPointerCapture(event.pointerId);
      startRotatingObject(button, direction, event.pointerId);
    });

    button.addEventListener('pointerup', stopRotatingObject);
    button.addEventListener('pointercancel', stopRotatingObject);
    button.addEventListener('lostpointercapture', stopRotatingObject);
  }

  function startRotatingObject(button, direction, pointerId) {
    stopRotatingObject();
    controls.enabled = false;
    rotateSelectedObject(direction);

    const repeatDelay = 260;
    const repeatInterval = 45;
    const delayId = window.setTimeout(() => {
      const intervalId = window.setInterval(() => {
        rotateSelectedObject(direction);
      }, repeatInterval);

      editor.rotating = {
        button,
        pointerId,
        delayId: null,
        intervalId,
      };
    }, repeatDelay);

    editor.rotating = {
      button,
      pointerId,
      delayId,
      intervalId: null,
    };
  }

  function stopRotatingObject() {
    if (!editor.rotating) {
      return;
    }

    window.clearTimeout(editor.rotating.delayId);
    window.clearInterval(editor.rotating.intervalId);

    try {
      editor.rotating.button.releasePointerCapture(editor.rotating.pointerId);
    } catch {
      // Pointer capture can already be released by the browser.
    }

    editor.rotating = null;
    controls.enabled = true;
    saveObjectTransforms();
  }

  function rotateSelectedObject(direction) {
    if (!hasConnectionPoint(editor.selected)) {
      return;
    }

    const rotationStep = THREE.MathUtils.degToRad(5);
    editor.selected.transform.rotationZ += direction * rotationStep;
    editor.selected.apply(0, 0);
    saveObjectTransformsSoon();
    updateObjectEditorOverlay();
  }

  function setMoveEnabled(enabled) {
    editor.moveEnabled = enabled;
    document.body.classList.toggle('object-editor-active', enabled);

    if (enabled && !editor.selected) {
      selectObject(editableObjects[0], false);
    }

    if (!enabled) {
      stopObjectInteraction();
      stopRotatingObject();
      selectObject(null, false);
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
        layerOrder: getDebugLayerObjects().map((editableObject) => editableObject.id),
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
      selectObject(null);
      updateObjectEditorOverlay();
      return;
    }

    const editableObject = getDragTargetFromCandidates(candidates);
    event.preventDefault();
    event.stopPropagation();
    selectObject(cyclePickedObject(event, getSelectableCandidates(candidates)));
    updateObjectEditorOverlay();
  }

  function handleMovePointerDown(event) {
    if (!editor.moveEnabled || !editor.selected || event.button !== 0) {
      return;
    }

    const editableObject = editor.selected;
    const worldPosition = getEditableObjectWorldPosition(editableObject);
    const startPoint = getPointerPointOnCameraPlane(event, worldPosition);

    if (!startPoint) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    editor.moveHandle.setPointerCapture(event.pointerId);
    controls.enabled = false;
    editor.dragging = {
      pointerId: event.pointerId,
      editableObject,
      startClientX: event.clientX,
      startClientY: event.clientY,
      moved: false,
      startPoint,
      startTransform: { ...editableObject.transform },
      plane: getCameraDragPlane(worldPosition),
    };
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
    const { editableObject, startPoint, startTransform } = editor.dragging;
    const movedDistance = distance2d(
      editor.dragging.startClientX,
      editor.dragging.startClientY,
      event.clientX,
      event.clientY
    );

    if (movedDistance > 4) {
      editor.dragging.moved = true;
    }

    const currentPoint = getPointerPointOnPlane(event, editor.dragging.plane);

    if (!currentPoint) {
      return;
    }

    const delta = getDragDelta(editableObject, currentPoint, startPoint);
    editableObject.transform.x = startTransform.x + delta.x;
    editableObject.transform.y = startTransform.y + delta.y;
    editableObject.transform.z = startTransform.z + delta.z;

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

    stopObjectInteraction();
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
    stopRotatingObject();

    if (editor.dragging) {
      try {
        editor.moveHandle.releasePointerCapture(editor.dragging.pointerId);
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
  const selectableCandidates = getSelectableCandidates(candidates);
  const targetCandidates = selectableCandidates.length ? selectableCandidates : candidates;

  if (objectEditor.selected && targetCandidates.includes(objectEditor.selected)) {
    return objectEditor.selected;
  }

  return targetCandidates[0];
}

function getSelectableCandidates(candidates) {
  const pinnedCandidates = getPinnedObjectCandidates(candidates);
  return pinnedCandidates.length ? pinnedCandidates : candidates;
}

function getPinnedObjectCandidates(candidates) {
  return candidates.filter(hasConnectionPoint);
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

  let foregroundHits = hitObjects;

  if (foregroundHits.length > 1) {
    foregroundHits = foregroundHits.filter((object) => object.id !== 'backgroundSky');
  }

  if (foregroundHits.length > 1) {
    foregroundHits = foregroundHits.filter((object) => object.id !== 'backgroundRidge');
  }

  if (!foregroundHits.length) {
    foregroundHits = hitObjects;
  }

  return foregroundHits.sort((a, b) => {
    const renderDelta = getDebugLayerOrder(b) - getDebugLayerOrder(a);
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

function getDragDelta(editableObject, currentPoint, startPoint) {
  const parent = getConnectionParent(editableObject);

  if (parent === platform) {
    return currentPoint.clone().sub(startPoint);
  }

  parent.updateMatrixWorld(true);
  const currentLocalPoint = parent.worldToLocal(currentPoint.clone());
  const startLocalPoint = parent.worldToLocal(startPoint.clone());
  return currentLocalPoint.sub(startLocalPoint);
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
  const anchor = getEditableObjectConnectionLocalPosition(editableObject);
  parent.updateMatrixWorld(true);
  return parent.localToWorld(anchor);
}

function getEditableObjectConnectionLocalPosition(editableObject) {
  return getConnectionOriginOffset(editableObject).add(getTransformAnchor(editableObject.transform));
}

function getConnectionOriginOffset(editableObject) {
  if (editableObject?.pivot?.parent === fisherRig && editableObject.id !== 'fisherBody') {
    return getFisherBodyVisualOffset();
  }

  return new THREE.Vector3();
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
  const offset = visualLocalCenter
    .clone()
    .sub(getConnectionOriginOffset(editableObject))
    .sub(nextAnchor)
    .applyMatrix4(inverseRotation);

  if (editableObject.id === 'fisherBody') {
    transform.x = nextAnchor.x + offset.x;
    transform.y = nextAnchor.y + offset.y;
    transform.z = nextAnchor.z + offset.z;
    return;
  }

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
  updateObjectRotationControls(editableObject, shouldShow);
  updateObjectVariantControls(editableObject, shouldShow);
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
    updateObjectRotationControls(editableObject, false);
    updateObjectVariantControls(editableObject, false);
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

function updateObjectRotationControls(editableObject, selectionVisible) {
  if (!objectEditor?.rotationControls) {
    return;
  }

  objectEditor.rotationControls.hidden = !(selectionVisible && hasConnectionPoint(editableObject));
}

function updateObjectVariantControls(editableObject, selectionVisible) {
  if (!objectEditor?.variantControls) {
    return;
  }

  const shouldShow = selectionVisible && hasObjectVariants(editableObject);
  objectEditor.variantControls.hidden = !shouldShow;

  if (!shouldShow) {
    objectEditor.variantControls.replaceChildren();
    objectEditor.variantControls.dataset.objectId = '';
    return;
  }

  if (objectEditor.variantControls.dataset.objectId !== editableObject.id) {
    objectEditor.variantControls.replaceChildren(
      ...editableObject.variants.map((variant, index) => {
        const button = document.createElement('button');
        button.className = 'object-variant-tab';
        button.type = 'button';
        button.textContent = variant.label || `${index + 1}`;
        button.title = `Variação ${index + 1}`;
        button.setAttribute('aria-label', `Usar variação ${index + 1}`);
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          event.stopPropagation();
        });
        button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          applyObjectVariant(editableObject, index);
          updateObjectVariantControls(editableObject, true);
          updateDebugObjectOutput();
        });
        return button;
      })
    );
    objectEditor.variantControls.dataset.objectId = editableObject.id;
  }

  [...objectEditor.variantControls.querySelectorAll('.object-variant-tab')].forEach((button, index) => {
    const isActive = index === (editableObject.variantIndex || 0);
    button.classList.toggle('object-variant-tab--active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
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
  let layerPointerDrag = null;
  let suppressLayerClick = false;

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
    <nav class="debug-tabs" aria-label="Debug tabs">
      <button class="debug-tab" type="button" data-debug-tab="tools">Tools</button>
      <button class="debug-tab" type="button" data-debug-tab="layers">Layers</button>
      <button class="debug-tab" type="button" data-debug-tab="animation">Animation</button>
    </nav>
    <div class="debug-panel__body">
      <section class="debug-tab-panel" data-debug-panel="tools">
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
          <button class="debug-apply-objects" type="button">Atualizar JSON</button>
          <button class="debug-copy-objects" type="button">Copiar propriedades</button>
        </div>
        <textarea class="debug-object-output" rows="7" readonly aria-label="Propriedades dos objetos"></textarea>
        <button class="debug-reset-camera" type="button">Reset camera</button>
      </section>
      <section class="debug-tab-panel debug-layers" data-debug-panel="layers" hidden>
        <div class="debug-layers__note">Front to back by current render order. Drag to reorder.</div>
        <div class="debug-layer-list" aria-label="Scene layers"></div>
      </section>
      <section class="debug-tab-panel debug-animation" data-debug-panel="animation" hidden>
        <div class="debug-animation__top">
          <label class="debug-field">
            <span>Animação</span>
            <select class="debug-animation-select" aria-label="Selecionar animacao"></select>
          </label>
          <button class="debug-animation-new" type="button">Nova</button>
          <button class="debug-animation-delete" type="button">Excluir</button>
        </div>
        <label class="debug-field">
          <span>Nome</span>
          <input class="debug-animation-name" type="text" maxlength="42" />
        </label>
        <div class="debug-animation__toolbar">
          <button class="debug-animation-play" type="button">Play</button>
          <button class="debug-animation-stop" type="button">Stop</button>
          <button class="debug-animation-snapshot" type="button">Snapshot</button>
        </div>
        <div class="debug-timeline" aria-label="Linha do tempo de snapshots">
          <div class="debug-timeline__track"></div>
        </div>
      </section>
      <p class="debug-status" aria-live="polite"></p>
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
  const tabButtons = [...panel.querySelectorAll('.debug-tab')];
  const tabPanels = [...panel.querySelectorAll('.debug-tab-panel')];
  const layerList = panel.querySelector('.debug-layer-list');
  const animationSelect = panel.querySelector('.debug-animation-select');
  const animationNameInput = panel.querySelector('.debug-animation-name');
  const newAnimationButton = panel.querySelector('.debug-animation-new');
  const deleteAnimationButton = panel.querySelector('.debug-animation-delete');
  const playAnimationButton = panel.querySelector('.debug-animation-play');
  const stopAnimationButton = panel.querySelector('.debug-animation-stop');
  const snapshotButton = panel.querySelector('.debug-animation-snapshot');
  const timelineTrack = panel.querySelector('.debug-timeline__track');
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
  renderDebugLayers();
  ensureActiveDebugAnimation();
  renderAnimationUi();
  setActiveDebugTab(debugState.activeDebugTab);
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
    showDebugStatus('JSON atualizado. Copie e aplique no codigo para persistir.');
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

  tabButtons.forEach((tabButton) => {
    tabButton.addEventListener('click', () => {
      setActiveDebugTab(tabButton.dataset.debugTab);
    });
  });

  animationSelect.addEventListener('change', () => {
    stopDebugAnimationPlayback(false);
    saveDebugState({ activeAnimationId: animationSelect.value });
    renderAnimationUi();
  });

  animationNameInput.addEventListener('input', () => {
    const animation = getActiveDebugAnimation();

    if (!animation) {
      return;
    }

    animation.name = animationNameInput.value.trim() || 'Animation';
    saveDebugState({ animations: debugState.animations });
    syncAnimationSelectLabels();
  });

  newAnimationButton.addEventListener('click', () => {
    stopDebugAnimationPlayback(false);
    const animation = createDebugAnimation(`Animation ${debugState.animations.length + 1}`);
    debugState.animations.push(animation);
    saveDebugState({
      animations: debugState.animations,
      activeAnimationId: animation.id,
      activeDebugTab: 'animation',
    });
    renderAnimationUi();
    animationNameInput.focus();
    animationNameInput.select();
    showDebugStatus('Nova animacao criada.');
  });

  deleteAnimationButton.addEventListener('click', () => {
    const animation = getActiveDebugAnimation();

    if (!animation) {
      return;
    }

    stopDebugAnimationPlayback(false);
    debugState.animations = debugState.animations.filter((item) => item.id !== animation.id);

    if (!debugState.animations.length) {
      debugState.animations.push(createDebugAnimation('Animation 1'));
    }

    saveDebugState({
      animations: debugState.animations,
      activeAnimationId: debugState.animations[0].id,
    });
    renderAnimationUi();
    showDebugStatus('Animacao excluida.');
  });

  snapshotButton.addEventListener('click', () => {
    const animation = ensureActiveDebugAnimation();
    const snapshot = createDebugSnapshot(animation.snapshots.length);
    animation.snapshots.push(snapshot);
    saveDebugState({ animations: debugState.animations, activeAnimationId: animation.id });
    renderAnimationUi();
    showDebugStatus('Snapshot salvo.');
  });

  playAnimationButton.addEventListener('click', () => {
    const animation = getActiveDebugAnimation();

    if (!startDebugAnimationPlayback(animation)) {
      showDebugStatus('Crie ao menos um snapshot.');
      return;
    }

    showDebugStatus(animation.snapshots.length > 1 ? 'Reproduzindo animacao.' : 'Snapshot aplicado.');
  });

  stopAnimationButton.addEventListener('click', () => {
    stopDebugAnimationPlayback(false);
    showDebugStatus('Animacao parada.');
  });

  controls.addEventListener('change', () => {
    if (!isLocalDebug || debugAnimationPlayback.playing) {
      return;
    }

    useSavedCamera = true;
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

  function setActiveDebugTab(tab) {
    const activeTab = ['tools', 'layers', 'animation'].includes(tab) ? tab : 'tools';

    tabButtons.forEach((tabButton) => {
      const isActive = tabButton.dataset.debugTab === activeTab;
      tabButton.classList.toggle('debug-tab--active', isActive);
      tabButton.setAttribute('aria-selected', String(isActive));
    });

    tabPanels.forEach((tabPanel) => {
      tabPanel.hidden = tabPanel.dataset.debugPanel !== activeTab;
    });

    if (activeTab === 'layers') {
      renderDebugLayers();
    }

    panel.classList.toggle('debug-panel--animation', activeTab === 'animation');
    panel.classList.toggle('debug-panel--layers', activeTab === 'layers');
    saveDebugState({ activeDebugTab: activeTab });
    requestAnimationFrame(() => clampPanelToViewport(panel));
  }

  window.updateDebugLayerList = () => {
    if (debugState.activeDebugTab === 'layers') {
      renderDebugLayers();
    }
  };

  window.updateDebugObjectOutput = () => {
    objectOutput.value = objectEditor.getExportText();
  };

  window.syncDebugAnimationPlayback = () => {
    const isPlaying = debugAnimationPlayback.playing;
    const activeAnimation = getActiveDebugAnimation();
    playAnimationButton.textContent = isPlaying ? 'Playing' : 'Play';
    playAnimationButton.disabled = isPlaying || !activeAnimation?.snapshots.length;
    stopAnimationButton.disabled = !isPlaying;

    [...timelineTrack.querySelectorAll('.debug-snapshot')].forEach((node, index) => {
      node.classList.toggle(
        'debug-snapshot--playing',
        isPlaying &&
          debugAnimationPlayback.animationId === debugState.activeAnimationId &&
          index === debugAnimationPlayback.segmentIndex
      );
    });
  };

  function ensureActiveDebugAnimation() {
    if (!debugState.animations.length) {
      const animation = createDebugAnimation('Animation 1');
      debugState.animations.push(animation);
      debugState.activeAnimationId = animation.id;
      saveDebugState({ animations: debugState.animations, activeAnimationId: animation.id });
      return animation;
    }

    const activeAnimation = getActiveDebugAnimation();

    if (activeAnimation) {
      return activeAnimation;
    }

    debugState.activeAnimationId = debugState.animations[0].id;
    saveDebugState({ activeAnimationId: debugState.activeAnimationId });
    return debugState.animations[0];
  }

  function getActiveDebugAnimation() {
    return getDebugAnimationById(debugState.activeAnimationId);
  }

  function createDebugAnimation(name) {
    return {
      id: createDebugId('animation'),
      name,
      snapshots: [],
    };
  }

  function createDebugSnapshot(index) {
    return {
      id: createDebugId('snapshot'),
      label: `${index + 1}`,
      duration: 1,
      thumbnail: makeDebugSnapshotThumbnail(),
      state: captureDebugSceneState(),
    };
  }

  function renderDebugLayers() {
    layerList.replaceChildren(
      ...getDebugLayerObjects().map((editableObject, index) => createDebugLayerItem(editableObject, index))
    );
  }

  function createDebugLayerItem(editableObject, index) {
    const item = document.createElement('div');
    item.className = 'debug-layer-item';
    item.role = 'button';
    item.tabIndex = 0;
    item.dataset.layerId = editableObject.id;
    item.classList.toggle('debug-layer-item--active', objectEditor.selected === editableObject);

    const thumb = document.createElement('span');
    thumb.className = 'debug-layer-thumb';
    const thumbnailSource = getDebugLayerThumbnailSource(editableObject);

    if (thumbnailSource) {
      const image = document.createElement('img');
      image.src = thumbnailSource;
      image.alt = '';
      thumb.appendChild(image);
    } else {
      thumb.classList.add('debug-layer-thumb--shape');
      thumb.textContent = getDebugLayerInitial(editableObject);
    }

    const text = document.createElement('span');
    text.className = 'debug-layer-text';

    const name = document.createElement('span');
    name.className = 'debug-layer-name';
    name.textContent = getDebugLayerName(editableObject);

    const meta = document.createElement('span');
    meta.className = 'debug-layer-meta';
    meta.textContent = `${editableObject.id} · order ${getDebugLayerOrder(editableObject).toFixed(2)}`;

    const rank = document.createElement('span');
    rank.className = 'debug-layer-rank';
    rank.textContent = `${index + 1}`;

    text.append(name, meta);
    item.append(thumb, text, rank);
    item.addEventListener('pointerdown', (event) => {
      startLayerPointerDrag(event, editableObject, item);
    });
    item.addEventListener('click', () => {
      if (suppressLayerClick) {
        return;
      }

      selectDebugLayerItem(editableObject);
    });
    item.addEventListener('keydown', (event) => {
      if (!['Enter', ' '].includes(event.key)) {
        return;
      }

      event.preventDefault();
      selectDebugLayerItem(editableObject);
    });

    return item;
  }

  window.addEventListener('pointermove', updateLayerPointerDrag);
  window.addEventListener('pointerup', finishLayerPointerDrag);
  window.addEventListener('pointercancel', cancelLayerPointerDrag);

  function startLayerPointerDrag(event, editableObject, item) {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    item.setPointerCapture?.(event.pointerId);
    layerPointerDrag = {
      pointerId: event.pointerId,
      sourceId: editableObject.id,
      startX: event.clientX,
      startY: event.clientY,
      item,
      targetId: null,
      targetPlacement: 'before',
      dragging: false,
    };
  }

  function updateLayerPointerDrag(event) {
    if (!layerPointerDrag || layerPointerDrag.pointerId !== event.pointerId) {
      return;
    }

    const movedDistance = distance2d(layerPointerDrag.startX, layerPointerDrag.startY, event.clientX, event.clientY);

    if (movedDistance > 6) {
      layerPointerDrag.dragging = true;
      layerPointerDrag.item.classList.add('debug-layer-item--dragging');
    }

    if (!layerPointerDrag.dragging) {
      return;
    }

    event.preventDefault();
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.debug-layer-item');
    layerList.querySelectorAll('.debug-layer-item--drop-before, .debug-layer-item--drop-after').forEach((layerItem) => {
      if (layerItem !== target) {
        layerItem.classList.remove('debug-layer-item--drop-before', 'debug-layer-item--drop-after');
      }
    });

    if (!target || target.dataset.layerId === layerPointerDrag.sourceId) {
      layerPointerDrag.targetId = null;
      layerPointerDrag.targetPlacement = 'before';
      return;
    }

    const targetRect = target.getBoundingClientRect();
    const targetPlacement = event.clientY > targetRect.top + targetRect.height / 2 ? 'after' : 'before';
    target.classList.toggle('debug-layer-item--drop-before', targetPlacement === 'before');
    target.classList.toggle('debug-layer-item--drop-after', targetPlacement === 'after');
    layerPointerDrag.targetId = target.dataset.layerId;
    layerPointerDrag.targetPlacement = targetPlacement;
  }

  function finishLayerPointerDrag(event) {
    if (!layerPointerDrag || layerPointerDrag.pointerId !== event.pointerId) {
      return;
    }

    const { sourceId, targetId, targetPlacement, dragging, item } = layerPointerDrag;
    item.releasePointerCapture?.(event.pointerId);
    cancelLayerPointerDrag();

    suppressLayerClick = true;
    window.setTimeout(() => {
      suppressLayerClick = false;
    }, 0);

    if (dragging && targetId) {
      reorderDebugLayer(sourceId, targetId, targetPlacement);
      return;
    }

    const editableObject = editableObjects.find((object) => object.id === sourceId);
    selectDebugLayerItem(editableObject);
  }

  function cancelLayerPointerDrag() {
    layerPointerDrag = null;
    layerList.querySelectorAll('.debug-layer-item').forEach((layerItem) => {
      layerItem.classList.remove(
        'debug-layer-item--dragging',
        'debug-layer-item--drop-before',
        'debug-layer-item--drop-after'
      );
    });
  }

  function selectDebugLayerItem(editableObject) {
    if (editableObjects.includes(editableObject)) {
      objectEditor.selectObject(editableObject);
    } else {
      objectEditor.selectObject(null, false);
    }

    updateObjectEditorOverlay();
    renderDebugLayers();
    showDebugStatus(`Selected ${getDebugLayerName(editableObject)}.`);
  }

  function reorderDebugLayer(sourceId, targetId, placement = 'before') {
    const layerIds = getDebugLayerObjects().map((editableObject) => editableObject.id);
    const sourceIndex = layerIds.indexOf(sourceId);

    if (sourceIndex < 0 || sourceId === targetId) {
      return;
    }

    const [sourceLayer] = layerIds.splice(sourceIndex, 1);
    const targetIndex = layerIds.indexOf(targetId);

    if (targetIndex < 0) {
      return;
    }

    layerIds.splice(placement === 'after' ? targetIndex + 1 : targetIndex, 0, sourceLayer);
    applyDebugLayerOrder(layerIds);

    const movedObject = debugLayerObjects.find((editableObject) => editableObject.id === sourceId);

    if (editableObjects.includes(movedObject)) {
      objectEditor.selectObject(movedObject);
    } else {
      objectEditor.selectObject(null, false);
    }

    updateObjectEditorOverlay();
    updateDebugObjectOutput();
    renderDebugLayers();
    showDebugStatus(`Moved ${getDebugLayerName(movedObject)}.`);
  }

  function renderAnimationUi() {
    const animation = ensureActiveDebugAnimation();
    syncAnimationSelectLabels();
    animationSelect.value = animation.id;
    animationNameInput.value = animation.name;
    deleteAnimationButton.disabled = debugState.animations.length <= 1;
    playAnimationButton.disabled = debugAnimationPlayback.playing || animation.snapshots.length === 0;
    stopAnimationButton.disabled = !debugAnimationPlayback.playing;
    renderTimeline(animation);
    window.syncDebugAnimationPlayback?.();
  }

  function syncAnimationSelectLabels() {
    animationSelect.replaceChildren();

    debugState.animations.forEach((animation) => {
      const option = document.createElement('option');
      option.value = animation.id;
      option.textContent = animation.name;
      animationSelect.appendChild(option);
    });
  }

  function renderTimeline(animation) {
    timelineTrack.replaceChildren();

    if (!animation.snapshots.length) {
      const empty = document.createElement('div');
      empty.className = 'debug-timeline__empty';
      empty.textContent = 'Sem snapshots';
      timelineTrack.appendChild(empty);
      return;
    }

    animation.snapshots.forEach((snapshot, index) => {
      const item = document.createElement('div');
      item.className = 'debug-snapshot';
      item.dataset.snapshotId = snapshot.id;

      const thumb = document.createElement('button');
      thumb.className = 'debug-snapshot__thumb';
      thumb.type = 'button';
      thumb.title = `Aplicar snapshot ${index + 1}`;

      if (snapshot.thumbnail) {
        thumb.style.backgroundImage = `url("${snapshot.thumbnail}")`;
      } else {
        thumb.textContent = `${index + 1}`;
      }

      thumb.addEventListener('click', () => {
        stopDebugAnimationPlayback(false);
        applyDebugSceneState(snapshot.state);
        showDebugStatus(`Snapshot ${index + 1} aplicado.`);
      });

      const label = document.createElement('div');
      label.className = 'debug-snapshot__label';
      label.textContent = `#${index + 1}`;

      const remove = document.createElement('button');
      remove.className = 'debug-snapshot__remove';
      remove.type = 'button';
      remove.title = `Excluir snapshot ${index + 1}`;
      remove.setAttribute('aria-label', `Excluir snapshot ${index + 1}`);
      remove.textContent = 'x';
      remove.addEventListener('click', () => {
        stopDebugAnimationPlayback(false);
        animation.snapshots = animation.snapshots.filter((itemSnapshot) => itemSnapshot.id !== snapshot.id);
        animation.snapshots.forEach((itemSnapshot, nextIndex) => {
          itemSnapshot.label = `${nextIndex + 1}`;
        });
        saveDebugState({ animations: debugState.animations });
        renderAnimationUi();
        showDebugStatus('Snapshot excluido.');
      });

      item.append(thumb, label, remove);
      timelineTrack.appendChild(item);

      if (index < animation.snapshots.length - 1) {
        timelineTrack.appendChild(createDurationControl(animation, snapshot, index));
      }
    });
  }

  function createDurationControl(animation, snapshot, index) {
    const wrapper = document.createElement('label');
    wrapper.className = 'debug-duration';

    const text = document.createElement('span');
    text.textContent = 'Tempo';

    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0.05';
    input.max = '60';
    input.step = '0.05';
    input.value = normalizeSnapshotDuration(snapshot.duration).toFixed(2);
    input.title = `Tempo do snapshot ${index + 1} ate o proximo`;

    input.addEventListener('change', () => {
      snapshot.duration = normalizeSnapshotDuration(Number(input.value));
      saveDebugState({ animations: debugState.animations });
      renderAnimationUi();
    });

    wrapper.append(text, input);
    return wrapper;
  }

  function positionPanel(node) {
    const width = debugState.activeDebugTab === 'animation' ? 720 : debugState.activeDebugTab === 'layers' ? 360 : 320;
    const height = 260;
    const x = Number.isFinite(debugState.panelX) ? debugState.panelX : window.innerWidth - width - 18;
    const y = Number.isFinite(debugState.panelY) ? debugState.panelY : window.innerHeight - height - 18;
    node.style.left = `${THREE.MathUtils.clamp(x, 12, window.innerWidth - 120)}px`;
    node.style.top = `${THREE.MathUtils.clamp(y, 12, window.innerHeight - 80)}px`;
    requestAnimationFrame(() => clampPanelToViewport(node));
  }

  function clampPanelToViewport(node) {
    const x = THREE.MathUtils.clamp(node.offsetLeft, 8, Math.max(8, window.innerWidth - node.offsetWidth - 8));
    const y = THREE.MathUtils.clamp(node.offsetTop, 8, Math.max(8, window.innerHeight - node.offsetHeight - 8));
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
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

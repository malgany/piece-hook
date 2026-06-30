import { evaluateSelection, getCaptureHints, getRiskForCount, hasAnyValidCapture } from "./scoring.js";

const DEFAULT_TARGET = 600;
const DEFAULT_TURNS = 3;
const INITIAL_FISH_COUNT = 5;

const FACE_NAMES = {
  1: "Dourado",
  2: "Azul",
  3: "Verde",
  4: "Roxo",
  5: "Prateado",
  6: "Vermelho"
};

function cloneState(state) {
  return {
    ...state,
    currentFish: state.currentFish.map((fish) => ({ ...fish })),
    selectedFishIds: [...state.selectedFishIds],
    messageLog: [...state.messageLog]
  };
}

function addLog(state, message) {
  return {
    ...state,
    messageLog: [message, ...state.messageLog].slice(0, 12)
  };
}

function createFish(face, id) {
  return {
    id,
    face,
    name: FACE_NAMES[face]
  };
}

function randomFace(rng) {
  return Math.floor(rng() * 6) + 1;
}

function generateFish(count, rng, firstId) {
  return Array.from({ length: count }, (_, index) => createFish(randomFace(rng), firstId + index));
}

function selectedFaces(state) {
  const selectedIds = new Set(state.selectedFishIds);
  return state.currentFish.filter((fish) => selectedIds.has(fish.id)).map((fish) => fish.face);
}

function finishTurnAfterBust(state) {
  const turnsRemaining = state.turnsRemaining - 1;
  const nextState = {
    ...state,
    turnsRemaining,
    basketScore: 0,
    currentFish: [],
    selectedFishIds: [],
    perfectShoal: false,
    status: turnsRemaining <= 0 && state.securedScore < state.phaseTarget ? "lost" : "idle"
  };

  if (nextState.status === "lost") {
    return addLog(nextState, "Run perdida: os turnos acabaram antes da meta.");
  }

  return addLog(nextState, `Cardume escapou. Cesto perdido. Turnos restantes: ${turnsRemaining}.`);
}

export function createInitialState(options = {}) {
  return {
    phaseTarget: options.phaseTarget ?? DEFAULT_TARGET,
    turnsRemaining: options.turnsRemaining ?? DEFAULT_TURNS,
    securedScore: 0,
    basketScore: 0,
    currentFish: [],
    selectedFishIds: [],
    status: "idle",
    messageLog: ["Clique em Arremessar para comecar a pescaria."],
    nextFishId: 1,
    perfectShoal: false,
    lastCapture: null
  };
}

export function rollFish(state, rng = Math.random) {
  if (!["idle", "decision"].includes(state.status)) {
    return addLog(cloneState(state), "Nao e possivel arremessar agora.");
  }

  const fishCount = state.status === "idle" || state.perfectShoal ? INITIAL_FISH_COUNT : state.currentFish.length;
  if (fishCount <= 0) {
    return addLog(cloneState(state), "Nao ha peixes restantes para arriscar.");
  }
  const nextFish = generateFish(fishCount, rng, state.nextFishId);
  let nextState = {
    ...cloneState(state),
    currentFish: nextFish,
    selectedFishIds: [],
    status: "selecting",
    nextFishId: state.nextFishId + nextFish.length,
    perfectShoal: false,
    lastCapture: null
  };

  nextState = addLog(nextState, `Arremesso com ${nextFish.length} peixe(s): ${nextFish.map((fish) => fish.face).join(", ")}.`);

  if (!hasAnyValidCapture(nextFish.map((fish) => fish.face))) {
    return finishTurnAfterBust(nextState);
  }

  return nextState;
}

export function toggleFishSelection(state, fishId) {
  if (state.status !== "selecting") {
    return cloneState(state);
  }

  const selectedFishIds = state.selectedFishIds.includes(fishId)
    ? state.selectedFishIds.filter((id) => id !== fishId)
    : [...state.selectedFishIds, fishId];

  return {
    ...cloneState(state),
    selectedFishIds
  };
}

export function confirmCapture(state) {
  if (state.status !== "selecting") {
    return addLog(cloneState(state), "Arremesse antes de puxar peixes.");
  }

  const faces = selectedFaces(state);
  const result = evaluateSelection(faces);

  if (!result.valid) {
    return addLog(cloneState(state), "Selecao invalida. Escolha apenas uma captura pontuavel.");
  }

  const selectedIds = new Set(state.selectedFishIds);
  const remainingFish = state.currentFish.filter((fish) => !selectedIds.has(fish.id));
  const perfectShoal = remainingFish.length === 0;
  let nextState = {
    ...cloneState(state),
    basketScore: state.basketScore + result.score,
    currentFish: remainingFish,
    selectedFishIds: [],
    status: "decision",
    perfectShoal,
    lastCapture: result
  };

  const suffix = perfectShoal ? " Cardume perfeito: proximo risco volta para 5 peixes." : "";
  return addLog(nextState, `Puxou ${result.label} por ${result.score} ponto(s).${suffix}`);
}

export function bankCapture(state) {
  if (state.status !== "decision") {
    return addLog(cloneState(state), "Nao ha captura para guardar agora.");
  }

  const securedScore = state.securedScore + state.basketScore;
  const won = securedScore >= state.phaseTarget;
  let nextState = {
    ...cloneState(state),
    securedScore,
    basketScore: 0,
    currentFish: [],
    selectedFishIds: [],
    perfectShoal: false,
    status: won ? "won" : state.turnsRemaining - 1 <= 0 ? "lost" : "idle",
    turnsRemaining: state.turnsRemaining - 1
  };

  if (won) {
    return addLog(nextState, `Fase vencida com ${securedScore} ponto(s) no viveiro.`);
  }

  if (nextState.status === "lost") {
    return addLog(nextState, `Captura guardada, mas a meta nao foi batida. Total: ${securedScore}.`);
  }

  return addLog(nextState, `Captura guardada no viveiro. Total seguro: ${securedScore}.`);
}

export function restartGame(options = {}) {
  return createInitialState(options);
}

export function getGameView(state) {
  const riskCount = state.status === "decision"
    ? state.perfectShoal ? INITIAL_FISH_COUNT : state.currentFish.length
    : state.currentFish.length || INITIAL_FISH_COUNT;
  const selected = selectedFaces(state);
  const selection = evaluateSelection(selected);
  const currentFaces = state.currentFish.map((fish) => fish.face);

  return {
    ...cloneState(state),
    selectedFaces: selected,
    selectionScore: selection.valid ? selection.score : 0,
    selectionLabel: selected.length === 0 ? "Selecione uma captura" : selection.label,
    selectionValid: selected.length > 0 && selection.valid,
    risk: getRiskForCount(riskCount),
    riskCount,
    captureHints: getCaptureHints(currentFaces),
    canRoll: state.status === "idle",
    canConfirmCapture: state.status === "selecting" && selected.length > 0 && selection.valid,
    canBank: state.status === "decision",
    canRisk: state.status === "decision"
  };
}

export const GAME_CONSTANTS = {
  phaseTarget: DEFAULT_TARGET,
  turns: DEFAULT_TURNS,
  initialFishCount: INITIAL_FISH_COUNT,
  faceNames: FACE_NAMES
};

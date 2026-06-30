const SCORE_SINGLE = {
  1: 100,
  5: 50
};

const SCORE_TRIPLE = {
  1: 1000,
  2: 200,
  3: 300,
  4: 400,
  5: 500,
  6: 600
};

const RISK_BY_FISH_COUNT = {
  1: { chance: "66,7%", level: "Muito alto" },
  2: { chance: "44,4%", level: "Alto" },
  3: { chance: "27,8%", level: "Medio" },
  4: { chance: "15,7%", level: "Baixo" },
  5: { chance: "4,6%", level: "Baixo" }
};

function sortFaces(faces) {
  return [...faces].sort((a, b) => a - b);
}

function sameFaces(faces) {
  return faces.every((face) => face === faces[0]);
}

function isSequence(faces, sequence) {
  const sorted = sortFaces(faces);
  return sequence.length === sorted.length && sequence.every((face, index) => face === sorted[index]);
}

function formatFaces(faces) {
  return sortFaces(faces).join("-");
}

function getDirectCombo(faces) {
  if (faces.length === 0) {
    return null;
  }

  if (faces.length === 1 && SCORE_SINGLE[faces[0]]) {
    return {
      type: "single",
      score: SCORE_SINGLE[faces[0]],
      label: `Peixe ${faces[0]} unico`
    };
  }

  if (faces.length === 5 && isSequence(faces, [1, 2, 3, 4, 5])) {
    return {
      type: "sequence",
      score: 750,
      label: "Sequencia 1-2-3-4-5"
    };
  }

  if (faces.length === 5 && isSequence(faces, [2, 3, 4, 5, 6])) {
    return {
      type: "sequence",
      score: 750,
      label: "Sequencia 2-3-4-5-6"
    };
  }

  if (faces.length >= 3 && faces.length <= 5 && sameFaces(faces)) {
    const face = faces[0];
    const multiplier = faces.length === 3 ? 1 : faces.length === 4 ? 2 : 3;
    return {
      type: `${faces.length}-kind`,
      score: SCORE_TRIPLE[face] * multiplier,
      label: `${faces.length} peixes ${face}`
    };
  }

  return null;
}

function facesForMask(faces, mask) {
  const selected = [];

  for (let index = 0; index < faces.length; index += 1) {
    if (mask & (1 << index)) {
      selected.push(faces[index]);
    }
  }

  return selected;
}

function evaluateMask(faces, mask, memo = new Map()) {
  if (mask === 0) {
    return { valid: true, score: 0, combos: [] };
  }

  if (memo.has(mask)) {
    return memo.get(mask);
  }

  let best = { valid: false, score: 0, combos: [] };

  for (let subset = mask; subset > 0; subset = (subset - 1) & mask) {
    const combo = getDirectCombo(facesForMask(faces, subset));

    if (!combo) {
      continue;
    }

    const rest = evaluateMask(faces, mask ^ subset, memo);

    if (!rest.valid) {
      continue;
    }

    const candidate = {
      valid: true,
      score: combo.score + rest.score,
      combos: [combo, ...rest.combos]
    };

    if (!best.valid || candidate.score > best.score) {
      best = candidate;
    }
  }

  memo.set(mask, best);
  return best;
}

export function evaluateSelection(faces) {
  if (!Array.isArray(faces) || faces.length === 0 || faces.length > 5) {
    return { valid: false, score: 0, combos: [], label: "Selecao invalida" };
  }

  const mask = (1 << faces.length) - 1;
  const result = evaluateMask(faces, mask);

  if (!result.valid) {
    return { valid: false, score: 0, combos: [], label: "Selecao sem captura valida" };
  }

  return {
    ...result,
    label: result.combos.map((combo) => combo.label).join(" + ")
  };
}

export function hasAnyValidCapture(faces) {
  if (!Array.isArray(faces) || faces.length === 0) {
    return false;
  }

  const maxMask = 1 << faces.length;

  for (let mask = 1; mask < maxMask; mask += 1) {
    if (evaluateSelection(facesForMask(faces, mask)).valid) {
      return true;
    }
  }

  return false;
}

export function getCaptureHints(faces) {
  if (!Array.isArray(faces) || faces.length === 0) {
    return [];
  }

  const seen = new Set();
  const hints = [];
  const maxMask = 1 << faces.length;

  for (let mask = 1; mask < maxMask; mask += 1) {
    const selectedFaces = facesForMask(faces, mask);
    const result = evaluateSelection(selectedFaces);

    if (!result.valid) {
      continue;
    }

    const key = `${formatFaces(selectedFaces)}:${result.score}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    hints.push({
      faces: sortFaces(selectedFaces),
      score: result.score,
      label: result.label
    });
  }

  return hints.sort((a, b) => b.score - a.score || b.faces.length - a.faces.length).slice(0, 6);
}

export function getRiskForCount(count) {
  return RISK_BY_FISH_COUNT[count] ?? { chance: "0%", level: "Sem risco" };
}

export const SCORING_RULES = {
  singles: SCORE_SINGLE,
  triples: SCORE_TRIPLE
};

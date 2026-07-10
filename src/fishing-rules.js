const assetUrl = (path) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;

export const CATCH_DEFINITIONS = Object.freeze({
  1: {
    face: 1,
    name: 'Peixe amarelo',
    asset: assetUrl('assets/catches/catch-01-yellow-fish.png'),
    singleScore: 100,
    tripleScore: 1000,
  },
  2: {
    face: 2,
    name: 'Bota velha',
    asset: assetUrl('assets/catches/catch-03-old-boot.png'),
    singleScore: 0,
    tripleScore: 200,
  },
  3: {
    face: 3,
    name: 'Patinho de borracha',
    asset: assetUrl('assets/catches/catch-04-rubber-duck.png'),
    singleScore: 0,
    tripleScore: 300,
  },
  4: {
    face: 4,
    name: 'Lata enferrujada',
    asset: assetUrl('assets/catches/catch-05-rusty-can.png'),
    singleScore: 0,
    tripleScore: 400,
  },
  5: {
    face: 5,
    name: 'Peixe vermelho',
    asset: assetUrl('assets/catches/catch-02-red-fish.png'),
    singleScore: 50,
    tripleScore: 500,
  },
  6: {
    face: 6,
    name: 'Pneu velho',
    asset: assetUrl('assets/catches/catch-06-old-tire.png'),
    singleScore: 0,
    tripleScore: 600,
  },
});

export function rollCatchFaces(count, random = Math.random) {
  return Array.from({ length: Math.max(0, count) }, () => Math.floor(random() * 6) + 1);
}

export function evaluateCatchRoll(faces) {
  const items = faces.map((face, index) => ({
    id: `catch-${index}-${face}`,
    face,
    groupId: null,
  }));
  const groups = [];

  Object.keys(CATCH_DEFINITIONS).forEach((value) => {
    const face = Number(value);
    const definition = CATCH_DEFINITIONS[face];
    const matchingItems = items.filter((item) => item.face === face);

    if (matchingItems.length >= 3) {
      const groupedItems = definition.singleScore > 0 ? matchingItems : matchingItems.slice(0, 3);
      const extraSingles = definition.singleScore > 0 ? matchingItems.length - 3 : 0;
      const group = makeScoreGroup(
        groups.length,
        groupedItems,
        definition.tripleScore + extraSingles * definition.singleScore
      );
      groups.push(group);

      if (definition.singleScore === 0) {
        return;
      }

      return;
    }

    if (definition.singleScore <= 0) {
      return;
    }

    matchingItems.forEach((item) => {
      groups.push(makeScoreGroup(groups.length, [item], definition.singleScore));
    });
  });

  return { items, groups };
}

function makeScoreGroup(index, items, score) {
  const id = `score-group-${index}`;
  items.forEach((item) => {
    item.groupId = id;
  });

  return {
    id,
    itemIds: items.map((item) => item.id),
    face: items[0]?.face || 0,
    score,
  };
}

import "./styles.css";
import {
  bankCapture,
  confirmCapture,
  createInitialState,
  GAME_CONSTANTS,
  getGameView,
  restartGame,
  rollFish,
  toggleFishSelection
} from "./game.js";

const app = document.querySelector("#app");
let state = createInitialState();

function statusText(status) {
  const labels = {
    idle: "Pronto para arremessar",
    selecting: "Selecione os peixes para puxar",
    decision: "Guardar captura ou arriscar",
    won: "Fase vencida",
    lost: "Fase perdida"
  };

  return labels[status] ?? status;
}

function fishClasses(fish, view) {
  const classes = ["fish-card", "fish-slot", `fish-face-${fish.face}`];

  if (view.selectedFishIds.includes(fish.id)) {
    classes.push("is-selected");
  }

  return classes.join(" ");
}

function formatScore(value) {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function renderFishSlots(view) {
  const slots = Array.from({ length: 6 }, (_, index) => view.currentFish[index] ?? null);

  return slots.map((fish, index) => {
    if (!fish) {
      return `
        <div class="fish-slot is-empty">
          <span class="fish-thumb" aria-hidden="true"></span>
          <span>
            <strong>Slot ${index + 1}</strong>
            <small>Peixe + tamanho</small>
          </span>
        </div>
      `;
    }

    return `
      <button class="${fishClasses(fish, view)}" data-action="toggle-fish" data-fish-id="${fish.id}" type="button">
        <span class="fish-thumb">
          <span class="fish-number">${fish.face}</span>
        </span>
        <span>
          <strong>Slot ${index + 1}</strong>
          <small>${fish.name}</small>
        </span>
      </button>
    `;
  }).join("");
}

function renderHints(view) {
  if (view.captureHints.length === 0) {
    return '<li>Nenhuma captura valida neste arremesso.</li>';
  }

  return view.captureHints.map((hint) => `
    <li>
      <strong>${hint.score}</strong>
      <span>${hint.label}</span>
    </li>
  `).join("");
}

function renderLog(view) {
  return view.messageLog.map((message) => `<li>${message}</li>`).join("");
}

function render() {
  const view = getGameView(state);
  const progress = Math.min(100, Math.round((view.securedScore / view.phaseTarget) * 100));

  app.innerHTML = `
    <main class="game-shell">
      <header class="top-hud" aria-label="Resumo do teste">
        <button class="icon-tile menu-tile" type="button" aria-label="Menu">
          <span class="hamburger" aria-hidden="true"><i></i><i></i><i></i></span>
          <span>Menu</span>
        </button>

        <section class="day-tile" aria-label="Tempo da rodada">
          <span>Dia 4</span>
          <strong>09:30</strong>
        </section>

        <section class="metric-tile">
          <span>Meta</span>
          <strong data-testid="target">${formatScore(view.phaseTarget)}</strong>
        </section>

        <section class="metric-tile">
          <span>Pontuacao</span>
          <strong data-testid="secured">${formatScore(view.securedScore)}</strong>
        </section>

        <section class="metric-tile">
          <span>Turnos</span>
          <strong data-testid="turns">${view.turnsRemaining}</strong>
        </section>

        <div class="top-spacer" aria-hidden="true"></div>

        <button class="icon-tile" type="button" aria-label="Guia">
          <span class="book-icon" aria-hidden="true"></span>
          <span>Guia</span>
        </button>

        <button class="icon-tile gear-tile" type="button" aria-label="Configuracoes">
          <span class="gear-icon" aria-hidden="true"></span>
          <span>Configuracoes</span>
        </button>
      </header>

      <div class="progress-track" aria-label="Progresso ate a meta">
        <span style="width: ${progress}%"></span>
      </div>

      <section class="playtest-board">
        <aside class="caught-panel">
          <h2>Peixes capturados</h2>

          <div class="fish-list" data-testid="fish-row">
            ${renderFishSlots(view)}
          </div>

          <details class="hint-drawer" open>
            <summary>Lista expansivel</summary>
            <ul class="hint-list" data-testid="hints">${renderHints(view)}</ul>
          </details>
        </aside>

        <section class="pond-panel" aria-label="Area principal de pesca">
          <div class="water-line">
            <span>Superficie da agua</span>
          </div>

          <div class="line-rig" aria-hidden="true">
            <span class="bobber"></span>
            <span class="line"></span>
            <span class="hook">J</span>
          </div>

          <div class="pond-copy">
            <h1>Area do jogo / pesca</h1>
            <p>(area principal de gameplay)</p>
          </div>

          <div class="status-pill" data-testid="status">${statusText(view.status)}</div>

          <section class="selection-panel" aria-label="Selecao atual">
            <h2 data-testid="selection-label">${view.selectionLabel}</h2>
            <p class="selection-score" data-testid="selection-score">${view.selectionScore} ponto(s)</p>
          </section>
        </section>

        <aside class="equipment-column">
          <section class="equipment-panel">
            <h2>Equipamento</h2>
            <div class="gear-list">
              <article>
                <span class="gear-thumb"></span>
                <div>
                  <strong>Vara</strong>
                  <span class="gear-meter"><i></i><i></i><i></i><i></i></span>
                  <small>Nivel / Status</small>
                </div>
              </article>
              <article>
                <span class="gear-thumb"></span>
                <div>
                  <strong>Linha</strong>
                  <span class="gear-meter"><i></i><i></i><i></i><i></i></span>
                  <small>Nivel / Status</small>
                </div>
              </article>
              <article data-testid="risk">
                <span class="gear-thumb"></span>
                <div>
                  <strong>Isca</strong>
                  <span class="gear-meter"><i></i><i></i><i></i><i></i></span>
                  <small>Risco ${view.risk.level}: ${view.risk.chance}</small>
                </div>
              </article>
            </div>
          </section>

          <section class="bucket-panel">
            <span class="gear-thumb"></span>
            <div>
              <h2>Balde</h2>
              <strong><span data-testid="basket">${formatScore(view.basketScore)}</span> / 10</strong>
              <small>Capacidade</small>
            </div>
          </section>
        </aside>
      </section>

      <section class="actions" aria-label="Acoes do turno">
        <button data-action="roll" type="button" ${view.canRoll ? "" : "disabled"}>Arremessar</button>
        <button data-action="confirm" type="button" ${view.canConfirmCapture ? "" : "disabled"}>Puxar peixes</button>
        <button data-action="bank" type="button" ${view.canBank ? "" : "disabled"}>Guardar captura</button>
        <button data-action="risk" type="button" ${view.canRisk ? "" : "disabled"}>Arriscar</button>
        <button class="quiet" data-action="restart" type="button">Reiniciar</button>
      </section>

      <section class="log-panel">
        <h2>Log da pescaria</h2>
        <ol data-testid="log">${renderLog(view)}</ol>
      </section>
    </main>
  `;
}

function dispatch(action, target) {
  if (action === "roll" || action === "risk") {
    state = rollFish(state);
  }

  if (action === "confirm") {
    state = confirmCapture(state);
  }

  if (action === "bank") {
    state = bankCapture(state);
  }

  if (action === "restart") {
    state = restartGame();
  }

  if (action === "toggle-fish") {
    state = toggleFishSelection(state, Number(target.dataset.fishId));
  }

  render();
}

app.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");

  if (!target) {
    return;
  }

  dispatch(target.dataset.action, target);
});

window.gameDebug = {
  getState: () => structuredClone(state),
  setFish: (faces) => {
    state = {
      ...state,
      status: "selecting",
      currentFish: faces.map((face, index) => ({
        id: 1000 + index,
        face,
        name: GAME_CONSTANTS.faceNames[face]
      })),
      selectedFishIds: [],
      nextFishId: 1000 + faces.length,
      perfectShoal: false
    };
    render();
  },
  setState: (nextState) => {
    state = {
      ...state,
      ...nextState
    };
    render();
  }
};

render();

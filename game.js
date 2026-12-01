"use strict";

const GRID_WIDTH = 30;
const GRID_HEIGHT = 20;
const INITIAL_TICK_MS = 120;
const MIN_TICK_MS = 60;
const SPEED_STEP_MS = 10;
const FOOD_PER_SPEED_STEP = 5;
const POINTS_PER_FOOD = 1;
const SCORE_DIGITS = 3;
const MAX_INPUT_QUEUE_SIZE = 2;
const SWIPE_THRESHOLD_PX = 24;
const TOUCH_RESTART_DELAY_MS = 400;
const HIGH_SCORE_STORAGE_KEY = "ascii_snake_high_score";

const CHAR_WALL = "#";
const CHAR_EMPTY = " ";
const CHAR_FOOD = "*";
const CHAR_BODY = "o";

const STATUS = {
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
  WON: "WON",
};

const HEAD_CHARS = {
  UP: "^",
  DOWN: "v",
  LEFT: "<",
  RIGHT: ">",
};

const DIRECTION_VECTORS = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

const OPPOSITE_DIRECTIONS = {
  UP: "DOWN",
  DOWN: "UP",
  LEFT: "RIGHT",
  RIGHT: "LEFT",
};

const KEY_TO_DIRECTION = {
  ArrowUp: "UP",
  ArrowDown: "DOWN",
  ArrowLeft: "LEFT",
  ArrowRight: "RIGHT",
};

const INITIAL_DIRECTION = "RIGHT";
const INITIAL_SNAKE_LENGTH = 3;

const headerEl = document.getElementById("header");
const boardEl = document.getElementById("board");
const controlsEl = document.getElementById("controls");
const touchControlsEl = document.getElementById("touch-controls");

function loadHighScore() {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score) {
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage failures in restricted or private browsing contexts.
  }
}

function calculateTickMs(foodEaten) {
  const speedLevels = Math.floor(foodEaten / FOOD_PER_SPEED_STEP);
  return Math.max(MIN_TICK_MS, INITIAL_TICK_MS - speedLevels * SPEED_STEP_MS);
}

function spawnFood(snake) {
  const occupied = new Set(snake.map((segment) => segment.x + "," + segment.y));
  const emptyCells = [];

  // Enumerate all free cells instead of random retries so late-game spawning never stalls.
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      if (!occupied.has(x + "," + y)) {
        emptyCells.push({ x, y });
      }
    }
  }

  if (emptyCells.length === 0) {
    return null;
  }

  const randomIndex = Math.floor(Math.random() * emptyCells.length);
  return emptyCells[randomIndex];
}

function createInitialState(highScore) {
  const startX = Math.floor(GRID_WIDTH / 2);
  const startY = Math.floor(GRID_HEIGHT / 2);
  const snake = [];

  // Index 0 is the head; trailing segments extend left so initial rightward motion is unobstructed.
  for (let i = 0; i < INITIAL_SNAKE_LENGTH; i += 1) {
    snake.push({ x: startX - i, y: startY });
  }

  return {
    snake,
    direction: INITIAL_DIRECTION,
    inputQueue: [],
    food: spawnFood(snake),
    score: 0,
    highScore,
    foodEaten: 0,
    status: STATUS.PLAYING,
    endedAt: 0,
    tickMs: INITIAL_TICK_MS,
  };
}

function enqueueDirection(state, nextDirection) {
  if (state.inputQueue.length >= MAX_INPUT_QUEUE_SIZE) {
    return;
  }

  // Compare against the last queued turn so two rapid keys in one tick cannot reverse into the body.
  const referenceDirection =
    state.inputQueue.length > 0
      ? state.inputQueue[state.inputQueue.length - 1]
      : state.direction;

  if (
    nextDirection === referenceDirection ||
    nextDirection === OPPOSITE_DIRECTIONS[referenceDirection]
  ) {
    return;
  }

  state.inputQueue.push(nextDirection);
}

function isInsideGrid(pos) {
  return (
    pos.x >= 0 &&
    pos.x < GRID_WIDTH &&
    pos.y >= 0 &&
    pos.y < GRID_HEIGHT
  );
}

function hitsSnakeBody(snake, pos, ignoreTail) {
  const limit = ignoreTail ? snake.length - 1 : snake.length;
  for (let i = 0; i < limit; i += 1) {
    if (snake[i].x === pos.x && snake[i].y === pos.y) {
      return true;
    }
  }
  return false;
}

function update(state) {
  if (state.status !== STATUS.PLAYING) {
    return;
  }

  if (state.inputQueue.length > 0) {
    state.direction = state.inputQueue.shift();
  }

  const head = state.snake[0];
  const vector = DIRECTION_VECTORS[state.direction];
  const nextHead = {
    x: head.x + vector.x,
    y: head.y + vector.y,
  };

  if (!isInsideGrid(nextHead)) {
    state.status = STATUS.GAME_OVER;
    state.endedAt = Date.now();
    return;
  }

  const willEatFood =
    state.food !== null &&
    nextHead.x === state.food.x &&
    nextHead.y === state.food.y;

  // When not growing, the tail moves out on this tick, so entering its old cell is safe.
  if (hitsSnakeBody(state.snake, nextHead, !willEatFood)) {
    state.status = STATUS.GAME_OVER;
    state.endedAt = Date.now();
    return;
  }

  state.snake.unshift(nextHead);

  if (willEatFood) {
    state.foodEaten += 1;
    state.score += POINTS_PER_FOOD;
    state.tickMs = calculateTickMs(state.foodEaten);

    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveHighScore(state.highScore);
    }

    state.food = spawnFood(state.snake);
    if (state.food === null) {
      state.status = STATUS.WON;
      state.endedAt = Date.now();
    }
  } else {
    state.snake.pop();
  }
}

function formatBoxLine(text) {
  const padded = (" " + text).padEnd(GRID_WIDTH, " ");
  return "|" + padded + "|";
}

function formatScore(value) {
  return String(value).padStart(SCORE_DIGITS, "0");
}

function buildHeader(state) {
  const border = "+" + "-".repeat(GRID_WIDTH) + "+";
  const scoreLine =
    "SCORE " + formatScore(state.score) + "   HI " + formatScore(state.highScore);
  return [
    border,
    formatBoxLine("ASCII SNAKE"),
    formatBoxLine(scoreLine),
    border,
  ].join("\n");
}

function buildControls() {
  const border = "+" + "-".repeat(GRID_WIDTH) + "+";
  return [
    border,
    formatBoxLine("ARROWS   P:PAUSE   R:RESET"),
    border,
  ].join("\n");
}

function createEmptyGrid() {
  const grid = [];
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    grid.push(new Array(GRID_WIDTH).fill(CHAR_EMPTY));
  }
  return grid;
}

function drawCenteredBox(grid, message) {
  const content = "| " + message + " |";
  const border = "+" + "-".repeat(content.length - 2) + "+";
  const boxLines = [border, content, border];
  const startY = Math.floor((GRID_HEIGHT - boxLines.length) / 2);
  const startX = Math.floor((GRID_WIDTH - border.length) / 2);

  for (let row = 0; row < boxLines.length; row += 1) {
    for (let col = 0; col < boxLines[row].length; col += 1) {
      grid[startY + row][startX + col] = boxLines[row][col];
    }
  }
}

function render(state) {
  const grid = createEmptyGrid();

  if (state.food !== null) {
    grid[state.food.y][state.food.x] = CHAR_FOOD;
  }

  for (let i = 0; i < state.snake.length; i += 1) {
    const segment = state.snake[i];
    grid[segment.y][segment.x] = i === 0 ? HEAD_CHARS[state.direction] : CHAR_BODY;
  }

  if (state.status === STATUS.PAUSED) {
    drawCenteredBox(grid, "PAUSED");
  } else if (state.status === STATUS.GAME_OVER) {
    drawCenteredBox(grid, "GAME OVER — R");
  } else if (state.status === STATUS.WON) {
    drawCenteredBox(grid, "YOU WIN — R");
  }

  const horizontalWall = CHAR_WALL.repeat(GRID_WIDTH + 2);
  const lines = [horizontalWall];

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    lines.push(CHAR_WALL + grid[y].join("") + CHAR_WALL);
  }

  lines.push(horizontalWall);

  headerEl.textContent = buildHeader(state);
  boardEl.textContent = lines.join("\n");
  controlsEl.textContent = buildControls();
}

let state = createInitialState(loadHighScore());
let tickTimerId = null;

function stopLoop() {
  if (tickTimerId !== null) {
    clearTimeout(tickTimerId);
    tickTimerId = null;
  }
}

function scheduleNextTick() {
  stopLoop();
  // Recursive setTimeout reads the updated tickMs after every speed increase.
  tickTimerId = setTimeout(tick, state.tickMs);
}

function tick() {
  tickTimerId = null;
  update(state);
  render(state);
  if (state.status === STATUS.PLAYING) {
    scheduleNextTick();
  }
}

function pauseGame() {
  if (state.status !== STATUS.PLAYING) {
    return;
  }
  stopLoop();
  state.status = STATUS.PAUSED;
  render(state);
}

function togglePause() {
  if (state.status === STATUS.PLAYING) {
    pauseGame();
  } else if (state.status === STATUS.PAUSED) {
    state.status = STATUS.PLAYING;
    render(state);
    scheduleNextTick();
  }
}

function restartGame() {
  stopLoop();
  state = createInitialState(Math.max(state.highScore, loadHighScore()));
  render(state);
  scheduleNextTick();
}

function handleKeyDown(event) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (key.startsWith("Arrow") || key === " ") {
    event.preventDefault();
  }

  if (event.repeat) {
    return;
  }

  if (key === "r") {
    restartGame();
    return;
  }

  if (key === "p" || key === " ") {
    togglePause();
    return;
  }

  if (state.status !== STATUS.PLAYING) {
    return;
  }

  const nextDirection = KEY_TO_DIRECTION[key];
  if (nextDirection) {
    enqueueDirection(state, nextDirection);
  }
}

let touchStartX = null;
let touchStartY = null;
let swipeHandled = false;

function canTouchRestart(currentState) {
  const isEnded =
    currentState.status === STATUS.GAME_OVER ||
    currentState.status === STATUS.WON;
  // Delay touch restart slightly so a late turn tap right at collision does not skip the Game Over screen.
  return isEnded && Date.now() - currentState.endedAt >= TOUCH_RESTART_DELAY_MS;
}

function handleTouchStart(event) {
  if (event.touches.length !== 1) {
    return;
  }
  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
  swipeHandled = false;
}

function handleTouchMove(event) {
  if (touchStartX === null || touchStartY === null) {
    return;
  }

  // Prevent scrolling and pull-to-refresh while swiping on the playfield.
  event.preventDefault();

  if (swipeHandled || state.status !== STATUS.PLAYING || event.touches.length !== 1) {
    return;
  }

  const dx = event.touches[0].clientX - touchStartX;
  const dy = event.touches[0].clientY - touchStartY;

  if (Math.abs(dx) < SWIPE_THRESHOLD_PX && Math.abs(dy) < SWIPE_THRESHOLD_PX) {
    return;
  }

  const nextDirection =
    Math.abs(dx) > Math.abs(dy)
      ? dx > 0 ? "RIGHT" : "LEFT"
      : dy > 0 ? "DOWN" : "UP";

  enqueueDirection(state, nextDirection);
  swipeHandled = true;
}

function handleTouchEnd() {
  if (!swipeHandled && touchStartX !== null) {
    if (canTouchRestart(state)) {
      restartGame();
    } else if (state.status === STATUS.PAUSED) {
      togglePause();
    }
  }

  touchStartX = null;
  touchStartY = null;
  swipeHandled = false;
}

function handleTouchControlPress(event) {
  const button = event.target.closest("button");
  if (!button || !button.dataset.dir) {
    return;
  }

  event.preventDefault();
  button.classList.add("is-pressed");

  if (canTouchRestart(state)) {
    restartGame();
    return;
  }

  if (state.status === STATUS.PAUSED) {
    togglePause();
  }

  if (state.status === STATUS.PLAYING) {
    enqueueDirection(state, button.dataset.dir);
  }
}

function handleTouchControlRelease(event) {
  const button = event.target.closest("button");
  if (button) {
    button.classList.remove("is-pressed");
  }
}

function handleVisibilityChange() {
  if (document.hidden) {
    pauseGame();
  }
}

window.addEventListener("keydown", handleKeyDown);
document.addEventListener("visibilitychange", handleVisibilityChange);
boardEl.addEventListener("touchstart", handleTouchStart, { passive: true });
boardEl.addEventListener("touchmove", handleTouchMove, { passive: false });
boardEl.addEventListener("touchend", handleTouchEnd);
boardEl.addEventListener("touchcancel", handleTouchEnd);
touchControlsEl.addEventListener("touchstart", handleTouchControlPress, { passive: false });
touchControlsEl.addEventListener("touchend", handleTouchControlRelease);
touchControlsEl.addEventListener("touchcancel", handleTouchControlRelease);
touchControlsEl.addEventListener("mousedown", handleTouchControlPress);
touchControlsEl.addEventListener("mouseup", handleTouchControlRelease);
touchControlsEl.addEventListener("mouseleave", handleTouchControlRelease);
render(state);
scheduleNextTick();

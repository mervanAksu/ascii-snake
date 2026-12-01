"use strict";

const GRID_WIDTH = 30;
const GRID_HEIGHT = 20;
const INITIAL_TICK_MS = 120;
const MAX_INPUT_QUEUE_SIZE = 2;

const CHAR_WALL = "#";
const CHAR_EMPTY = " ";
const CHAR_BODY = "o";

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
  w: "UP",
  s: "DOWN",
  a: "LEFT",
  d: "RIGHT",
};

const INITIAL_DIRECTION = "RIGHT";
const INITIAL_SNAKE_LENGTH = 3;

const headerEl = document.getElementById("header");
const boardEl = document.getElementById("board");
const controlsEl = document.getElementById("controls");

function createInitialState() {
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

function update(state) {
  if (state.inputQueue.length > 0) {
    state.direction = state.inputQueue.shift();
  }

  const head = state.snake[0];
  const vector = DIRECTION_VECTORS[state.direction];
  const nextHead = {
    x: head.x + vector.x,
    y: head.y + vector.y,
  };

  // Stop at the boundary until collision/game over handling is added.
  if (!isInsideGrid(nextHead)) {
    return;
  }

  // Advancing is adding a new head and dropping the tail; middle segments stay untouched.
  state.snake.unshift(nextHead);
  state.snake.pop();
}

function formatBoxLine(text) {
  const padded = (" " + text).padEnd(GRID_WIDTH, " ");
  return "|" + padded + "|";
}

function buildHeader() {
  const border = "+" + "-".repeat(GRID_WIDTH) + "+";
  return [
    border,
    formatBoxLine("ASCII SNAKE"),
    border,
  ].join("\n");
}

function buildControls() {
  const border = "+" + "-".repeat(GRID_WIDTH) + "+";
  return [
    border,
    formatBoxLine("MOVE: ARROWS / WASD"),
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

function render(state) {
  const grid = createEmptyGrid();

  for (let i = 0; i < state.snake.length; i += 1) {
    const segment = state.snake[i];
    grid[segment.y][segment.x] = i === 0 ? HEAD_CHARS[state.direction] : CHAR_BODY;
  }

  const horizontalWall = CHAR_WALL.repeat(GRID_WIDTH + 2);
  const lines = [horizontalWall];

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    lines.push(CHAR_WALL + grid[y].join("") + CHAR_WALL);
  }

  lines.push(horizontalWall);

  headerEl.textContent = buildHeader();
  boardEl.textContent = lines.join("\n");
  controlsEl.textContent = buildControls();
}

function handleKeyDown(event) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (key.startsWith("Arrow")) {
    event.preventDefault();
  }

  const nextDirection = KEY_TO_DIRECTION[key];
  if (nextDirection) {
    enqueueDirection(state, nextDirection);
  }
}

const state = createInitialState();

function scheduleNextTick() {
  // Recursive setTimeout lets tickMs change cleanly later when the game speeds up.
  setTimeout(tick, state.tickMs);
}

function tick() {
  update(state);
  render(state);
  scheduleNextTick();
}

window.addEventListener("keydown", handleKeyDown);
render(state);
scheduleNextTick();

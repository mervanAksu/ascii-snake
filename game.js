"use strict";

const GRID_WIDTH = 30;
const GRID_HEIGHT = 20;

const CHAR_WALL = "#";
const CHAR_EMPTY = " ";
const CHAR_BODY = "o";

const HEAD_CHARS = {
  UP: "^",
  DOWN: "v",
  LEFT: "<",
  RIGHT: ">",
};

const INITIAL_DIRECTION = "RIGHT";
const INITIAL_SNAKE_LENGTH = 3;

const headerEl = document.getElementById("header");
const boardEl = document.getElementById("board");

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
  };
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
}

const state = createInitialState();
render(state);

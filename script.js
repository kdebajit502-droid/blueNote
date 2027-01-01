// ==========================================
// BLUENOTE — INFINITE ENGINEERING CANVAS
// World-coordinate drawing, zoom, pan and notes
// ==========================================

"use strict";

const $ = id => document.getElementById(id);
const canvas = $("drawing-canvas");
const workspace = $("workspace");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas context unavailable.");

const ui = {
  pen: $("pen-tool"), eraser: $("eraser-tool"), text: $("text-tool"),
  line: $("line-tool"), rectangle: $("rect-tool"), circle: $("circle-tool"),
  triangle: $("triangle-tool"), diamond: $("diamond-tool"), arrow: $("arrow-tool"),
  sticky: $("sticky-tool"), pan: $("pan-tool"),
  undo: $("undo-btn"), redo: $("redo-btn"), clear: $("clear-btn"), export: $("export-btn"),
  penSize: $("pen-size"), eraserSize: $("eraser-size"),
  penValue: $("pen-size-value"), eraserValue: $("eraser-size-value"),
  penControl: $("pen-size-control"), eraserControl: $("eraser-size-control"),
  menuToggle: $("menu-toggle"), tools: $("drawing-tools"), zoom: $("zoom-readout")
};

const BG = "#174EA6";
const INK = "#FFFFFF";
const NOTE_BG = "#123D83";
const NOTE_FG = "#FFFFFF";
const MAX_HISTORY = 80;
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 5;

const toolButtons = {
  pen: ui.pen, eraser: ui.eraser, text: ui.text, line: ui.line,
  rectangle: ui.rectangle, circle: ui.circle, triangle: ui.triangle,
  diamond: ui.diamond, arrow: ui.arrow, sticky: ui.sticky, pan: ui.pan
};

const shapeTools = new Set([
  "line", "rectangle", "circle", "triangle", "diamond", "arrow"
]);

let tool = "pen";
let penSize = Number(ui.penSize.value);
let eraserSize = Number(ui.eraserSize.value);
let dpr = Math.max(1, window.devicePixelRatio || 1);
let view = { x: 0, y: 0, zoom: 1 };
let objects = [];
let history = [];
let historyIndex = -1;
let pointerMode = null;
let activePointerId = null;

// Track touch pointers separately so two fingers can control canvas zoom.
const touchPoints = new Map();
let pinchState = null;

let start = null;
let last = null;
let currentPreview = null;
let movedNote = null;
let noteDragOffset = null;
let spaceDown = false;
let shiftDown = false;
let resizeObserver;

// ---------- Coordinate conversion ----------

function screenPoint(event) {
  const r = canvas.getBoundingClientRect();
  return {
    x: event.clientX - r.left,
    y: event.clientY - r.top
  };
}

function toWorld(p) {
  return {
    x: (p.x - view.x) / view.zoom,
    y: (p.y - view.y) / view.zoom
  };
}

function toScreen(p) {
  return {
    x: p.x * view.zoom + view.x,
    y: p.y * view.zoom + view.y
  };
}

// ---------- Canvas rendering ----------

function setupCanvas() {
  const r = workspace.getBoundingClientRect();
  if (!r.width || !r.height) return;

  dpr = Math.max(1, window.devicePixelRatio || 1);

  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  canvas.style.width = `${r.width}px`;
  canvas.style.height = `${r.height}px`;

  render();
}

function configure(c) {
  c.lineCap = "round";
  c.lineJoin = "round";
}

configure(ctx);

function wrapText(c, text, maxWidth) {
  const lines = [];

  for (const paragraph of String(text).split("\n")) {
    const words = paragraph.split(/\s+/);
    let line = "";

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;

      if (line && c.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }

    lines.push(line);
  }

  return lines;
}

function drawShape(c, obj) {
  const { a, b, type } = obj;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  c.beginPath();
  c.strokeStyle = obj.color || INK;
  c.lineWidth = obj.width || 2;

  if (type === "line") {
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);

  } else if (type === "arrow") {
    const angle = Math.atan2(dy, dx);
    const head = Math.max(12, (obj.width || 2) * 5);

    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);

    c.moveTo(b.x, b.y);
    c.lineTo(
      b.x - head * Math.cos(angle - Math.PI / 6),
      b.y - head * Math.sin(angle - Math.PI / 6)
    );

    c.moveTo(b.x, b.y);
    c.lineTo(
      b.x - head * Math.cos(angle + Math.PI / 6),
      b.y - head * Math.sin(angle + Math.PI / 6)
    );

  } else if (type === "rectangle") {
    c.rect(a.x, a.y, dx, dy);

  } else if (type === "circle") {
    c.ellipse(
      a.x + dx / 2,
      a.y + dy / 2,
      Math.abs(dx / 2),
      Math.abs(dy / 2),
      0, 0, Math.PI * 2
    );

  } else if (type === "triangle") {
    c.moveTo(a.x + dx / 2, a.y);
    c.lineTo(a.x, b.y);
    c.lineTo(b.x, b.y);
    c.closePath();

  } else if (type === "diamond") {
    c.moveTo(a.x + dx / 2, a.y);
    c.lineTo(b.x, a.y + dy / 2);
    c.lineTo(a.x + dx / 2, b.y);
    c.lineTo(a.x, a.y + dy / 2);
    c.closePath();
  }

  c.stroke();
}

function drawObject(c, obj) {
  if (obj.kind === "stroke") {
    if (!obj.points.length) return;

    c.beginPath();
    c.strokeStyle = obj.color;
    c.lineWidth = obj.width;

    c.moveTo(obj.points[0].x, obj.points[0].y);

    for (let i = 1; i < obj.points.length; i++) {
      c.lineTo(obj.points[i].x, obj.points[i].y);
    }

    if (obj.points.length === 1) {
      c.lineTo(
        obj.points[0].x + 0.01,
        obj.points[0].y + 0.01
      );
    }

    c.stroke();

  } else if (obj.kind === "shape") {
    drawShape(c, obj);

  } else if (obj.kind === "text") {
    c.fillStyle = obj.color || INK;
    c.font = `${obj.fontSize || 24}px Arial, sans-serif`;
    c.textBaseline = "top";
    c.fillText(obj.text, obj.x, obj.y);

  } else if (obj.kind === "note") {
    c.fillStyle = NOTE_BG;
    c.fillRect(obj.x, obj.y, obj.w, obj.h);

    c.strokeStyle = "rgba(255,255,255,.22)";
    c.lineWidth = 1;
    c.strokeRect(
      obj.x + .5,
      obj.y + .5,
      obj.w - 1,
      obj.h - 1
    );

    c.fillStyle = NOTE_FG;
    c.font = "16px Arial, sans-serif";
    c.textBaseline = "top";

    const lines = wrapText(c, obj.text, obj.w - 28);

    lines.forEach((line, i) => {
      c.fillText(line, obj.x + 14, obj.y + 14 + i * 22);
    });
  }
}

function render(preview = null) {
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.zoom, view.zoom);

  configure(ctx);

  for (const obj of objects) {
    drawObject(ctx, obj);
  }

  if (preview) drawObject(ctx, preview);

  ctx.restore();
  updateZoomLabel();
}

function updateZoomLabel() {
  ui.zoom.textContent = `${Math.round(view.zoom * 100)}%`;
}

// ---------- Touch gesture helpers ----------

function getDistance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function getMidpoint(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2
  };
}

function updatePinchZoom() {
  if (touchPoints.size < 2 || !pinchState) return;

  const points = [...touchPoints.values()].slice(0, 2);
  const midpoint = getMidpoint(points[0], points[1]);
  const distance = getDistance(points[0], points[1]);

  if (!pinchState.distance) return;

  const nextZoom = Math.min(
    MAX_ZOOM,
    Math.max(
      MIN_ZOOM,
      pinchState.zoom * (distance / pinchState.distance)
    )
  );

  // Keep the world position initially under the fingers anchored
  // beneath the moving midpoint while zooming and panning.
  view.zoom = nextZoom;
  view.x = midpoint.x - pinchState.world.x * nextZoom;
  view.y = midpoint.y - pinchState.world.y * nextZoom;

  render();
}

// ---------- History ----------

function snapshot() {
  return JSON.stringify(objects);
}

function saveHistory() {
  history = history.slice(0, historyIndex + 1);
  history.push(snapshot());

  if (history.length > MAX_HISTORY) {
    history.shift();
  }

  historyIndex = history.length - 1;
  updateHistoryButtons();
}

function restoreHistory() {
  objects = JSON.parse(history[historyIndex] || "[]");
  render();
  updateHistoryButtons();
}

function updateHistoryButtons() {
  ui.undo.disabled = historyIndex <= 0;
  ui.redo.disabled = historyIndex >= history.length - 1;
}

function undo() {
  if (historyIndex > 0) {
    historyIndex--;
    restoreHistory();
  }
}

function redo() {
  if (historyIndex < history.length - 1) {
    historyIndex++;
    restoreHistory();
  }
}
// ---------- Tool/menu state ----------

function closeMenu() {
  ui.tools.classList.remove("menu-open");
  ui.menuToggle.setAttribute("aria-expanded", "false");
  ui.menuToggle.setAttribute("aria-label", "Open drawing tools");
  ui.menuToggle.querySelector(".menu-icon").textContent = "☰";
}

function toggleMenu() {
  const open = ui.tools.classList.toggle("menu-open");

  ui.menuToggle.setAttribute("aria-expanded", String(open));
  ui.menuToggle.setAttribute(
    "aria-label",
    open ? "Close drawing tools" : "Open drawing tools"
  );

  ui.menuToggle.querySelector(".menu-icon").textContent =
    open ? "✕" : "☰";
}

ui.menuToggle.addEventListener("click", toggleMenu);

ui.tools.addEventListener("click", e => {
  if (e.target.closest("button")) closeMenu();
});

document.addEventListener("pointerdown", e => {
  if (
    !ui.tools.contains(e.target) &&
    !ui.menuToggle.contains(e.target)
  ) {
    closeMenu();
  }
});

function selectTool(name) {
  if (!toolButtons[name]) return;

  tool = name;

  for (const [key, button] of Object.entries(toolButtons)) {
    button.classList.toggle("active", key === name);
  }

  ui.penControl.classList.toggle("visible", name === "pen");
  ui.eraserControl.classList.toggle("visible", name === "eraser");

  canvas.style.cursor =
    name === "pan" ? "grab" :
    name === "text" || name === "sticky" ? "text" :
    name === "eraser" ? "cell" : "crosshair";

  closeMenu();
}

for (const [name, button] of Object.entries(toolButtons)) {
  button.addEventListener("click", () => selectTool(name));
}

ui.penSize.addEventListener("input", () => {
  penSize = Number(ui.penSize.value);
  ui.penValue.textContent = `${penSize}px`;
});

ui.eraserSize.addEventListener("input", () => {
  eraserSize = Number(ui.eraserSize.value);
  ui.eraserValue.textContent = `${eraserSize}px`;
});

// ---------- Shape assistance ----------

function assistedEnd(a, b, type) {
  if (!shiftDown) return b;

  const dx = b.x - a.x;
  const dy = b.y - a.y;

  if (type === "line" || type === "arrow") {
    const angle = Math.atan2(dy, dx);
    const snap = Math.PI / 4;
    const length = Math.hypot(dx, dy);
    const fixed = Math.round(angle / snap) * snap;

    return {
      x: a.x + Math.cos(fixed) * length,
      y: a.y + Math.sin(fixed) * length
    };
  }

  const size = Math.max(Math.abs(dx), Math.abs(dy));

  return {
    x: a.x + Math.sign(dx || 1) * size,
    y: a.y + Math.sign(dy || 1) * size
  };
}

// ---------- Sticky-note hit testing ----------

function noteAt(p) {
  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i];

    if (
      o.kind === "note" &&
      p.x >= o.x &&
      p.x <= o.x + o.w &&
      p.y >= o.y &&
      p.y <= o.y + o.h
    ) {
      return i;
    }
  }

  return -1;
}

function openInlineEditor(world, kind) {
  const isNote = kind === "note";
  const screen = toScreen(world);

  const editor = document.createElement("textarea");

  editor.className = isNote
    ? "canvas-inline-editor note-editor"
    : "canvas-inline-editor text-editor";

  editor.placeholder = isNote
    ? "Write your note…"
    : "Type something…";

  editor.setAttribute(
    "aria-label",
    isNote ? "Sticky note text" : "Canvas text"
  );

  editor.spellcheck = true;

  editor.style.left = `${screen.x}px`;
  editor.style.top = `${screen.y}px`;

  editor.style.width =
    `${(isNote ? 220 : 240) * view.zoom}px`;

  editor.style.minHeight =
    `${(isNote ? 150 : 42) * view.zoom}px`;

  editor.style.fontSize =
    `${(isNote ? 16 : 24) * view.zoom}px`;

  workspace.appendChild(editor);

  let finished = false;

  const finish = (save) => {
    if (finished) return;
    finished = true;

    const value = editor.value.trim();
    editor.remove();

    if (save && value) {
      if (isNote) {
        objects.push({
          kind: "note",
          x: world.x,
          y: world.y,
          w: 220,
          h: 150,
          text: value
        });
      } else {
        objects.push({
          kind: "text",
          x: world.x,
          y: world.y,
          text: value,
          color: INK,
          fontSize: 24
        });
      }

      saveHistory();
    }

    render();
  };

  editor.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      finish(false);

    } else if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !isNote
    ) {
      event.preventDefault();
      finish(true);

    } else if (
      event.key === "Enter" &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault();
      finish(true);
    }
  });

  editor.addEventListener("blur", () => finish(true));

  editor.addEventListener("input", () => {
    editor.style.height = "auto";

    editor.style.height =
      `${Math.max(
        isNote ? 150 * view.zoom : 42 * view.zoom,
        editor.scrollHeight
      )}px`;
  });

  editor.focus();
}

// ---------- Pointer interaction: mouse, pen and mobile touch ----------

canvas.addEventListener("pointerdown", event => {
  if (
    event.pointerType === "mouse" &&
    event.button !== 0 &&
    event.button !== 1
  ) return;

  event.preventDefault();

  const screen = screenPoint(event);

  // Touch pointers are tracked independently from the active drawing pointer.
  if (event.pointerType === "touch") {
    touchPoints.set(event.pointerId, screen);
    canvas.setPointerCapture(event.pointerId);

    // Two or more fingers switch the canvas into pinch mode.
    if (touchPoints.size >= 2) {
      if (activePointerId !== null) {
        finishPointer(null, false);
      }

      const points = [...touchPoints.values()].slice(0, 2);
      const midpoint = getMidpoint(points[0], points[1]);

      pinchState = {
        distance: Math.max(
          1,
          getDistance(points[0], points[1])
        ),
        zoom: view.zoom,
        world: toWorld(midpoint)
      };

      return;
    }

    // After a pinch, don't reinterpret the remaining finger as a new stroke.
    if (pinchState) return;
  }

  const world = toWorld(screen);

  activePointerId = event.pointerId;
  canvas.setPointerCapture(event.pointerId);

  const wantsPan =
    tool === "pan" ||
    spaceDown ||
    (event.pointerType === "mouse" && event.button === 1);

  if (wantsPan) {
    pointerMode = "pan";
    start = screen;
    canvas.style.cursor = "grabbing";
    return;
  }

  if (tool === "text") {
    pointerMode = null;
    activePointerId = null;
    openInlineEditor(world, "text");
    return;
  }

  if (tool === "sticky") {
    const hit = noteAt(world);

    if (hit >= 0) {
      pointerMode = "move-note";
      movedNote = objects[hit];

      noteDragOffset = {
        x: world.x - movedNote.x,
        y: world.y - movedNote.y
      };

    } else {
      pointerMode = null;
      activePointerId = null;
      openInlineEditor(world, "note");
    }

    return;
  }

  if (tool === "eraser") {
    pointerMode = "draw";

    objects.push({
      kind: "stroke",
      points: [world],
      color: BG,
      width: eraserSize
    });

    render();
    return;
  }

  if (tool === "pen") {
    pointerMode = "draw";

    objects.push({
      kind: "stroke",
      points: [world],
      color: INK,
      width: penSize
    });

    render();
    return;
  }

  if (shapeTools.has(tool)) {
    pointerMode = "shape";
    start = world;

    currentPreview = {
      kind: "shape",
      type: tool,
      a: world,
      b: world,
      color: INK,
      width: penSize
    };

    render(currentPreview);
  }
});

canvas.addEventListener("pointermove", event => {
  if (event.pointerType === "touch") {
    if (touchPoints.has(event.pointerId)) {
      touchPoints.set(
        event.pointerId,
        screenPoint(event)
      );
    }

    if (touchPoints.size >= 2) {
      updatePinchZoom();
      return;
    }

    if (pinchState) return;
  }

  if (
    activePointerId !== null &&
    event.pointerId !== activePointerId
  ) return;

  const screen = screenPoint(event);
  const world = toWorld(screen);

  if (pointerMode === "pan") {
    view.x += screen.x - start.x;
    view.y += screen.y - start.y;
    start = screen;
    render();

  } else if (pointerMode === "draw") {
    const stroke = objects[objects.length - 1];

    if (stroke?.kind === "stroke") {
      stroke.points.push(world);
      render();
    }

  } else if (
    pointerMode === "shape" &&
    currentPreview
  ) {
    currentPreview.b = assistedEnd(
      start,
      world,
      currentPreview.type
    );

    render(currentPreview);

  } else if (
    pointerMode === "move-note" &&
    movedNote
  ) {
    movedNote.x = world.x - noteDragOffset.x;
    movedNote.y = world.y - noteDragOffset.y;
    render();
  }
});

function finishPointer(event, commit = true) {
  if (activePointerId === null) return;

  if (
    pointerMode === "shape" &&
    currentPreview &&
    commit
  ) {
    const p = event
      ? toWorld(screenPoint(event))
      : currentPreview.b;

    currentPreview.b = assistedEnd(
      start,
      p,
      currentPreview.type
    );

    objects.push(currentPreview);
    saveHistory();

  } else if (pointerMode === "draw") {
    if (commit) {
      saveHistory();
    } else {
      objects.pop(); // Discard an interrupted stroke when pinch begins.
    }

  } else if (
    pointerMode === "move-note" &&
    commit
  ) {
    saveHistory();
  }

  pointerMode = null;
  currentPreview = null;
  movedNote = null;
  noteDragOffset = null;
  activePointerId = null;

  canvas.style.cursor =
    tool === "pan" ? "grab" :
    tool === "text" || tool === "sticky" ? "text" :
    tool === "eraser" ? "cell" : "crosshair";

  render();
}

canvas.addEventListener("pointerup", event => {
  if (event.pointerType === "touch") {
    touchPoints.delete(event.pointerId);

    if (pinchState) {
      if (touchPoints.size < 2) {
        pinchState = null;
      }

      return;
    }
  }

  if (activePointerId === event.pointerId) {
    finishPointer(event, true);
  }
});

canvas.addEventListener("pointercancel", event => {
  if (event.pointerType === "touch") {
    touchPoints.delete(event.pointerId);

    if (touchPoints.size < 2) {
      pinchState = null;
    }
  }

  if (activePointerId === event.pointerId) {
    finishPointer(null, false);
  }
});

canvas.addEventListener("lostpointercapture", event => {
  if (event.pointerType === "touch") {
    touchPoints.delete(event.pointerId);

    if (touchPoints.size < 2) {
      pinchState = null;
    }
  }

  if (activePointerId === event.pointerId) {
    finishPointer(null, false);
  }
});
// ---------- Zoom: wheel zooms around the pointer ----------

canvas.addEventListener("wheel", event => {
  event.preventDefault();

  const p = screenPoint(event);
  const before = toWorld(p);

  const factor = Math.exp(-event.deltaY * 0.0015);

  view.zoom = Math.min(
    MAX_ZOOM,
    Math.max(MIN_ZOOM, view.zoom * factor)
  );

  view.x = p.x - before.x * view.zoom;
  view.y = p.y - before.y * view.zoom;

  render();

}, { passive: false });

// ---------- Keyboard ----------

document.addEventListener("keydown", event => {
  if (
    event.target.matches("input, textarea, select") ||
    event.target.isContentEditable
  ) return;

  if (event.key === "Shift") {
    shiftDown = true;
  }

  if (event.code === "Space") {
    spaceDown = true;

    if (!pointerMode) {
      canvas.style.cursor = "grab";
    }

    event.preventDefault();
  }

  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "z"
  ) {
    event.preventDefault();
    event.shiftKey ? redo() : undo();
    return;
  }

  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "y"
  ) {
    event.preventDefault();
    redo();
    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const keys = {
    p: "pen",
    e: "eraser",
    t: "text",
    l: "line",
    r: "rectangle",
    c: "circle",
    g: "triangle",
    d: "diamond",
    a: "arrow",
    n: "sticky",
    h: "pan"
  };

  const next = keys[event.key.toLowerCase()];

  if (next) {
    selectTool(next);
  }
});

document.addEventListener("keyup", event => {
  if (event.key === "Shift") {
    shiftDown = false;
  }

  if (event.code === "Space") {
    spaceDown = false;

    canvas.style.cursor =
      tool === "pan" ? "grab" :
      tool === "eraser" ? "cell" :
      tool === "text" || tool === "sticky" ? "text" :
      "crosshair";
  }
});

window.addEventListener("blur", () => {
  shiftDown = false;
  spaceDown = false;
});

// ---------- Editing actions ----------

ui.undo.addEventListener("click", undo);
ui.redo.addEventListener("click", redo);

ui.clear.addEventListener("click", () => {
  if (
    !objects.length ||
    !confirm("Clear all drawings and sticky notes?")
  ) return;

  objects = [];
  saveHistory();
  render();
});

ui.export.addEventListener("click", () => {
  const out = document.createElement("canvas");

  out.width = canvas.width;
  out.height = canvas.height;

  const c = out.getContext("2d");

  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  c.fillStyle = BG;
  c.fillRect(
    0,
    0,
    canvas.width / dpr,
    canvas.height / dpr
  );

  c.save();
  c.translate(view.x, view.y);
  c.scale(view.zoom, view.zoom);

  configure(c);
  objects.forEach(o => drawObject(c, o));

  c.restore();

  out.toBlob(blob => {
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.download = "BlueNote.png";
    link.href = url;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

  }, "image/png");
});

// ---------- Resize ----------

if ("ResizeObserver" in window) {
  resizeObserver = new ResizeObserver(() => setupCanvas());
  resizeObserver.observe(workspace);

} else {
  window.addEventListener("resize", setupCanvas);
}

// ---------- Initial state ----------

setupCanvas();
saveHistory();
selectTool("pen");
updateHistoryButtons();
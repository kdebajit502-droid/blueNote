
// ==========================================
// BLUENOTE - DIGITAL ENGINEERING NOTEBOOK
// RESPONSIVE HAMBURGER + DRAWING ENGINE
// BLUE BACKGROUND + WHITE DRAWINGS
// ==========================================


// ==========================================
// 1. DOM ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const canvas = $("drawing-canvas");

if (!canvas) {
    throw new Error("Drawing canvas not found!");
}

const ctx = canvas.getContext("2d");

if (!ctx) {
    throw new Error("Canvas context unavailable!");
}

const elements = {

    pen: $("pen-tool"),
    eraser: $("eraser-tool"),
    text: $("text-tool"),

    line: $("line-tool"),
    rectangle: $("rect-tool"),
    circle: $("circle-tool"),
    triangle: $("triangle-tool"),

    undo: $("undo-btn"),
    redo: $("redo-btn"),
    clear: $("clear-btn"),
    export: $("export-btn"),

    penSize: $("pen-size"),
    eraserSize: $("eraser-size"),

    penValue: $("pen-size-value"),
    eraserValue: $("eraser-size-value"),

    penControl: $("pen-size-control"),
    eraserControl: $("eraser-size-control"),

    menuToggle: $("menu-toggle"),
    toolsContainer: $("drawing-tools")
};


// ==========================================
// 2. SETTINGS
// ==========================================

const BACKGROUND_COLOR = "#174EA6";
const PEN_COLOR = "#FFFFFF";

const MAX_HISTORY = 30;

const pen = {
    color: PEN_COLOR,
    size: Number(elements.penSize.value) || 2
};

const eraser = {
    size: Number(elements.eraserSize.value) || 20
};

const assist = {
    enabled: true,
    angleSnap: true,
    angleStep: 45,
    perfectShapes: true
};

const shapeTools = new Set([
    "line",
    "rectangle",
    "circle",
    "triangle"
]);

const toolButtons = {

    pen: elements.pen,
    eraser: elements.eraser,
    text: elements.text,

    line: elements.line,
    rectangle: elements.rectangle,
    circle: elements.circle,
    triangle: elements.triangle

};


// ==========================================
// 3. STATE
// ==========================================

let currentTool = "pen";
let drawingTool = null;

let isDrawing = false;
let shiftPressed = false;

let startPosition = null;
let lastPosition = null;

let canvasBounds = null;
let dpr = window.devicePixelRatio || 1;

let resizeFrame = 0;
let previewFrame = 0;

let pendingPosition = null;
let canvasInitialized = false;


// ==========================================
// 4. HAMBURGER MENU
// ==========================================

const menuToggle = elements.menuToggle;
const toolsContainer = elements.toolsContainer;

function openToolMenu() {

    toolsContainer.classList.add("menu-open");

    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute(
        "aria-label",
        "Close drawing tools"
    );

    menuToggle.querySelector(".menu-icon").textContent = "✕";
}

function closeToolMenu() {

    toolsContainer.classList.remove("menu-open");

    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute(
        "aria-label",
        "Open drawing tools"
    );

    menuToggle.querySelector(".menu-icon").textContent = "☰";
}

function toggleToolMenu() {

    const isOpen =
        toolsContainer.classList.contains("menu-open");

    if (isOpen) {
        closeToolMenu();
    } else {
        openToolMenu();
    }
}

// Hamburger button
menuToggle.addEventListener("click", toggleToolMenu);

// Close after selecting a tool
toolsContainer.addEventListener("click", event => {

    if (event.target.closest("button")) {
        closeToolMenu();
    }

});

// Close after clicking outside
document.addEventListener("pointerdown", event => {

    const clickedMenu =
        toolsContainer.contains(event.target);

    const clickedToggle =
        menuToggle.contains(event.target);

    if (!clickedMenu && !clickedToggle) {
        closeToolMenu();
    }

});

// Close with Escape
document.addEventListener("keydown", event => {

    if (event.key === "Escape") {
        closeToolMenu();
    }

});

// Close when switching to desktop
const menuMediaQuery = window.matchMedia("(min-width: 1101px)");

menuMediaQuery.addEventListener("change", event => {

    if (event.matches) {
        closeToolMenu();
    }

});


// ==========================================
// 5. PREVIEW CANVAS
// ==========================================

const previewCanvas = document.createElement("canvas");
const previewCtx = previewCanvas.getContext("2d");

const canvasParent = canvas.parentElement;

if (getComputedStyle(canvasParent).position === "static") {
    canvasParent.style.position = "relative";
}

Object.assign(previewCanvas.style, {

    position: "absolute",
    pointerEvents: "none",
    zIndex: "1",
    display: "block"

});

canvasParent.appendChild(previewCanvas);


// ==========================================
// 6. CONTEXT CONFIGURATION
// ==========================================

function configureContext(context) {

    context.lineCap = "round";
    context.lineJoin = "round";

}

configureContext(ctx);
configureContext(previewCtx);


// ==========================================
// 7. HISTORY SYSTEM
// ==========================================

const history = [];

let historyIndex = -1;

function updateHistoryButtons() {

    elements.undo.disabled = historyIndex <= 0;

    elements.redo.disabled =
        historyIndex >= history.length - 1;

}

function saveHistory() {

    history.splice(historyIndex + 1);

    const snapshot = ctx.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
    );

    history.push(snapshot);

    if (history.length > MAX_HISTORY) {
        history.shift();
    }

    historyIndex = history.length - 1;

    updateHistoryButtons();

}

function restoreHistory() {

    if (historyIndex < 0) return;

    ctx.putImageData(
        history[historyIndex],
        0,
        0
    );

    clearPreview();

    updateHistoryButtons();

}

function undo() {

    if (historyIndex <= 0) return;

    historyIndex--;

    restoreHistory();

}

function redo() {

    if (historyIndex >= history.length - 1) return;

    historyIndex++;

    restoreHistory();

}


// ==========================================
// 8. PREVIEW CANVAS RESIZING
// ==========================================

function resizePreview(rect) {

    previewCanvas.width =
        Math.round(rect.width * dpr);

    previewCanvas.height =
        Math.round(rect.height * dpr);

    previewCanvas.style.width =
        `${rect.width}px`;

    previewCanvas.style.height =
        `${rect.height}px`;

    previewCanvas.style.left =
        `${canvas.offsetLeft}px`;

    previewCanvas.style.top =
        `${canvas.offsetTop}px`;

    previewCtx.setTransform(
        dpr,
        0,
        0,
        dpr,
        0,
        0
    );

    configureContext(previewCtx);

}

function clearPreview() {

    previewCtx.clearRect(
        0,
        0,
        previewCanvas.width / dpr,
        previewCanvas.height / dpr
    );

}


// ==========================================
// 9. CANVAS RESIZING
// ==========================================

function resizeCanvas() {

    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    const newDpr = window.devicePixelRatio || 1;

    const newWidth = Math.round(rect.width * newDpr);
    const newHeight = Math.round(rect.height * newDpr);

    // Avoid unnecessary resets
    if (
        canvasInitialized &&
        canvas.width === newWidth &&
        canvas.height === newHeight &&
        dpr === newDpr
    ) {

        canvasBounds = rect;
        return;

    }

    // Preserve previous artwork
    let oldCanvas = null;

    if (canvasInitialized && canvas.width && canvas.height) {

        oldCanvas = document.createElement("canvas");

        oldCanvas.width = canvas.width;
        oldCanvas.height = canvas.height;

        oldCanvas.getContext("2d").drawImage(
            canvas,
            0,
            0
        );

    }

    dpr = newDpr;

    canvas.width = newWidth;
    canvas.height = newHeight;

    ctx.setTransform(
        dpr,
        0,
        0,
        dpr,
        0,
        0
    );

    configureContext(ctx);

    // Paint blue background
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    ctx.fillStyle = BACKGROUND_COLOR;

    ctx.fillRect(
        0,
        0,
        rect.width,
        rect.height
    );

    // Restore previous artwork
    if (oldCanvas) {

        ctx.drawImage(
            oldCanvas,
            0,
            0,
            oldCanvas.width,
            oldCanvas.height,
            0,
            0,
            rect.width,
            rect.height
        );

    }

    canvasInitialized = true;

    canvasBounds = rect;

    resizePreview(rect);

    clearPreview();

    // Previous history snapshots have old dimensions
    history.length = 0;
    historyIndex = -1;

    saveHistory();

}


// ==========================================
// 10. POSITION
// ==========================================

function getPosition(event) {

    if (!canvasBounds) {
        canvasBounds = canvas.getBoundingClientRect();
    }

    return {

        x: event.clientX - canvasBounds.left,
        y: event.clientY - canvasBounds.top

    };

}


// ==========================================
// 11. TOOL SELECTION
// ==========================================

function selectTool(tool) {

    if (!toolButtons[tool]) return;

    currentTool = tool;

    for (const [name, button] of Object.entries(toolButtons)) {

        button.classList.toggle(
            "active",
            name === tool
        );

    }

    elements.penControl.classList.toggle(
        "visible",
        tool === "pen"
    );

    elements.eraserControl.classList.toggle(
        "visible",
        tool === "eraser"
    );

    canvas.classList.toggle(
        "text-mode",
        tool === "text"
    );

    canvas.style.cursor =
        tool === "eraser" ? "cell" :
        tool === "text" ? "text" :
        "crosshair";

    closeToolMenu();

}


// ==========================================
// 12. TOOL BUTTON EVENTS
// ==========================================

for (const [tool, button] of Object.entries(toolButtons)) {

    button.addEventListener("click", () => {

        selectTool(tool);

    });

}


// ==========================================
// 13. SIZE CONTROLS
// ==========================================

elements.penSize.addEventListener("input", () => {

    pen.size = Number(elements.penSize.value);

    elements.penValue.textContent =
        `${pen.size}px`;

});

elements.eraserSize.addEventListener("input", () => {

    eraser.size = Number(elements.eraserSize.value);

    elements.eraserValue.textContent =
        `${eraser.size}px`;

});


// ==========================================
// 14. STROKE STYLE
// ==========================================

function applyStrokeStyle(context, tool) {

    context.globalAlpha = 1;

    context.globalCompositeOperation = "source-over";

    context.strokeStyle =
        tool === "eraser"
            ? BACKGROUND_COLOR
            : pen.color;

    context.lineWidth =
        tool === "eraser"
            ? eraser.size
            : pen.size;

}


// ==========================================
// 15. SHAPE ASSIST
// ==========================================

function getAssistedEnd(start, end, tool) {

    if (!assist.enabled && !shiftPressed) {
        return end;
    }

    const dx = end.x - start.x;
    const dy = end.y - start.y;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Line angle snapping
    if (
        tool === "line" &&
        (assist.angleSnap || shiftPressed)
    ) {

        const angle = Math.atan2(dy, dx);

        const step =
            assist.angleStep * Math.PI / 180;

        const snapped =
            Math.round(angle / step) * step;

        const distance = Math.hypot(dx, dy);

        return {

            x: start.x + Math.cos(snapped) * distance,
            y: start.y + Math.sin(snapped) * distance

        };

    }

    const perfect =
        (tool === "rectangle" && shiftPressed) ||
        (tool === "circle" && assist.perfectShapes) ||
        (tool === "triangle" && shiftPressed);

    if (perfect) {

        const size = Math.max(absX, absY);

        return {

            x: start.x + Math.sign(dx || 1) * size,
            y: start.y + Math.sign(dy || 1) * size

        };

    }

    return end;

}


// ==========================================
// 16. SHAPE DRAWING
// ==========================================

function drawShape(context, start, rawEnd, tool) {

    const end = getAssistedEnd(
        start,
        rawEnd,
        tool
    );

    const width = end.x - start.x;
    const height = end.y - start.y;

    context.beginPath();

    applyStrokeStyle(context, tool);

    switch (tool) {

        case "line":

            context.moveTo(start.x, start.y);
            context.lineTo(end.x, end.y);

            break;

        case "rectangle":

            context.rect(
                start.x,
                start.y,
                width,
                height
            );

            break;

        case "circle":

            context.ellipse(
                start.x + width / 2,
                start.y + height / 2,
                Math.abs(width / 2),
                Math.abs(height / 2),
                0,
                0,
                Math.PI * 2
            );

            break;

        case "triangle":

            context.moveTo(
                start.x + width / 2,
                start.y
            );

            context.lineTo(
                start.x,
                end.y
            );

            context.lineTo(
                end.x,
                end.y
            );

            context.closePath();

            break;

    }

    context.stroke();

    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";

}


// ==========================================
// 17. PREVIEW SCHEDULING
// ==========================================

function schedulePreview(position) {

    pendingPosition = position;

    if (previewFrame) return;

    previewFrame = requestAnimationFrame(() => {

        previewFrame = 0;

        clearPreview();

        if (isDrawing && pendingPosition) {

            drawShape(
                previewCtx,
                startPosition,
                pendingPosition,
                drawingTool
            );

        }

    });

}


// ==========================================
// 18. START DRAWING
// ==========================================

canvas.addEventListener("pointerdown", event => {

    if (currentTool === "text") return;

    if (
        event.button !== 0 &&
        event.pointerType === "mouse"
    ) {
        return;
    }

    event.preventDefault();

    isDrawing = true;

    drawingTool = currentTool;

    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event);

    startPosition = position;
    lastPosition = position;

    if (shapeTools.has(drawingTool)) {

        pendingPosition = position;

        clearPreview();

        return;

    }

    ctx.beginPath();

    ctx.moveTo(
        position.x,
        position.y
    );

    applyStrokeStyle(ctx, drawingTool);

    ctx.lineTo(
        position.x + 0.01,
        position.y + 0.01
    );

    ctx.stroke();

});


// ==========================================
// 19. CONTINUE DRAWING
// ==========================================

canvas.addEventListener("pointermove", event => {

    if (!isDrawing) return;

    event.preventDefault();

    const events =
        event.getCoalescedEvents?.() || [event];

    for (const pointerEvent of events) {

        const position = getPosition(pointerEvent);

        if (shapeTools.has(drawingTool)) {

            schedulePreview(position);

            continue;

        }

        ctx.beginPath();

        ctx.moveTo(
            lastPosition.x,
            lastPosition.y
        );

        ctx.lineTo(
            position.x,
            position.y
        );

        applyStrokeStyle(ctx, drawingTool);

        ctx.stroke();

        lastPosition = position;

    }

});


// ==========================================
// 20. STOP DRAWING
// ==========================================

function stopDrawing(event, commit = true) {

    if (!isDrawing) return;

    const completedTool = drawingTool;

    const position = event
        ? getPosition(event)
        : (pendingPosition || lastPosition);

    if (previewFrame) {

        cancelAnimationFrame(previewFrame);

        previewFrame = 0;

    }

    // Commit final shape
    if (
        commit &&
        shapeTools.has(completedTool) &&
        position
    ) {

        drawShape(
            ctx,
            startPosition,
            position,
            completedTool
        );

    }

    isDrawing = false;

    clearPreview();

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    startPosition = null;
    lastPosition = null;
    pendingPosition = null;
    drawingTool = null;

    if (commit) {
        saveHistory();
    }

}

canvas.addEventListener("pointerup", event => {

    stopDrawing(event, true);

});

canvas.addEventListener("pointercancel", () => {

    stopDrawing(null, false);

});

canvas.addEventListener("lostpointercapture", () => {

    stopDrawing(null, false);

});


// ==========================================
// 21. SHIFT SUPPORT
// ==========================================

function handleShiftChange(pressed) {

    shiftPressed = pressed;

    if (
        isDrawing &&
        shapeTools.has(drawingTool) &&
        pendingPosition
    ) {

        schedulePreview(pendingPosition);

    }

}

document.addEventListener("keydown", event => {

    if (event.key === "Shift") {
        handleShiftChange(true);
    }

});

document.addEventListener("keyup", event => {

    if (event.key === "Shift") {
        handleShiftChange(false);
    }

});

window.addEventListener("blur", () => {

    handleShiftChange(false);

});


// ==========================================
// 22. TEXT TOOL
// ==========================================

canvas.addEventListener("click", event => {

    if (currentTool !== "text") return;

    const value = prompt("Enter your text:");

    if (!value?.trim()) return;

    const position = getPosition(event);

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    ctx.fillStyle = pen.color;

    ctx.font = "24px Arial";

    ctx.textBaseline = "top";

    ctx.fillText(
        value,
        position.x,
        position.y
    );

    saveHistory();

});


// ==========================================
// 23. UNDO / REDO
// ==========================================

elements.undo.addEventListener("click", undo);

elements.redo.addEventListener("click", redo);


// ==========================================
// 24. CLEAR CANVAS
// ==========================================

elements.clear.addEventListener("click", () => {

    if (
        !confirm(
            "Are you sure you want to clear the entire canvas?"
        )
    ) {
        return;
    }

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    ctx.fillStyle = BACKGROUND_COLOR;

    ctx.fillRect(
        0,
        0,
        canvas.width / dpr,
        canvas.height / dpr
    );

    clearPreview();

    saveHistory();

});


// ==========================================
// 25. EXPORT PNG
// ==========================================

elements.export.addEventListener("click", () => {

    canvas.toBlob(blob => {

        if (!blob) return;

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.download = "BlueNote.png";

        link.href = url;

        link.click();

        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 1000);

    }, "image/png");

});


// ==========================================
// 26. KEYBOARD SHORTCUTS
// ==========================================

const shortcuts = {

    p: "pen",
    e: "eraser",
    t: "text",
    l: "line",
    r: "rectangle",
    c: "circle",
    g: "triangle"

};

document.addEventListener("keydown", event => {

    if (
        event.target.matches("input, textarea, select") ||
        event.target.isContentEditable
    ) {
        return;
    }

    const key = event.key.toLowerCase();

    if (event.ctrlKey || event.metaKey) {

        if (key === "z" && !event.shiftKey) {

            event.preventDefault();

            undo();

        } else if (
            key === "y" ||
            (key === "z" && event.shiftKey)
        ) {

            event.preventDefault();

            redo();

        }

        return;

    }

    if (event.altKey) return;

    if (shortcuts[key]) {

        selectTool(shortcuts[key]);

    }

});


// ==========================================
// 27. RESPONSIVE RESIZING
// ==========================================

window.addEventListener("resize", () => {

    if (resizeFrame) {
        cancelAnimationFrame(resizeFrame);
    }

    resizeFrame = requestAnimationFrame(() => {

        resizeFrame = 0;

        resizeCanvas();

    });

});


// ==========================================
// 28. INITIALIZATION
// ==========================================

resizeCanvas();

selectTool("pen");

updateHistoryButtons();

closeToolMenu();

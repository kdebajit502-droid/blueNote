
// ==========================================
// BLUENOTE - DIGITAL ENGINEERING NOTEBOOK
// ==========================================


// ===== DOM ELEMENTS =====

const canvas = document.getElementById("drawing-canvas");

if (!canvas) {
    throw new Error("Drawing canvas not found!");
}

const ctx = canvas.getContext("2d");

const penButton = document.getElementById("pen-tool");
const eraserButton = document.getElementById("eraser-tool");
const textButton = document.getElementById("text-tool");

const lineButton = document.getElementById("line-tool");
const rectButton = document.getElementById("rect-tool");
const circleButton = document.getElementById("circle-tool");
const triangleButton = document.getElementById("triangle-tool");

const undoButton = document.getElementById("undo-btn");
const redoButton = document.getElementById("redo-btn");
const clearButton = document.getElementById("clear-btn");
const exportButton = document.getElementById("export-btn");


// ===== SIZE CONTROLS =====

const penSizeInput = document.getElementById("pen-size");
const eraserSizeInput = document.getElementById("eraser-size");

const penSizeValue = document.getElementById("pen-size-value");
const eraserSizeValue = document.getElementById("eraser-size-value");

const penSizeControl = document.getElementById("pen-size-control");
const eraserSizeControl = document.getElementById("eraser-size-control");


// ==========================================
// CANVAS SETTINGS
// ==========================================

const BACKGROUND_COLOR = "#174EA6";

let dpr = window.devicePixelRatio || 1;

let canvasInitialized = false;

let currentTool = "pen";
let drawingTool = null;

let isDrawing = false;

let startPosition = null;
let lastPosition = null;


// ==========================================
// PEN SETTINGS
// ==========================================

const pen = {
    color: "#FFFFFF",
    size: 2
};


// ==========================================
// ERASER SETTINGS
// ==========================================

const eraser = {
    size: 20
};


// ==========================================
// LINE & SHAPE ASSIST SETTINGS
// ==========================================

const assist = {
    enabled: true,
    angleSnap: true,
    angleStep: 45,
    perfectShapes: true
};

let shiftPressed = false;


// ==========================================
// TOOL COLLECTION
// ==========================================

const toolButtons = {
    pen: penButton,
    eraser: eraserButton,
    text: textButton,
    line: lineButton,
    rectangle: rectButton,
    circle: circleButton,
    triangle: triangleButton
};

const shapeTools = [
    "line",
    "rectangle",
    "circle",
    "triangle"
];


// ==========================================
// SHAPE PREVIEW LAYER
// ==========================================

const previewCanvas = document.createElement("canvas");
const previewCtx = previewCanvas.getContext("2d");

const canvasParent = canvas.parentElement;

if (getComputedStyle(canvasParent).position === "static") {
    canvasParent.style.position = "relative";
}

previewCanvas.style.position = "absolute";
previewCanvas.style.pointerEvents = "none";
previewCanvas.style.zIndex = "1";
previewCanvas.style.display = "block";

canvasParent.appendChild(previewCanvas);


// ==========================================
// HISTORY VARIABLES
// ==========================================

let history = [];
let historyIndex = -1;

const MAX_HISTORY = 50;


// ==========================================
// CONFIGURE CONTEXT
// ==========================================

function configureContext(context) {

    context.lineCap = "round";
    context.lineJoin = "round";

}


// ==========================================
// HISTORY FUNCTIONS
// ==========================================

function saveHistory() {

    history = history.slice(0, historyIndex + 1);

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


function restoreHistory() {

    const snapshot = history[historyIndex];

    ctx.putImageData(snapshot, 0, 0);

    updateHistoryButtons();

}


function updateHistoryButtons() {

    undoButton.disabled = historyIndex <= 0;

    redoButton.disabled = historyIndex >= history.length - 1;

}


// ==========================================
// PREVIEW CANVAS RESIZING
// ==========================================

function resizePreviewCanvas(rect) {

    previewCanvas.width = Math.round(rect.width * dpr);
    previewCanvas.height = Math.round(rect.height * dpr);

    previewCanvas.style.width = `${rect.width}px`;
    previewCanvas.style.height = `${rect.height}px`;

    previewCanvas.style.left = `${canvas.offsetLeft}px`;
    previewCanvas.style.top = `${canvas.offsetTop}px`;

    previewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    configureContext(previewCtx);

}


// ==========================================
// CLEAR SHAPE PREVIEW
// ==========================================

function clearPreview() {

    previewCtx.clearRect(
        0,
        0,
        previewCanvas.width / dpr,
        previewCanvas.height / dpr
    );

}


// ==========================================
// CANVAS RESIZING
// ==========================================

function resizeCanvas() {

    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    const oldCanvas = document.createElement("canvas");

    oldCanvas.width = canvas.width;
    oldCanvas.height = canvas.height;

    const oldCtx = oldCanvas.getContext("2d");

    if (oldCanvas.width && oldCanvas.height) {
        oldCtx.drawImage(canvas, 0, 0);
    }

    dpr = window.devicePixelRatio || 1;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    configureContext(ctx);

    if (!canvasInitialized) {

        ctx.fillStyle = BACKGROUND_COLOR;

        ctx.fillRect(
            0,
            0,
            rect.width,
            rect.height
        );

        canvasInitialized = true;

    } else if (oldCanvas.width && oldCanvas.height) {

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

    clearPreview();

    resizePreviewCanvas(rect);

    history = [];
    historyIndex = -1;

    saveHistory();

}


// ==========================================
// INITIALIZE CANVAS
// ==========================================

resizeCanvas();


// ==========================================
// TOOL SELECTION
// ==========================================

function selectTool(tool) {

    currentTool = tool;

    Object.entries(toolButtons).forEach(([name, button]) => {

        if (!button) return;

        button.classList.toggle(
            "active",
            name === tool
        );

    });

    document.querySelectorAll(".size-control").forEach(control => {

        control.classList.remove("visible");

    });

    const controls = {
        pen: penSizeControl,
        eraser: eraserSizeControl
    };

    if (controls[tool]) {
        controls[tool].classList.add("visible");
    }

    canvas.classList.toggle(
        "text-mode",
        tool === "text"
    );

    canvas.style.cursor =
        tool === "eraser" ? "cell" :
        tool === "text" ? "text" :
        "crosshair";

}


// ==========================================
// TOOL BUTTON EVENTS
// ==========================================

penButton.addEventListener("click", () => selectTool("pen"));

eraserButton.addEventListener("click", () => selectTool("eraser"));

textButton.addEventListener("click", () => selectTool("text"));

lineButton.addEventListener("click", () => selectTool("line"));

rectButton.addEventListener("click", () => selectTool("rectangle"));

circleButton.addEventListener("click", () => selectTool("circle"));

triangleButton.addEventListener("click", () => selectTool("triangle"));


// ==========================================
// SIZE CONTROLS
// ==========================================

penSizeInput.addEventListener("input", () => {

    pen.size = Number(penSizeInput.value);

    penSizeValue.textContent = `${pen.size}px`;

});


eraserSizeInput.addEventListener("input", () => {

    eraser.size = Number(eraserSizeInput.value);

    eraserSizeValue.textContent = `${eraser.size}px`;

});


// ==========================================
// APPLY TOOL STYLE
// ==========================================

function applyStrokeStyle(context, tool) {

    context.lineCap = "round";
    context.lineJoin = "round";

    context.globalAlpha = 1;

    if (tool === "eraser") {

        context.globalCompositeOperation = "source-over";

        context.strokeStyle = BACKGROUND_COLOR;

        context.lineWidth = eraser.size;

    } else {

        context.globalCompositeOperation = "source-over";

        context.strokeStyle = pen.color;

        context.lineWidth = pen.size;

    }

}


// ==========================================
// POINTER POSITION
// ==========================================

function getPosition(event) {

    const rect = canvas.getBoundingClientRect();

    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };

}


// ==========================================
// LINE & SHAPE ASSIST ENGINE
// ==========================================

function getAssistedEnd(start, end, tool) {

    if (!assist.enabled && !shiftPressed) {
        return end;
    }

    const dx = end.x - start.x;
    const dy = end.y - start.y;

    const distance = Math.hypot(dx, dy);

    if (distance === 0) return end;


    // LINE ANGLE SNAP

    if (
        tool === "line" &&
        (assist.angleSnap || shiftPressed)
    ) {

        const angle = Math.atan2(dy, dx);

        const step = assist.angleStep * Math.PI / 180;

        const snappedAngle =
            Math.round(angle / step) * step;

        return {
            x: start.x + Math.cos(snappedAngle) * distance,
            y: start.y + Math.sin(snappedAngle) * distance
        };

    }


    // RECTANGLE: FREEFORM BY DEFAULT
    // HOLD SHIFT TO DRAW A PERFECT SQUARE

    if (tool === "rectangle" && shiftPressed) {

        const size = Math.max(
            Math.abs(dx),
            Math.abs(dy)
        );

        return {
            x: start.x + Math.sign(dx || 1) * size,
            y: start.y + Math.sign(dy || 1) * size
        };

    }


    // CIRCLE: ALWAYS PERFECT

    if (tool === "circle" && assist.perfectShapes) {

        const size = Math.max(
            Math.abs(dx),
            Math.abs(dy)
        );

        return {
            x: start.x + Math.sign(dx || 1) * size,
            y: start.y + Math.sign(dy || 1) * size
        };

    }


    // TRIANGLE: SYMMETRICAL WITH SHIFT

    if (tool === "triangle" && shiftPressed) {

        const size = Math.max(
            Math.abs(dx),
            Math.abs(dy)
        );

        return {
            x: start.x + Math.sign(dx || 1) * size,
            y: start.y + Math.sign(dy || 1) * size
        };

    }

    return end;

}


// ==========================================
// DRAW SHAPES
// ==========================================

function drawShape(context, start, end, tool) {

    end = getAssistedEnd(start, end, tool);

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
// START DRAWING
// ==========================================

canvas.addEventListener("pointerdown", (event) => {

    if (currentTool === "text") return;

    if (event.button !== 0 && event.pointerType === "mouse") return;

    event.preventDefault();

    isDrawing = true;

    drawingTool = currentTool;

    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event);

    startPosition = position;
    lastPosition = position;

    if (shapeTools.includes(drawingTool)) {

        clearPreview();

        return;

    }

    ctx.beginPath();

    ctx.moveTo(position.x, position.y);

    applyStrokeStyle(ctx, drawingTool);

    ctx.lineTo(
        position.x + 0.01,
        position.y + 0.01
    );

    ctx.stroke();

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

});


// ==========================================
// CONTINUE DRAWING
// ==========================================

canvas.addEventListener("pointermove", (event) => {

    if (!isDrawing) return;

    event.preventDefault();

    const position = getPosition(event);

    if (shapeTools.includes(drawingTool)) {

        clearPreview();

        drawShape(
            previewCtx,
            startPosition,
            position,
            drawingTool
        );

        return;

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

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    lastPosition = position;

});


// ==========================================
// STOP DRAWING
// ==========================================

function stopDrawing(event, commit = true) {

    if (!isDrawing) return;

    const completedTool = drawingTool;

    const position = event
        ? getPosition(event)
        : lastPosition;

    isDrawing = false;

    if (commit && shapeTools.includes(completedTool)) {

        if (position) {

            drawShape(
                ctx,
                startPosition,
                position,
                completedTool
            );

        }

    }

    clearPreview();

    ctx.closePath();

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    startPosition = null;
    lastPosition = null;
    drawingTool = null;

    if (commit) {
        saveHistory();
    }

}


canvas.addEventListener("pointerup", (event) => {

    stopDrawing(event, true);

});


canvas.addEventListener("pointercancel", () => {

    stopDrawing(null, false);

});


canvas.addEventListener("lostpointercapture", () => {

    stopDrawing(null, false);

});


// ==========================================
// SHIFT KEY SUPPORT
// ==========================================

document.addEventListener("keydown", (event) => {

    if (event.key === "Shift") {

        shiftPressed = true;

        if (isDrawing && shapeTools.includes(drawingTool)) {
            clearPreview();
        }

    }

});


document.addEventListener("keyup", (event) => {

    if (event.key === "Shift") {

        shiftPressed = false;

        if (isDrawing && shapeTools.includes(drawingTool)) {
            clearPreview();
        }

    }

});


window.addEventListener("blur", () => {

    shiftPressed = false;

});


// ==========================================
// TEXT TOOL
// ==========================================

canvas.addEventListener("click", (event) => {

    if (currentTool !== "text") return;

    const text = prompt("Enter your text:");

    if (text === null || text.trim() === "") return;

    const position = getPosition(event);

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    ctx.fillStyle = pen.color;

    ctx.font = "24px Arial";

    ctx.textBaseline = "top";

    ctx.fillText(
        text,
        position.x,
        position.y
    );

    saveHistory();

});


// ==========================================
// UNDO / REDO BUTTONS
// ==========================================

undoButton.addEventListener("click", undo);

redoButton.addEventListener("click", redo);


// ==========================================
// CLEAR ALL
// ==========================================

clearButton.addEventListener("click", () => {

    const confirmed = confirm(
        "Are you sure you want to clear the entire canvas?"
    );

    if (!confirmed) return;

    const rect = canvas.getBoundingClientRect();

    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    ctx.fillStyle = BACKGROUND_COLOR;

    ctx.fillRect(
        0,
        0,
        rect.width,
        rect.height
    );

    clearPreview();

    saveHistory();

});


// ==========================================
// EXPORT AS PNG
// ==========================================

exportButton.addEventListener("click", () => {

    const link = document.createElement("a");

    link.download = "BlueNote.png";

    link.href = canvas.toDataURL("image/png");

    link.click();

});


// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================

document.addEventListener("keydown", (event) => {

    if (
        event.target.matches("input, textarea, select") ||
        event.target.isContentEditable
    ) return;

    const key = event.key.toLowerCase();

    if (
        (event.ctrlKey || event.metaKey) &&
        key === "z" &&
        !event.shiftKey
    ) {

        event.preventDefault();

        undo();

        return;

    }

    if (
        (event.ctrlKey || event.metaKey) &&
        (
            key === "y" ||
            (key === "z" && event.shiftKey)
        )
    ) {

        event.preventDefault();

        redo();

        return;

    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

    switch (key) {

        case "p":
            selectTool("pen");
            break;

        case "e":
            selectTool("eraser");
            break;

        case "t":
            selectTool("text");
            break;

        case "l":
            selectTool("line");
            break;

        case "r":
            selectTool("rectangle");
            break;

        case "c":
            selectTool("circle");
            break;

        case "g":
            selectTool("triangle");
            break;

    }

});


// ==========================================
// WINDOW RESIZE
// ==========================================

let resizeTimeout;

window.addEventListener("resize", () => {

    clearTimeout(resizeTimeout);

    resizeTimeout = setTimeout(() => {

        resizeCanvas();

    }, 150);

});


// ==========================================
// INITIAL BUTTON STATE
// ==========================================

selectTool("pen");

updateHistoryButtons();

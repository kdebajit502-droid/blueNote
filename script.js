
// ==========================================
// BLUENOTE - DIGITAL ENGINEERING NOTEBOOK
// ==========================================


// ===== DOM ELEMENTS =====

const canvas = document.getElementById("drawing-canvas");
const ctx = canvas.getContext("2d");

const penButton = document.getElementById("pen-tool");
const eraserButton = document.getElementById("eraser-tool");
const textButton = document.getElementById("text-tool");

const undoButton = document.getElementById("undo-btn");
const redoButton = document.getElementById("redo-btn");
const clearButton = document.getElementById("clear-btn");
const exportButton = document.getElementById("export-btn");


// ===== CANVAS SETTINGS =====

const BACKGROUND_COLOR = "#174EA6";

let currentTool = "pen";
let isDrawing = false;

const pen = {
    color: "#FFFFFF",
    size: 2
};

const eraser = {
    size: 20
};


// ===== HISTORY VARIABLES =====

let history = [];
let historyIndex = -1;

const MAX_HISTORY = 50;


// ===== HISTORY FUNCTIONS =====

function saveHistory() {

    // Remove future states after undo
    history = history.slice(0, historyIndex + 1);

    // Save current canvas
    const snapshot = ctx.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
    );

    history.push(snapshot);

    // Limit history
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

    redoButton.disabled =
        historyIndex >= history.length - 1;
}


// ===== CANVAS RESIZING =====

function resizeCanvas() {

    const rect = canvas.getBoundingClientRect();

    const dpr = window.devicePixelRatio || 1;

    // Save previous canvas
    const oldCanvas = document.createElement("canvas");

    oldCanvas.width = canvas.width;
    oldCanvas.height = canvas.height;

    const oldCtx = oldCanvas.getContext("2d");

    if (oldCanvas.width && oldCanvas.height) {
        oldCtx.drawImage(canvas, 0, 0);
    }

    // Resize canvas
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    // Set drawing scale
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Restore background
    ctx.fillStyle = BACKGROUND_COLOR;

    ctx.fillRect(
        0,
        0,
        rect.width,
        rect.height
    );

    // Restore previous drawing
    if (oldCanvas.width && oldCanvas.height) {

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

    // New canvas dimensions require fresh history
    history = [];
    historyIndex = -1;

    saveHistory();
}


// ===== INITIALIZE CANVAS =====

resizeCanvas();


// ===== TOOL SELECTION =====

function selectTool(tool) {

    currentTool = tool;

    penButton.classList.toggle("active", tool === "pen");

    eraserButton.classList.toggle("active", tool === "eraser");

    textButton.classList.toggle("active", tool === "text");

    canvas.classList.toggle("text-mode", tool === "text");

    canvas.style.cursor =
        tool === "eraser" ? "cell" :
        tool === "text" ? "text" :
        "crosshair";
}


// Pen selection
penButton.addEventListener("click", () => {
    selectTool("pen");
});


// Eraser selection
eraserButton.addEventListener("click", () => {
    selectTool("eraser");
});


// Text selection
textButton.addEventListener("click", () => {
    selectTool("text");
});


// ===== POINTER POSITION =====

function getPosition(event) {

    const rect = canvas.getBoundingClientRect();

    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}


// ===== START DRAWING =====

canvas.addEventListener("pointerdown", (event) => {

    // Text tool does not draw
    if (currentTool === "text") return;

    isDrawing = true;

    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event);

    ctx.beginPath();

    ctx.moveTo(position.x, position.y);

    ctx.lineWidth =
        currentTool === "eraser"
            ? eraser.size
            : pen.size;

    ctx.strokeStyle =
        currentTool === "eraser"
            ? BACKGROUND_COLOR
            : pen.color;

    // Draw a dot on click
    ctx.lineTo(
        position.x + 0.01,
        position.y + 0.01
    );

    ctx.stroke();
});


// ===== CONTINUE DRAWING =====

canvas.addEventListener("pointermove", (event) => {

    if (!isDrawing) return;

    const position = getPosition(event);

    ctx.lineTo(position.x, position.y);

    ctx.strokeStyle =
        currentTool === "eraser"
            ? BACKGROUND_COLOR
            : pen.color;

    ctx.lineWidth =
        currentTool === "eraser"
            ? eraser.size
            : pen.size;

    ctx.stroke();
});


// ===== STOP DRAWING =====

function stopDrawing() {

    if (!isDrawing) return;

    isDrawing = false;

    ctx.closePath();

    // Save drawing or erasing action
    saveHistory();
}


canvas.addEventListener("pointerup", stopDrawing);

canvas.addEventListener("pointercancel", stopDrawing);

canvas.addEventListener("lostpointercapture", stopDrawing);


// ===== TEXT TOOL =====

canvas.addEventListener("click", (event) => {

    if (currentTool !== "text") return;

    const text = prompt("Enter your text:");

    if (text === null || text.trim() === "") return;

    const position = getPosition(event);

    ctx.fillStyle = pen.color;

    ctx.font = "24px Arial";

    ctx.textBaseline = "top";

    ctx.fillText(
        text,
        position.x,
        position.y
    );

    // Save text action
    saveHistory();
});


// ===== UNDO BUTTON =====

undoButton.addEventListener("click", undo);


// ===== REDO BUTTON =====

redoButton.addEventListener("click", redo);


// ===== CLEAR ALL =====

clearButton.addEventListener("click", () => {

    const confirmed = confirm(
        "Are you sure you want to clear the entire canvas?"
    );

    if (!confirmed) return;

    const rect = canvas.getBoundingClientRect();

    // Restore blue background
    ctx.fillStyle = BACKGROUND_COLOR;

    ctx.fillRect(
        0,
        0,
        rect.width,
        rect.height
    );

    // Save clear action
    saveHistory();
});


// ===== EXPORT AS PNG =====

exportButton.addEventListener("click", () => {

    const link = document.createElement("a");

    link.download = "BlueNote.png";

    link.href = canvas.toDataURL("image/png");

    link.click();
});


// ===== KEYBOARD SHORTCUTS =====

document.addEventListener("keydown", (event) => {

    if (!(event.ctrlKey || event.metaKey)) return;

    // Don't interfere with text inputs
    if (
        event.target.matches("input, textarea, select") ||
        event.target.isContentEditable
    ) return;

    const key = event.key.toLowerCase();

    // Undo: Ctrl + Z
    if (key === "z" && !event.shiftKey) {

        event.preventDefault();

        undo();
    }

    // Redo: Ctrl + Y
    // Redo: Ctrl + Shift + Z
    else if (
        key === "y" ||
        (key === "z" && event.shiftKey)
    ) {

        event.preventDefault();

        redo();
    }
});


// ===== WINDOW RESIZE =====

let resizeTimeout;

window.addEventListener("resize", () => {

    clearTimeout(resizeTimeout);

    resizeTimeout = setTimeout(() => {
        resizeCanvas();
    }, 150);

});


// ===== INITIAL BUTTON STATE =====

updateHistoryButtons();

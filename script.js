
const canvas = document.getElementById("drawing-canvas");
const ctx = canvas.getContext("2d");

const penButton = document.getElementById("pen-tool");
const eraserButton = document.getElementById("eraser-tool");

// Canvas size
function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
}

resizeCanvas();

// Drawing settings
let currentTool = "pen";
let isDrawing = false;

const pen = {
    color: "#FFFFFF",
    size: 2
};

const eraser = {
    size: 20
};

// Tool selection
function selectTool(tool) {
    currentTool = tool;

    penButton.classList.toggle("active", tool === "pen");
    eraserButton.classList.toggle("active", tool === "eraser");

    canvas.style.cursor = tool === "eraser"
        ? "cell"
        : "crosshair";
}

penButton.addEventListener("click", () => {
    selectTool("pen");
});

eraserButton.addEventListener("click", () => {
    selectTool("eraser");
});

// Get pointer position
function getPosition(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}

// Start drawing
canvas.addEventListener("pointerdown", (event) => {
    isDrawing = true;

    canvas.setPointerCapture(event.pointerId);

    const position = getPosition(event);

    ctx.beginPath();
    ctx.moveTo(position.x, position.y);

    ctx.lineWidth = currentTool === "eraser"
        ? eraser.size
        : pen.size;

    ctx.strokeStyle = currentTool === "eraser"
        ? "#174EA6"
        : pen.color;

    // Draw a dot on a simple click
    ctx.lineTo(position.x + 0.01, position.y + 0.01);
    ctx.stroke();
});

// Continue drawing
canvas.addEventListener("pointermove", (event) => {
    if (!isDrawing) return;

    const position = getPosition(event);

    ctx.lineTo(position.x, position.y);

    ctx.strokeStyle = currentTool === "eraser"
        ? "#174EA6"
        : pen.color;

    ctx.lineWidth = currentTool === "eraser"
        ? eraser.size
        : pen.size;

    ctx.stroke();
});

// Stop drawing
function stopDrawing() {
    isDrawing = false;
    ctx.closePath();
}

canvas.addEventListener("pointerup", stopDrawing);
canvas.addEventListener("pointercancel", stopDrawing);
canvas.addEventListener("lostpointercapture", stopDrawing);

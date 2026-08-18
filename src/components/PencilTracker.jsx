import { useEffect, useRef, useState } from "react";
import Controls from "./Controls";
import CameraView from "./CameraView";

export default function PencilTracker() {
  const videoRef = useRef(null);
  const drawingCanvasRef = useRef(null);
  const trackingCanvasRef = useRef(null);

  const streamRef = useRef(null);
  const scanCanvasRef = useRef(null);
  const animationRef = useRef(null);

  const previousXRef = useRef(null);
  const previousYRef = useRef(null);

  const smoothXRef = useRef(null);
  const smoothYRef = useRef(null);

  const spaceDownRef = useRef(false);
  const newStrokeRef = useRef(true);
  const reverseModeRef = useRef(false);

  const [reverseMode, setReverseMode] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [status, setStatus] = useState("Camera not started");

  const smoothing = 0.35;

  /*
    ================================
    Pink detection
    ================================
  */

  function isPink(r, g, b) {
    return r > 150 && b > 100 && g < 130 && r > g * 1.4 && b > g * 1.2;
  }

  /*
    ================================
    Start camera
    ================================
  */

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: {
            ideal: 640,
          },
          height: {
            ideal: 480,
          },
          facingMode: "user",
        },
        audio: false,
      });

      streamRef.current = stream;

      const video = videoRef.current;

      video.srcObject = stream;

      await video.play();

      setStatus("Camera running — find the pink pencil");

      startTracking();
    } catch (error) {
      console.error(error);

      setStatus(`Camera error: ${error.message}`);
    }
  }

  /*
    ================================
    Clear
    ================================
  */

  function clearDrawing() {
    const canvas = drawingCanvasRef.current;

    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    previousXRef.current = null;
    previousYRef.current = null;

    smoothXRef.current = null;
    smoothYRef.current = null;

    newStrokeRef.current = true;
  }

  /*
    ================================
    Save
    ================================
  */

  function saveDrawing() {
    const canvas = drawingCanvasRef.current;

    const image = canvas.toDataURL("image/png");

    const link = document.createElement("a");

    link.download = `pencil-drawing-${Date.now()}.png`;

    link.href = image;

    link.click();
  }

  /*
    ================================
    Reverse mode
    ================================
  */

  function toggleReverse() {
    const next = !reverseModeRef.current;

    reverseModeRef.current = next;

    setReverseMode(next);

    previousXRef.current = null;
    previousYRef.current = null;

    smoothXRef.current = null;
    smoothYRef.current = null;

    newStrokeRef.current = true;
  }

  /*
    ================================
    Tracking
    ================================
  */

  function startTracking() {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }

    if (!scanCanvasRef.current) {
      scanCanvasRef.current = document.createElement("canvas");

      scanCanvasRef.current.width = 640;
      scanCanvasRef.current.height = 480;
    }

    trackFrame();
  }

  function trackFrame() {
    const video = videoRef.current;

    const drawingCanvas = drawingCanvasRef.current;

    const trackingCanvas = trackingCanvasRef.current;

    const scanCanvas = scanCanvasRef.current;

    if (!video || !drawingCanvas || !trackingCanvas) {
      return;
    }

    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      animationRef.current = requestAnimationFrame(trackFrame);

      return;
    }

    const scanCtx = scanCanvas.getContext("2d", {
      willReadFrequently: true,
    });

    const trackCtx = trackingCanvas.getContext("2d");

    const drawCtx = drawingCanvas.getContext("2d");

    /*
      Read original camera image.
    */

    scanCtx.drawImage(video, 0, 0, 640, 480);

    const image = scanCtx.getImageData(0, 0, 640, 480);

    const pixels = image.data;

    let minX = 640;
    let minY = 480;

    let maxX = 0;
    let maxY = 0;

    let count = 0;

    /*
      Scan every third pixel.
    */

    for (let y = 0; y < 480; y += 3) {
      for (let x = 0; x < 640; x += 3) {
        const index = (y * 640 + x) * 4;

        const r = pixels[index];
        const g = pixels[index + 1];
        const b = pixels[index + 2];

        if (isPink(r, g, b)) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);

          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);

          count++;
        }
      }
    }

    /*
      Clear tracking overlay.
    */

    trackCtx.clearRect(0, 0, 640, 480);

    /*
      No pink object.
    */

    if (count <= 20) {
      previousXRef.current = null;
      previousYRef.current = null;

      newStrokeRef.current = true;

      setStatus("Looking for pink pencil...");

      animationRef.current = requestAnimationFrame(trackFrame);

      return;
    }

    const width = maxX - minX;

    const height = maxY - minY;

    /*
      Original camera coordinate.
    */

    const cameraX = minX + width / 2;

    const cameraY = minY + height / 2;

    /*
      NORMAL:
        Follow visible pen movement.

      REVERSE:
        Flip horizontal movement.
    */

    let targetX;

    if (reverseModeRef.current) {
      targetX = 640 - cameraX;
    } else {
      targetX = cameraX;
    }

    const targetY = cameraY;

    /*
      Smooth movement.
    */

    if (smoothXRef.current === null) {
      smoothXRef.current = targetX;
      smoothYRef.current = targetY;
    } else {
      smoothXRef.current += (targetX - smoothXRef.current) * smoothing;

      smoothYRef.current += (targetY - smoothYRef.current) * smoothing;
    }

    const x = smoothXRef.current;

    const y = smoothYRef.current;

    /*
      ================================
      Draw only while Space is held
      ================================
    */

    if (spaceDownRef.current) {
      if (newStrokeRef.current) {
        previousXRef.current = x;
        previousYRef.current = y;

        newStrokeRef.current = false;
      } else {
        const previousX = previousXRef.current;

        const previousY = previousYRef.current;

        const distance = Math.hypot(x - previousX, y - previousY);

        /*
          Prevent huge accidental jumps.
        */

        if (distance < 100) {
          drawCtx.beginPath();

          drawCtx.moveTo(previousX, previousY);

          drawCtx.lineTo(x, y);

          drawCtx.strokeStyle = "#ffffff";

          drawCtx.lineWidth = 5;

          drawCtx.lineCap = "round";

          drawCtx.lineJoin = "round";

          drawCtx.stroke();
        }

        previousXRef.current = x;
        previousYRef.current = y;
      }
    } else {
      previousXRef.current = null;
      previousYRef.current = null;
    }

    /*
      ================================
      Tracking box
      ================================
    */

    /*
      Webcam is mirrored visually,
      so mirror the tracking box too.
    */

    const screenBoxX = 640 - maxX;

    trackCtx.strokeStyle = "#00ff00";

    trackCtx.lineWidth = 3;

    trackCtx.strokeRect(screenBoxX, minY, width, height);

    /*
      Tracking dot.
    */

    const screenCenterX = 640 - cameraX;

    trackCtx.beginPath();

    trackCtx.arc(screenCenterX, cameraY, 8, 0, Math.PI * 2);

    trackCtx.fillStyle = spaceDownRef.current ? "#00ff00" : "#ffaa00";

    trackCtx.fill();

    /*
      Coordinates.
    */

    trackCtx.fillStyle = "#fff";
    trackCtx.font = "16px Arial";

    trackCtx.fillText(
      `Draw X: ${Math.round(x)} Y: ${Math.round(y)}`,
      screenBoxX,
      Math.max(20, minY - 10),
    );

    /*
      Status.
    */

    if (spaceDownRef.current) {
      setStatus(
        reverseModeRef.current
          ? `✏️ DRAWING — REVERSE — X: ${Math.round(x)} Y: ${Math.round(y)}`
          : `✏️ DRAWING — NORMAL — X: ${Math.round(x)} Y: ${Math.round(y)}`,
      );
    } else {
      setStatus(
        reverseModeRef.current
          ? "👆 Reverse Mode — HOLD SPACE TO DRAW"
          : "👆 Normal Mode — HOLD SPACE TO DRAW",
      );
    }

    animationRef.current = requestAnimationFrame(trackFrame);
  }

  /*
    ================================
    Keyboard controls
    ================================
  */

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.code === "Space") {
        event.preventDefault();

        if (!spaceDownRef.current) {
          spaceDownRef.current = true;

          setSpaceDown(true);

          newStrokeRef.current = true;
        }
      }

      if (event.key.toLowerCase() === "c") {
        clearDrawing();
      }

      if (event.key.toLowerCase() === "r") {
        toggleReverse();
      }
    }

    function handleKeyUp(event) {
      if (event.code === "Space") {
        event.preventDefault();

        spaceDownRef.current = false;

        setSpaceDown(false);

        newStrokeRef.current = true;

        previousXRef.current = null;
        previousYRef.current = null;
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);

      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  /*
    ================================
    Cleanup
    ================================
  */

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      }
    };
  }, []);

  return (
    <>
      <Controls
        onStart={startCamera}
        onClear={clearDrawing}
        onSave={saveDrawing}
        onReverse={toggleReverse}
        reverseMode={reverseMode}
        spaceDown={spaceDown}
        status={status}
      />

      <CameraView
        videoRef={videoRef}
        drawingCanvasRef={drawingCanvasRef}
        trackingCanvasRef={trackingCanvasRef}
      />
    </>
  );
}

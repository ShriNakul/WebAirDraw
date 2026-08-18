export default function CameraView({
  videoRef,
  drawingCanvasRef,
  trackingCanvasRef,
}) {
  return (
    <div className="container">
      <video ref={videoRef} id="webcam" autoPlay playsInline muted />

      <canvas
        ref={drawingCanvasRef}
        width="640"
        height="480"
        id="drawingCanvas"
      />

      <canvas
        ref={trackingCanvasRef}
        width="640"
        height="480"
        id="trackingCanvas"
      />
    </div>
  );
}

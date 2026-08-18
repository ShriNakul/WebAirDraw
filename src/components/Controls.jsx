export default function Controls({
  onStart,
  onClear,
  onSave,
  onReverse,
  reverseMode,
  spaceDown,
  status,
}) {
  return (
    <>
      <div className="controls">
        <button onClick={onStart}>Start Camera</button>

        <button onClick={onClear}>Clear Drawing</button>

        <button onClick={onSave}>Save Drawing</button>

        <button
          id="reverseButton"
          className={reverseMode ? "active" : ""}
          onClick={onReverse}
        >
          Reverse Mode: {reverseMode ? "ON" : "OFF"}
        </button>

        <span id="drawIndicator" className={spaceDown ? "active" : ""}>
          {spaceDown ? "✏️ PEN DOWN" : "✋ PEN UP"}
        </span>
      </div>

      <div id="status">{status}</div>
    </>
  );
}

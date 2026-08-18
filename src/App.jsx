import PencilTracker from "./components/PencilTracker";
import "./styles.css";

export default function App() {
  return (
    <div className="app">
      <h1>✏️ Web Pencil Drawing</h1>

      <p>
        Hold <strong>SPACE</strong> to draw. Release it to lift the pencil.
      </p>

      <PencilTracker />
    </div>
  );
}

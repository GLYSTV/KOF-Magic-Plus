import { DEFAULT_LAYOUT, type ControlsLayout } from "../game/controlsLayout";
import { TouchControls } from "./TouchControls";
import "./controls.css";

interface Props {
  layout: ControlsLayout;
  onChange: (layout: ControlsLayout) => void;
  onClose: () => void;
}

const SLIDERS = [
  { key: "joyScale", label: "Tamaño del joystick", min: 0.7, max: 1.4 },
  { key: "padScale", label: "Tamaño de los botones", min: 0.6, max: 1.3 },
  { key: "opacity", label: "Visibilidad", min: 0.3, max: 1 },
] as const;

export default function ControlsEditor({ layout, onChange, onClose }: Props) {
  return (
    <div className="ce">
      <div className="ce-panel">
        <b>Ajustar controles</b>
        <small>Arrastra el joystick o los ataques A/B/C/D. E, F y Burla quedan fijos abajo.</small>
        {SLIDERS.map((s) => (
          <label key={s.key}>
            <span>{s.label}</span>
            <input type="range" min={s.min} max={s.max} step={0.05} value={layout[s.key]} onChange={(e) => onChange({ ...layout, [s.key]: Number(e.target.value) })} />
            <em>{Math.round(layout[s.key] * 100)}%</em>
          </label>
        ))}
        <div>
          <button type="button" onClick={() => onChange({ ...DEFAULT_LAYOUT })}>Restablecer</button>
          <button type="button" className="ok" onClick={onClose}>Listo</button>
        </div>
      </div>
      <div className="ce-controls">
        <TouchControls onAction={() => {}} layout={layout} onMove={onChange} />
      </div>
    </div>
  );
}

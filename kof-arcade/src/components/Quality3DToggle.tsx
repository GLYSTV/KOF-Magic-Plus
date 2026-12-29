import { type Render3DMode, save3DMode } from '../game/quality3d';

export interface Quality3DToggleProps {
  mode: Render3DMode;
  onChange: (next: Render3DMode) => void;
}

export function Quality3DToggle({ mode, onChange }: Quality3DToggleProps) {
  const options: { id: Render3DMode; label: string }[] = [
    { id: 'off', label: '2D' },
    { id: 'low', label: '3D Ligero' },
    { id: 'high', label: '3D Alto' },
  ];

  return (
    <div
      style={{
        display: 'inline-flex',
        gap: 6,
        padding: 4,
        borderRadius: 8,
        background: 'rgba(15, 23, 42, 0.78)',
        border: '1px solid rgba(148, 163, 184, 0.35)',
        zIndex: 40,
      }}
    >
      {options.map((opt) => {
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              save3DMode(opt.id);
              onChange(opt.id);
            }}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              color: active ? '#0f172a' : '#e2e8f0',
              background: active ? '#38bdf8' : 'transparent',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

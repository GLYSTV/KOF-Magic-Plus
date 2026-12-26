import { ART } from "./SelectScreen";
import type { CharacterDef } from "../game/characters";
import type { StageDef } from "../game/types";
import "./versus.css";

interface Props {
  team1: CharacterDef[];
  team2: CharacterDef[];
  stage: StageDef;
  rivalLabel: string;
  onFight: () => void;
  onBack: () => void;
}

function FighterCard({ character, index }: { character: CharacterDef; index: number }) {
  return (
    <div className="vs-card">
      <div className="vs-art" style={{ background: `radial-gradient(circle at 50% 30%, ${character.palette.glow}, #05060c 75%)` }}>
        {ART[character.id] ? <img src={ART[character.id]} alt={character.name} /> : <span>{character.name.slice(0, 1)}</span>}
      </div>
      <small>FIGHTER 0{index + 1}</small>
      <b>{character.name}</b>
      <i>{character.title}</i>
    </div>
  );
}

export default function VersusScreen({ team1, team2, stage, rivalLabel, onFight, onBack }: Props) {
  return (
    <main className="vs">
      <header>
        <p>MAGIC BATTLE ARENA · MATCH INTRO</p>
        <div className="vs-logo"><em>V</em>S</div>
        <span>PREPÁRATE PARA COMBATIR</span>
      </header>
      <section className="vs-teams">
        <div className="vs-side red">
          <h2>JUGADOR 1</h2>
          <div>{team1.map((c, i) => <FighterCard key={c.id} character={c} index={i} />)}</div>
        </div>
        <div className="vs-mid">VS</div>
        <div className="vs-side blue">
          <h2>{rivalLabel}</h2>
          <div>{team2.map((c, i) => <FighterCard key={c.id} character={c} index={i} />)}</div>
        </div>
      </section>
      <div className="vs-stage">
        <small>ESCENARIO SELECCIONADO</small>
        <b>{stage.name}</b>
      </div>
      <div className="vs-actions">
        <button type="button" className="vs-back" onClick={onBack}>← Volver</button>
        <button type="button" className="vs-go" onClick={onFight}>¡COMENZAR COMBATE! ▶</button>
      </div>
      <footer>MAGIC BATTLE ARENA · ANDROID READY</footer>
    </main>
  );
}

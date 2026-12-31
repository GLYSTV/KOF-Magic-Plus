import { ART } from "./SelectScreen";
import type { CharacterDef } from "../game/characters";
import type { StageDef } from "../game/types";
import "./versus.css";

interface Props {
  team1: CharacterDef[];
  team2: CharacterDef[];
  stage: StageDef;
  rivalLabel: string;
  roundLabel?:string;
  chapter?: { title:string; story:string };
  onFight: () => void;
  onBack: () => void;
}

function FighterCard({ character, index }: { character: CharacterDef; index: number }) {
  return (
    <div className="mi-card">
      <div className="mi-art" style={{ background: `radial-gradient(circle at 50% 30%, ${character.palette.glow}, #05060c 75%)` }}>
        {ART[character.id] ? <img src={ART[character.id]} alt={character.name} /> : <span>{character.name.slice(0, 1)}</span>}
      </div>
      <small>FIGHTER 0{index + 1}</small>
      <b>{character.name}</b>
      <i>{character.title}</i>
    </div>
  );
}

export default function VersusScreen({ team1, team2, stage, rivalLabel, chapter, roundLabel, onFight, onBack }: Props) {
  return (
    <main className="mi">
      <header>
        <p>MAGIC BATTLE ARENA · MATCH INTRO</p>
        <div className="mi-logo"><em>V</em>S</div>
        <span>{roundLabel??"PREPÁRATE PARA COMBATIR"}</span>
      </header>
      {chapter && <section className="mx-auto my-2 max-w-3xl rounded-lg border border-amber-300/30 bg-slate-950/90 p-3 text-center"><h2 className="font-bold text-amber-200">{chapter.title}</h2><p className="text-sm text-slate-200">{chapter.story}</p></section>}
      <section className="mi-teams">
        <div className="mi-side mi-red">
          <h2>JUGADOR 1</h2>
          <div>{team1.map((c, i) => <FighterCard key={c.id} character={c} index={i} />)}</div>
        </div>
        <div className="mi-mid">VS</div>
        <div className="mi-side mi-blue">
          <h2>{rivalLabel}</h2>
          <div>{team2.map((c, i) => <FighterCard key={c.id} character={c} index={i} />)}</div>
        </div>
      </section>
      <div className="mi-stage">
        <small>ESCENARIO SELECCIONADO</small>
        <b>{stage.name}</b>
      </div>
      <div className="mi-actions">
        <button type="button" className="mi-back" onClick={onBack}>← Volver</button>
        <button type="button" className="mi-go" onClick={onFight}>¡COMENZAR COMBATE! ▶</button>
      </div>
      <footer>MAGIC BATTLE ARENA · EDICIÓN ARCADE</footer>
    </main>
  );
}

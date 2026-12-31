import type { ChampionshipStats } from "../game/championship";
import type { BracketRun } from "../game/bracket";
import BracketSummary from "./BracketSummary";
import type { Mode } from "../game/types";
import art from "../assets/derrota.webp";
import { ART } from "./SelectScreen";
import "./end.css";

interface Props {
  title: string;
  subtitle: string;
  buttons: Array<{ label: string; onClick: () => void; primary?: boolean }>;
  lost: boolean;
  mode: Mode;
  tourIndex: number;
  tourTotal: number;
  bracket?: BracketRun;
  stats: ChampionshipStats;
  runWins: number;
  runLosses: number;
  loserId?: string;
}

export default function EndScreen({ title, subtitle, buttons, lost, mode, tourIndex, tourTotal, stats, bracket, runWins, runLosses, loserId }: Props) {
  const loser = loserId ? ART[loserId] : undefined;
  const card = mode === "torneo" || mode === "eliminatorias" || mode === "jefes";
  return (
    <div className={`end ${lost ? "lost" : "won"} ${card ? "" : "solo"}`}>
      {lost && <img className={loser ? "end-art end-loser" : "end-art"} src={loser ?? art} alt="" />}
      <div className="end-top">
        <h2 className={title.length > 12 ? "long" : ""}><span>{title}</span></h2>
        <p>{subtitle}</p>
        <div className="end-actions">
          {buttons.map((b) => (
            <button key={b.label} type="button" className={b.primary ? "main" : ""} onClick={b.onClick}>{b.label}</button>
          ))}
        </div>
      </div>
      {card && (
        <div className="end-card">
          <div className="end-head">
            <h3>{mode === "jefes" ? "DESAFÍO DE JEFE SECRETO" : mode === "eliminatorias" ? "CUADRO DE ELIMINATORIAS" : "CAMPEONATO ARCADE"}</h3>
            <em>RONDA {tourIndex + 1}/{tourTotal}</em>
          </div>
          {mode==="eliminatorias"&&bracket&&<><h4>CUADRO · <span>{bracket.size} EQUIPOS</span></h4><BracketSummary run={bracket} index={tourIndex}/></>}
          <div className="end-stats">
            <div><b className="g">{runWins}</b>VICTORIAS</div>
            <div><b className="r">{runLosses}</b>DERROTAS</div>
            <div><b className="y">{stats.points}</b>PUNTOS HISTÓRICOS</div>
          </div>
          <div className="end-more">
            <span>{mode==="eliminatorias"?"Títulos de eliminatorias":"Títulos arcade"}: <b>{mode==="eliminatorias"?stats.bracketTitles:stats.titles}</b></span>
            <span>Combates: <b>{stats.played}</b></span>
            <span>Mejor racha: <b>{stats.bestStreak}</b></span>
            <span>Victorias históricas: <b>{stats.wins}</b></span>
          </div>
          <div className="end-bar"><div style={{ width: `${Math.min(100, ((tourIndex + (lost?0:1)) / tourTotal) * 100)}%` }} /></div>
          <small>La clasificación y las estadísticas se guardan en este dispositivo.</small>
        </div>
      )}
    </div>
  );
}

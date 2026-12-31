import { bracketRoundName, type BracketRun } from "../game/bracket";

/** Compact scrollable route; display all pairs of the just-played round. */
export default function BracketSummary({run,index}:{run:BracketRun;index:number}){
  const round=run.rounds[index]??[];
  const total=Math.log2(run.size);
  return <section className="bracket-summary" aria-label="Cuadro de eliminatorias">
    <div className="bracket-route" style={{gridTemplateColumns:`repeat(${total}, minmax(0, 1fr))`}}>
      {Array.from({length:total},(_,i)=>{
        const result=run.rounds[i]?.find(m=>!m.simulated)?.winner;
        const status=result==="player"?"Superada":result?"Eliminado":run.status==="lost"?"Sin disputar":i===index?"Por disputar":"Pendiente";
        return <div key={i} className={result==="player"?"passed":result?"eliminated":i===index?"current":""}><b>{bracketRoundName(run.size,i)}</b><span>{status}</span></div>;
      })}
    </div>
    <details className="bracket-details">
      <summary>{bracketRoundName(run.size,index)} · {round.length} cruce{round.length===1?"":"s"} · Ver equipos</summary>
      <ul>{round.map(m=><li key={m.a.id+"-"+m.b.id}>
        {[m.a,m.b].map(team=><span key={team.id} className={m.winner===team.id?"bracket-winner":""}>{team.id==="player"?"Tu equipo":`Equipo ${team.id.slice(4)}`} · {team.fighters.map(f=>f.name).join(" / ")}{m.winner===team.id?" ✓":""}</span>)}
        {m.simulated&&<small>Simulación CPU{m.winner?" · resuelta":""}</small>}
      </li>)}</ul>
    </details>
  </section>;
}

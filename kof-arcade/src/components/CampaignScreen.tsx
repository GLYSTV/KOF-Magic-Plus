import { CHAPTERS, campaignTeam, type CampaignSave } from "../game/campaign";
import { STAGE_IMAGES } from "../game/stage";
export default function CampaignScreen({ save, onBack, onNew, onContinue }: {
  save: CampaignSave | null; onBack:()=>void; onNew:()=>void; onContinue:(save:CampaignSave)=>void;
}) {
  const completed=save?.chapter??0;
  return <main className="min-h-dvh bg-[#080d19] text-white px-4 py-5 sm:px-8">
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-3">
      <button onClick={onBack} className="rounded-lg border border-slate-600 px-4 py-2">← Menú</button>
      <div className="text-right"><h1 className="text-xl font-bold text-amber-200">Crónicas de la Arena</h1><p className="text-sm text-slate-300">{completed}/{CHAPTERS.length} capítulos superados</p></div>
    </header>
    {save && <p className="mx-auto mt-3 max-w-5xl text-sm text-slate-300">Equipo: {campaignTeam(save).map(c=>c.name).join(" · ")}</p>}
    <section className="mx-auto mt-4 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {CHAPTERS.map((ch,i)=><article key={ch.title} className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
        <div className="relative h-24 bg-cover bg-center sm:h-32" style={{backgroundImage:`url(${STAGE_IMAGES[ch.stage]})`}}>
          <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-1 text-xs">{i<completed?"Superado":i===completed?"Siguiente":"Pendiente"}</span>
        </div>
        <div className="p-3"><h2 className="font-bold text-amber-100">{i+1}. {ch.title}</h2><p className="mt-1 text-sm leading-relaxed text-slate-300">{ch.story}</p></div>
      </article>)}
    </section>
    <div className="mx-auto mt-5 flex max-w-5xl flex-wrap gap-3">
      {save&&completed<CHAPTERS.length&&<button className="rounded-lg bg-amber-300 px-5 py-3 font-bold text-slate-950" onClick={()=>onContinue(save)}>Continuar capítulo {completed+1}</button>}
      {completed===CHAPTERS.length&&<p className="w-full font-bold text-emerald-300">¡Crónicas completadas!</p>}
      <button className="rounded-lg border border-amber-300/60 px-5 py-3 font-bold text-amber-100" onClick={onNew}>{save?"Nueva historia (reemplaza el progreso al iniciar)":"Empezar historia"}</button>
    </div>
  </main>;
}

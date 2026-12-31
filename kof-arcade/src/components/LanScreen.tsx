import { useEffect, useRef, useState } from "react";
import { CHARACTERS } from "../game/characters";
import type { MatchConfig } from "../game/engine";
import { DIFFICULTIES, STAGES, TEAM_SIZE } from "../game/types";
import type { ChampionshipStats } from "../game/championship";
import { LanSession } from "../net/session";
import { lanAvailable } from "../net/transport";
import FightScreen from "./FightScreen";
import { KofSelect } from "./SelectScreen";

const BTN = "rounded-xl bg-gradient-to-b from-red-700 to-red-900 px-6 py-3 font-black text-white shadow-lg disabled:opacity-40";
const BTN2 = "rounded-xl border border-white/20 bg-white/10 px-6 py-3 font-semibold text-white";

const teamOf = (ids: string[]) => ids.map((id) => CHARACTERS.find((c) => c.id === id)!).filter(Boolean);

export default function LanScreen({ onExit, championshipStats }: { onExit: () => void; championshipStats: ChampionshipStats }) {
  const [session] = useState(() => new LanSession());
  const [, setTick] = useState(0);
  const [ip, setIp] = useState("");
  const [team, setTeam] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [rival, setRival] = useState<string[]>([]);
  const [stage, setStage] = useState(0);
  const [fight, setFight] = useState<{ match: number; config: MatchConfig } | null>(null);
  const [rematch, setRematch] = useState({ me: false, peer: false });
  const matchNumber = useRef(0);
  const last = useRef<{ teams: [string[], string[]]; stage: string } | null>(null);

  const begin = (match: number, teams: [string[], string[]], stageId: string, delay: number) => {
    if(match<=matchNumber.current||teams.some(t=>teamOf(t).length!==TEAM_SIZE)||!STAGES.some(s=>s.id===stageId))return;
    matchNumber.current = match;
    last.current = { teams, stage: stageId };
    session.startMatch(match, delay);
    setRematch({ me: false, peer: false });
    setFight({
      match,
      config: {
        teams: [teamOf(teams[0]), teamOf(teams[1])],
        stage: STAGES.find((s) => s.id === stageId) ?? STAGES[0],
        difficulty: DIFFICULTIES[1],
        player2: "human",
      },
    });
  };

  /** Solo el anfitrión da la salida, para que ambos usen los mismos datos. */
  const hostStart = (teams: [string[], string[]], stageId: string) => {
    const match = matchNumber.current + 1;
    const delay = session.inputDelay();
    session.send({ t: "start", match, teams, stage: stageId, delay });
    begin(match, teams, stageId, delay);
  };

  const toLobby = () => {
    session.endMatch();
    setFight(null);
    setReady(false);
    setRival([]);
    setRematch({ me: false, peer: false });
  };

  useEffect(() => {
    session.onChange = () => {
      if (session.status === "closed") {
        setFight(null);
        setReady(false);
        setRival([]);
        matchNumber.current = 0;
      }
      setTick((n) => n + 1);
    };
    return () => session.leave();
  }, [session]);

  session.onMessage = (msg) => {
    if (msg.t === "pick" && (msg.team.length===0||teamOf(msg.team).length===TEAM_SIZE)) setRival(msg.team);
    else if (msg.t === "start" && session.role===1) begin(msg.match, msg.teams, msg.stage, msg.delay);
    else if (msg.t === "rematch") setRematch((r) => ({ ...r, peer: true }));
    else if (msg.t === "lobby") toLobby();
  };

  useEffect(() => {
    if (session.role === 0 && fight && rematch.me && rematch.peer && last.current) hostStart(last.current.teams, last.current.stage);
  });

  const exit = () => {
    session.leave();
    onExit();
  };

  if (fight && session.status === "connected") {
    return (
      <FightScreen
        key={fight.match}
        config={fight.config}
        mode="versus"
        tourIndex={0}
        tourTotal={1}
        championshipStats={championshipStats}
        runWins={0}
        runLosses={0}
        onTournamentResult={() => {}}
        onNext={() => {}}
        onRestart={() => {
          if (rematch.me) return;
          session.send({ t: "rematch" });
          setRematch((r) => ({ ...r, me: true }));
        }}
        onMenu={exit}
        net={{
          session,
          rematchText: rematch.me ? "Esperando al rival…" : rematch.peer ? "El rival quiere revancha" : "¿Revancha?",
          onLobby: () => {
            session.send({ t: "lobby" });
            toLobby();
          },
        }}
      />
    );
  }

  const connected = session.status === "connected";
  const rivalReady = rival.length === TEAM_SIZE;
  const myIds = team.map((i) => CHARACTERS[i].id);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#3b0a0a,#050505_60%)] px-3 py-6 text-center text-white">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <button type="button" className={BTN2} onClick={exit}>← Menú</button>
          <h1 className="text-lg font-black uppercase tracking-widest">Multijugador Wi-Fi</h1>
          <span className="w-20" />
        </div>

        <p role="status" className={`mt-4 font-bold ${connected ? "text-emerald-300" : "text-amber-200"}`}>
          {session.status === "idle" && "Sin conexión"}
          {session.status === "waiting" && "Sala creada. Esperando al jugador 2…"}
          {session.status === "connecting" && "Conectando…"}
          {connected && `Conectado · eres el JUGADOR ${session.role + 1}${session.pingMs ? ` · ${session.pingMs} ms` : ""}`}
          {session.status === "closed" && session.error}
        </p>

        {!lanAvailable() && (
          <p className="mx-auto mt-6 max-w-md rounded-xl bg-white/10 p-4 text-sm">
            El multijugador Wi-Fi solo funciona en la aplicación Android (APK). Un navegador no puede crear salas.
          </p>
        )}

        {lanAvailable() && (session.status === "idle" || session.status === "closed") && (
          <div className="mx-auto mt-6 flex max-w-sm flex-col gap-4">
            <button type="button" className={BTN} onClick={() => void session.host()}>Crear sala</button>
            <div className="rounded-xl border border-white/15 p-3">
              <label className="block text-sm text-slate-300" htmlFor="lan-ip">IP que muestra el otro teléfono</label>
              <input id="lan-ip" inputMode="decimal" placeholder="192.168.1.20" value={ip} onChange={(e) => setIp(e.target.value)}
                className="mt-2 w-full rounded-lg bg-black px-3 py-2 text-center text-xl text-white outline outline-1 outline-white/30" />
              <button type="button" className={`${BTN} mt-3 w-full`} disabled={!ip.trim()} onClick={() => void session.join(ip)}>Unirse a sala</button>
            </div>
          </div>
        )}

        {session.status === "waiting" && (
          <div className="mt-6">
            <p className="text-sm text-slate-300">En el otro teléfono escribe esta IP:</p>
            {session.ips.length === 0 && <p className="mt-2 text-amber-200">No se encontró una IP. Conecta el Wi-Fi y vuelve a crear la sala.</p>}
            {session.ips.map((a) => <p key={a} className="text-4xl font-black tracking-wider">{a}</p>)}
          </div>
        )}

        {(session.status === "waiting" || session.status === "connecting") && (
          <button type="button" className={`${BTN2} mt-6`} onClick={() => { session.close(); setTick((n) => n + 1); }}>Cancelar</button>
        )}

        {connected && (
          <>
            <p className="mt-2 text-sm text-slate-300">Elige {TEAM_SIZE} luchadores.</p>
            <KofSelect
              team1={team}
              team2={[]}
              versus={false}
              rivalLabel="RIVAL"
              max={TEAM_SIZE}
              onPick={(i) => {
                if (ready) return;
                setTeam((l) => (l.includes(i) ? l.filter((x) => x !== i) : l.length < TEAM_SIZE ? [...l, i] : l));
              }}
              onRemove={(_, i) => { if (!ready) setTeam((l) => l.filter((x) => x !== i)); }}
            />
            <p className="mt-3 text-sm">
              <b>Rival:</b> {rivalReady ? teamOf(rival).map((c) => c.name).join(" · ") : "eligiendo…"}
            </p>

            {session.role === 0 && (
              <label className="mt-3 block text-sm">
                Escenario{" "}
                <select className="rounded-lg bg-zinc-900 p-2 text-white" value={stage} onChange={(e) => setStage(Number(e.target.value))}>
                  {STAGES.map((s, i) => <option key={s.id} value={i}>{s.name}</option>)}
                </select>
              </label>
            )}

            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button type="button" className={BTN} disabled={team.length !== TEAM_SIZE || ready}
                onClick={() => { setReady(true); session.send({ t: "pick", team: myIds }); }}>
                {ready ? "Equipo confirmado" : "Confirmar equipo"}
              </button>
              {ready && (
                <button type="button" className={BTN2} onClick={() => { setReady(false); session.send({ t: "pick", team: [] }); }}>Cambiar</button>
              )}
              {session.role === 0 && (
                <button type="button" className={BTN} disabled={!ready || !rivalReady} onClick={() => hostStart([myIds, rival], STAGES[stage].id)}>
                  ¡Pelear!
                </button>
              )}
            </div>
            {session.role === 1 && ready && <p className="mt-2 text-sm text-slate-300">El anfitrión inicia el combate.</p>}
          </>
        )}
      </div>
    </div>
  );
}

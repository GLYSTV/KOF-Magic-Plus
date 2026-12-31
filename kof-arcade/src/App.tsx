import { AudioPanel } from "./components/AudioPanel";
import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { BOSS, CHARACTERS, SECRET_BOSSES } from "./game/characters";
import type { CharacterDef } from "./game/characters";
import type { MatchConfig } from "./game/engine";
import { DIFFICULTIES, STAGES, TEAM_SIZE } from "./game/types";
import type { Mode } from "./game/types";
import MenuScreen from "./components/MenuScreen";
import SelectScreen from "./components/SelectScreen";
import type { Setup } from "./components/SelectScreen";
import VersusScreen from "./components/VersusScreen";
import { CHAPTERS, loadCampaign, saveCampaign, campaignTeam, campaignOpponents, campaignConfig, completeChapter, type CampaignSave } from "./game/campaign";
import { loadChampionshipStats, recordChampionshipMatch, saveChampionshipStats, getUnlockedSecretBosses } from "./game/championship";
import type { ChampionshipStats } from "./game/championship";
import { createBracket, bracketOpponent, bracketRoundName, resolveBracket, type BracketRun } from "./game/bracket";

const FightScreen = lazy(()=>import("./components/FightScreen"));
const LanScreen = lazy(()=>import("./components/LanScreen"));
const CodexScreen = lazy(()=>import("./components/CodexScreen"));
const CampaignScreen = lazy(()=>import("./components/CampaignScreen"));

type FightState = {
  name: "fight";
  mode: Mode;
  config: MatchConfig;
  tourIndex: number;
  playerTeam: CharacterDef[];
  opponents: CharacterDef[][];
  bracket?: BracketRun;
  bracketStart?: Pick<MatchConfig,"stage"|"difficulty">;
};

type Screen = { name: "menu" } | { name: "campaign" } | { name:"codex" } | { name: "lan" } | { name: "select"; mode: Mode } | FightState;

const TOURNAMENT_TOTAL = 4;

/** Random team of distinct characters for the CPU. */
function randomTeam(): CharacterDef[] {
  const pool = CHARACTERS.slice();
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return pool.slice(0,TEAM_SIZE);
}

/** The n-th tournament match: harder rivals and a new stage each time. The last one is the boss. */
function tournamentConfig(playerTeam: CharacterDef[], opponents: CharacterDef[][], index: number, isBossFinal = true): MatchConfig {
  const isBoss = isBossFinal && index === opponents.length - 1;
  return {
    teams: [playerTeam, opponents[index]],
    stage: isBoss ? STAGES[STAGES.length - 1] : STAGES[index % (STAGES.length - 1)],
    difficulty: DIFFICULTIES[Math.min(index, DIFFICULTIES.length - 1)],
    player2: "cpu",
  };
}

/** En teléfonos y tabletas el juego solo se usa en horizontal. */
function useLandscapeOnly() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (!touch) return;
    const check = () => setPortrait(window.innerHeight > window.innerWidth);
    check();
    const lock = () => {
      const el = document.documentElement;
      const orientation = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
      const go = async () => {
        try {
          if (!document.fullscreenElement) await el.requestFullscreen();
          await orientation.lock?.("landscape");
        } catch {
          /* el navegador no lo permite: se pide girar el teléfono */
        }
      };
      void go();
    };
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    window.addEventListener("pointerdown", lock, { once: true });
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
      window.removeEventListener("pointerdown", lock);
    };
  }, []);
  return portrait;
}

function AppInner() {
  const [screen, setScreen] = useState<Screen>({ name: "menu" });
  const [campaign, setCampaign] = useState(loadCampaign);
  const campaignRef = useRef(campaign);
  const updateCampaign = (save:CampaignSave) => {campaignRef.current=save;setCampaign(save);saveCampaign(save);};
  const [run, setRun] = useState(0);
  const [intro, setIntro] = useState(false);
  const [championshipStats, setChampionshipStats] = useState<ChampionshipStats>(() => loadChampionshipStats());
  const statsRef=useRef(championshipStats);
  const [runWins, setRunWins] = useState(0);
  const [runLosses, setRunLosses] = useState(0);

  const launch = (state: FightState) => {
    setRun((r) => r + 1);
    setIntro(true);
    setScreen(state);
  };

  const beginCampaign = (save: CampaignSave) => {
    if(save.chapter>=CHAPTERS.length)return;
    const team=campaignTeam(save);
    launch({name:"fight",mode:"historia",config:campaignConfig(team,save.chapter),tourIndex:save.chapter,playerTeam:team,opponents:campaignOpponents()});
  };
  const handleStart = (setup: Setup) => {
    if (setup.mode === "historia") {
      const save:CampaignSave={version:1,team:setup.team1.map(c=>c.id),chapter:0};updateCampaign(save);beginCampaign(save);
    } else if (setup.mode === "torneo") {
      setRunWins(0);
      setRunLosses(0);
      const opponents = [randomTeam(), randomTeam(), randomTeam(), [BOSS]];
      launch({
        name: "fight",
        mode: "torneo",
        config: tournamentConfig(setup.team1, opponents, 0),
        tourIndex: 0,
        playerTeam: setup.team1,
        opponents,
      });
    } else if (setup.mode === "eliminatorias") {
      const count = setup.bracketSize ?? 8;

      const opponents = Array.from({ length: count - 1 }, () => randomTeam());
      setRunWins(0); setRunLosses(0);
      const bracket=createBracket(setup.team1,opponents);
      launch({ name: "fight", mode: "eliminatorias", bracket, bracketStart:{stage:setup.stage,difficulty:setup.difficulty}, config: { teams: [setup.team1, opponents[0]], stage: setup.stage, difficulty: setup.difficulty, player2: "cpu" }, tourIndex: 0, playerTeam: setup.team1, opponents });

    } else if (setup.mode === "jefes") {
      const boss = SECRET_BOSSES.find((b) => b.id === setup.secretBossId);
      if (!boss || !getUnlockedSecretBosses(championshipStats).includes(boss.name)) return;
      setRunWins(0);setRunLosses(0);
      launch({ name: "fight", mode: "jefes", config: { teams: [setup.team1, [boss]], stage: setup.stage, difficulty: setup.difficulty, player2: "cpu" }, tourIndex: 0, playerTeam: setup.team1, opponents: [[boss]] });
    } else if (setup.mode === "supervivencia") {
      const first = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
      launch({
        name: "fight",
        mode: "supervivencia",
        config: {
          teams: [setup.team1, [first]],
          stage: setup.stage,
          difficulty: setup.difficulty,
          player2: "cpu",
          survival: true,
        },
        tourIndex: 0,
        playerTeam: setup.team1,
        opponents: [],
      });
    } else if (setup.mode === "entrenamiento") {
      const me = setup.team1[0];
      const dummy = setup.team2[0] ?? CHARACTERS.find((c) => c !== me) ?? me;
      launch({
        name: "fight",
        mode: "entrenamiento",
        config: {
          teams: [setup.team1, [dummy]],
          stage: setup.stage,
          difficulty: DIFFICULTIES[1],
          player2: "dummy",
          training: true,
        },
        tourIndex: 0,
        playerTeam: setup.team1,
        opponents: [],
      });
    } else if (setup.mode === "duelo") {
      const size=setup.duelSize??2;
      launch({
        name: "fight",
        mode: "duelo",
        config: {
          teams: [setup.team1.slice(0, size), randomTeam().slice(0, size)],
          teamSize: size,
          stage: setup.stage,
          difficulty: setup.difficulty,
          player2: "cpu",
        },
        tourIndex: 0,
        playerTeam: setup.team1,
        opponents: [],
      });
    } else {
      launch({
        name: "fight",
        mode: "versus",
        config: {
          teams: [setup.team1, setup.team2],
          stage: setup.stage,
          difficulty: DIFFICULTIES[1],
          player2: "human",
        },
        tourIndex: 0,
        playerTeam: setup.team1,
        opponents: [],
      });
    }
  };

  if (screen.name === "menu") {
    return <MenuScreen championshipStats={championshipStats} onSelect={(mode) => mode==="historia"?setScreen({name:"campaign"}):setScreen({ name: "select", mode })} onLan={() => setScreen({ name: "lan" })} onCodex={()=>setScreen({name:"codex"})} />;
  }

  if (screen.name === "codex") return <CodexScreen stats={championshipStats} onBack={()=>setScreen({name:"menu"})}/>;
  if (screen.name === "campaign") {
    return <CampaignScreen save={campaign} onBack={()=>setScreen({name:"menu"})} onNew={()=>setScreen({name:"select",mode:"historia"})} onContinue={beginCampaign}/>;
  }
  if (screen.name === "lan") {
    return <LanScreen championshipStats={championshipStats} onExit={() => setScreen({ name: "menu" })} />;
  }

  if (screen.name === "select") {
    return (
      <SelectScreen mode={screen.mode} unlockedSecretBosses={getUnlockedSecretBosses(championshipStats)} onBack={() => setScreen(screen.mode==="historia"?{name:"campaign"}:{name:"menu"})} onStart={handleStart} />
    );
  }

  const s = screen;
  if (intro) {
    return (
      <VersusScreen
        team1={s.config.teams[0]}
        team2={s.config.teams[1]}
        rivalLabel={s.config.player2 === "human" ? "JUGADOR 2" : "CPU RIVAL"}
        stage={s.config.stage}
        chapter={s.mode==="historia"?CHAPTERS[s.tourIndex]:undefined}
        roundLabel={s.bracket?bracketRoundName(s.bracket.size,s.tourIndex):s.mode==="torneo"?`Torneo · Ronda ${s.tourIndex+1} de ${TOURNAMENT_TOTAL}`:undefined}
        onFight={() => setIntro(false)}
        onBack={() => setScreen({ name: "menu" })}
      />
    );
  }
  return (
    <FightScreen
      key={run}
      config={s.config}
      mode={s.mode}
      tourIndex={s.tourIndex}
      tourTotal={s.mode === "historia" ? CHAPTERS.length : s.mode === "eliminatorias" ? Math.log2(s.opponents.length + 1) : s.mode === "torneo" ? TOURNAMENT_TOTAL : 1}
      championshipStats={championshipStats}
      bracket={s.bracket}
      runWins={runWins}
      runLosses={runLosses}
      onCampaignWin={() => {const save=campaignRef.current;if(save&&s.mode==="historia")updateCampaign(completeChapter(save,s.tourIndex));}}
      onTournamentResult={(playerWon, isFinalBoss, playerTeam, rivalTeam) => {
        const bracket=s.bracket?resolveBracket(s.bracket,s.tourIndex,playerWon):undefined;
        if(s.bracket&&bracket===s.bracket)return;
        if(bracket)setScreen({...s,bracket});
        const nextStats=recordChampionshipMatch(statsRef.current,playerWon,isFinalBoss,playerTeam,rivalTeam,bracket?.status==="won");
        statsRef.current=nextStats;setChampionshipStats(nextStats);saveChampionshipStats(nextStats);
        if (playerWon) setRunWins((n) => n + 1); else setRunLosses((n) => n + 1);
      }}
      onRestart={() => {
        if(s.bracket&&s.bracket.status==="lost"){
          const opponents=Array.from({length:s.bracket.size-1},()=>randomTeam());
          setRunWins(0);setRunLosses(0);
          launch({...s,tourIndex:0,opponents,bracket:createBracket(s.playerTeam,opponents),config:{...s.config,...s.bracketStart,teams:[s.playerTeam,opponents[0]]}});
          return;
        }
        launch({ ...s }); setIntro(false);
      }}
      onNext={() => {
        if(s.mode==="historia"){const save=campaignRef.current;if(save)beginCampaign(save);return;}
        const nextIndex = s.tourIndex + 1;
        const total = s.mode === "eliminatorias" ? Math.log2(s.opponents.length + 1) : TOURNAMENT_TOTAL;
        if(nextIndex>=total)return;
        const opponent = s.bracket?bracketOpponent(s.bracket,nextIndex)?.fighters:s.opponents[nextIndex];
        if(!opponent)return;
        launch({ ...s, config: { ...s.config, teams: [s.playerTeam, opponent], stage: s.mode === "eliminatorias" ? STAGES[nextIndex % STAGES.length] : tournamentConfig(s.playerTeam, s.opponents, nextIndex).stage, difficulty: DIFFICULTIES[Math.min(nextIndex, DIFFICULTIES.length - 1)] }, tourIndex: nextIndex });
      }}
      onMenu={() => setScreen(s.mode==="historia"?{name:"campaign"}:{name:"menu"})}
    />
  );
}

export default function App() {
  const portrait = useLandscapeOnly();
  return (
    <>
      <Suspense fallback={<div role="status" className="grid min-h-dvh place-items-center bg-slate-950 text-amber-100">Cargando arena…</div>}><AppInner /></Suspense>
      <AudioPanel />
      {portrait && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
          <div className="text-6xl" aria-hidden>
            ⟳
          </div>
          <p className="text-xl font-black">Gira tu teléfono</p>
          <p className="max-w-xs text-sm text-slate-300">Magic Battle Arena se juega solo en horizontal.</p>
        </div>
      )}
    </>
  );
}

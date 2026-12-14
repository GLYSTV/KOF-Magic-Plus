import { useState } from "react";
import { BOSS, CHARACTERS } from "./game/characters";
import type { CharacterDef } from "./game/characters";
import type { MatchConfig } from "./game/engine";
import { DIFFICULTIES, STAGES, TEAM_SIZE } from "./game/types";
import type { Mode } from "./game/types";
import MenuScreen from "./components/MenuScreen";
import SelectScreen from "./components/SelectScreen";
import type { Setup } from "./components/SelectScreen";
import FightScreen from "./components/FightScreen";

type FightState = {
  name: "fight";
  mode: Mode;
  config: MatchConfig;
  tourIndex: number;
  playerTeam: CharacterDef[];
  opponents: CharacterDef[][];
};

type Screen = { name: "menu" } | { name: "select"; mode: Mode } | FightState;

const TOURNAMENT_TOTAL = 4;

/** Random team of distinct characters for the CPU. */
function randomTeam(): CharacterDef[] {
  return CHARACTERS.slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, TEAM_SIZE);
}

/** The n-th tournament match: harder rivals and a new stage each time. The last one is the boss. */
function tournamentConfig(playerTeam: CharacterDef[], opponents: CharacterDef[][], index: number): MatchConfig {
  const isBoss = index === TOURNAMENT_TOTAL - 1;
  return {
    teams: [playerTeam, opponents[index]],
    stage: isBoss ? STAGES[STAGES.length - 1] : STAGES[index % (STAGES.length - 1)],
    difficulty: DIFFICULTIES[Math.min(index, DIFFICULTIES.length - 1)],
    player2: "cpu",
  };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: "menu" });
  const [run, setRun] = useState(0);

  const launch = (state: FightState) => {
    setRun((r) => r + 1);
    setScreen(state);
  };

  const handleStart = (setup: Setup) => {
    if (setup.mode === "torneo") {
      const opponents = [randomTeam(), randomTeam(), randomTeam(), [BOSS]];
      launch({
        name: "fight",
        mode: "torneo",
        config: tournamentConfig(setup.team1, opponents, 0),
        tourIndex: 0,
        playerTeam: setup.team1,
        opponents,
      });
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
      const dummy = CHARACTERS.find((c) => c !== me) ?? me;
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
      launch({
        name: "fight",
        mode: "duelo",
        config: {
          teams: [setup.team1, randomTeam()],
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
    return <MenuScreen onSelect={(mode) => setScreen({ name: "select", mode })} />;
  }

  if (screen.name === "select") {
    return (
      <SelectScreen mode={screen.mode} onBack={() => setScreen({ name: "menu" })} onStart={handleStart} />
    );
  }

  const s = screen;
  return (
    <FightScreen
      key={run}
      config={s.config}
      mode={s.mode}
      tourIndex={s.tourIndex}
      tourTotal={TOURNAMENT_TOTAL}
      onRestart={() => launch({ ...s })}
      onNext={() =>
        launch({
          ...s,
          config: tournamentConfig(s.playerTeam, s.opponents, s.tourIndex + 1),
          tourIndex: s.tourIndex + 1,
        })
      }
      onMenu={() => setScreen({ name: "menu" })}
    />
  );
}

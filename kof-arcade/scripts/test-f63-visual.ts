import assert from "node:assert/strict";
import { getVisualProfile, setVisualProfile, visualScale, animeEnabled, spriteSampling, type VisualProfile } from "../src/game/animeVisual";
import { WIDTH, HEIGHT, CAM_ZOOM, GROUND_Y } from "../src/game/types";

const expected = { classic: [1, 1.5], anime: [1, 1.5], hd: [2, 2], uhd: [4, 4] };
for (const [mode, [mobile, desktop]] of Object.entries(expected)) {
  const p = mode as VisualProfile;
  setVisualProfile(p);
  assert.equal(getVisualProfile(), p);
  assert.equal(animeEnabled(), p !== "classic");
  assert.equal(visualScale(p, true), mobile);
  assert.equal(visualScale(p, false), desktop);
  assert.equal(spriteSampling(), p === "hd" || p === "uhd" ? "high" : "low");
}
assert.equal(WIDTH * visualScale("uhd", true), 3840);
assert.equal(HEIGHT * visualScale("uhd", true), 2160);
assert.deepEqual([WIDTH, HEIGHT, CAM_ZOOM, GROUND_Y], [960, 540, 1.5, 440]);
console.log("OK perfiles 4, buffer UHD real 3840×2160, escala lógica y suelo invariantes.");

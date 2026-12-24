import assert from "node:assert/strict";
import { semAcentos } from "./quality.ts";
import { videoCombina } from "./video-match.ts";

const sim: [string, string][] = [
  ["Dreadmoor", "DREADMOOR - Official Early Access Launch Trailer"],
  ["Hollow Knight: Silksong", "Hollow Knight: Silksong – Sea of Sorrow Launch Trailer – Nintendo Switch 2"],
  ["Crusader Kings 3", "Crusader Kings III: Silk and Silver | Official Announcement Trailer"],
  ["GTA 6", "Grand Theft Auto VI Trailer 1"],
  ["God of War Sons of Sparta", "God of War Sons of Sparta - Reveal Trailer | PS5 Games"],
  ["Star Wars: Galactic Racer", "STAR WARS: Galactic Racer™ | Official Speed Legends Update Trailer"],
  ["Marvel's Iron Man", "Marvel’s Iron Man | Official Gameplay Reveal Trailer"],
];
const nao: [string, string][] = [
  ["Hunger", "The Hunger Games: Sunrise on the Reaping (2026) Official Trailer 2 - Joseph Zada"],
  ["Fable", "Xbox 360 - Fable III - E3 Trailer"],
  ["GTA 6", "PowerWash Simulator 2 - Official Barbie Pack Release Date Trailer"],
  ["Star Wars Orca", "BIDDY BLAS All Scenes #BiddyBaddy #BlasUp (Star Wars Galactic Racer)"],
  ["Project Helix", "ROG Xbox Ally - Official Launch Trailer"],
  ["Infinity Nikki", "Tesla's Flying Roadster Revealed: Everything That Happened in 10 Minutes"],
  ["Mark of the Deep", "Grand Theft Auto VI is Rockstar's BEST Game (REVIEW) | Game Informer"],
  ["Nvidia", "Nvidia - Official Trailer"],
  ["Xbox Series X", "Ancestors: The Humankind Odyssey - XBOX Series X|S Launch Trailer"],
  ["Ubisoft", "Ubisoft really said: “Let the trailer cook.”"],
];
for (const [n, t] of sim) assert.equal(videoCombina(t, n), true, `devia aceitar: ${n} / ${t}`);
for (const [n, t] of nao) assert.equal(videoCombina(t, n), false, `devia recusar: ${n} / ${t}`);

assert.equal(semAcentos("O titulo ja esta disponivel e nao tem custo apos o lancamento").length > 1, true);
assert.equal(semAcentos("O título já está disponível e não tem custo após o lançamento, em São Paulo").length, 0);
console.log(`ok: ${sim.length + nao.length + 2} verificações`);

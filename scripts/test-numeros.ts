// Teste da checagem de números do robô (inventedNumbers). Uso: node --experimental-strip-types scripts/test-numeros.ts
import assert from "node:assert/strict";
import { inventedNumbers } from "../app/lib/robot/text.ts";

// [texto da matéria, fonte, números que devem ser barrados]
const CASES: [string, string, string[]][] = [
  ["desde 23 de dezembro", "started around December 23rd and continued", []],
  ["no dia 11", "on the 11th", []],
  ["em 15 mil repositórios", "across 15,000 repositories", []],
  ["883 mil citações", "883,000 citations", []],
  ["15.000 projetos", "15K projects", []],
  ["2,5 milhões de sites", "2,500,000 sites", []],
  ["US$ 80 milhões", "lost $80M", []],
  ["1,2 bilhão", "1.2 billion", []],
  ["entre 80 e 90 milhões", "between 80 million and 90 million", []],
  ["10 mil a 15 mil", "10-15 thousand", []],
  ["16 GB de memória", "16GB RAM", []],
  ["US$ 69,99", "$69.99", []],
  // Inventados continuam barrados.
  ["em 24 de dezembro", "December 23rd", ["24"]],
  ["em 16 mil repositórios", "15,000 repositories", ["16"]],
  ["15 milhões de sites", "15,000 sites", ["15"]],
  ["15 mil sites e 15 pessoas a mais, 15 milhões", "15,000 sites", ["15"]],
  ["queda de 37%", "a big drop", ["37"]],
];

for (const [text, source, expected] of CASES) assert.deepEqual(inventedNumbers(text, source), expected, `${text} | ${source}`);
assert.deepEqual(inventedNumbers("em 2026", "sem ano", ["2026"]), []);
console.log(`${CASES.length + 1} casos certos`);

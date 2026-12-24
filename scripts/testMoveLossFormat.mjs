import { formatMoveLoss, getMateInvolvement } from "../lib/moveLossFormat.js";
import { buildExplanationPrompt, getFallbackExplanation } from "../lib/moveExplanation.js";

console.log("=== Testing Move Loss Formatter (lib/moveLossFormat.js) ===");

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  FAIL: ${msg}`);
    failed++;
  }
}

// 1. Normal centipawn loss
const normal = formatMoveLoss({
  turn: "w",
  evalBefore: { score: { type: "cp", value: 120, whiteScore: 120 } },
  evalAfter: { score: { type: "cp", value: -30, whiteScore: -30 } },
  evalDrop: 150,
});
assert(normal.kind === "cp", "normal loss kind is 'cp'");
assert(normal.text === "-1.5 pawns", `normal loss text is '-1.5 pawns' (got '${normal.text}')`);
assert(normal.pawns === -1.5, `normal loss pawns is -1.5 (got ${normal.pawns})`);

// 2. Zero loss
const zero = formatMoveLoss({
  turn: "b",
  evalBefore: { score: { type: "cp", value: -20, whiteScore: 20 } },
  evalAfter: { score: { type: "cp", value: 20, whiteScore: 20 } },
  evalDrop: 0,
});
assert(zero.kind === "none" && zero.text === "Neutral", "zero loss returns Neutral");

// 3. Mate allowed (Black blunders into White mate-in-1)
const mateAllowed = formatMoveLoss({
  turn: "b",
  evalBefore: { score: { type: "cp", value: 65, whiteScore: -65 } },
  evalAfter: { score: { type: "mate", value: 1, whiteScore: 1 } },
  evalDrop: 10055,
});
assert(mateAllowed.kind === "mate_allowed", "mate allowed kind is 'mate_allowed'");
assert(mateAllowed.text === "allows forced checkmate", `mate allowed text matches (got '${mateAllowed.text}')`);
assert(getMateInvolvement({
  turn: "b",
  evalBefore: { score: { type: "cp", value: 65, whiteScore: -65 } },
  evalAfter: { score: { type: "mate", value: 1, whiteScore: 1 } },
}) === "allowed", "getMateInvolvement detects 'allowed'");

// 4. Mate missed (White had forced mate-in-2 and dropped it)
const mateMissed = formatMoveLoss({
  turn: "w",
  evalBefore: { score: { type: "mate", value: 2, whiteScore: 2 } },
  evalAfter: { score: { type: "cp", value: -50, whiteScore: 50 } },
  evalDrop: 9930,
});
assert(mateMissed.kind === "mate_missed", "mate missed kind is 'mate_missed'");
assert(mateMissed.text === "misses forced checkmate", `mate missed text matches (got '${mateMissed.text}')`);

// 5. Fallback using playerScoreBefore/playerScoreAfter only
const fallbackAllowed = getMateInvolvement({
  turn: "b",
  playerScoreBefore: 120,
  playerScoreAfter: -9990,
});
assert(fallbackAllowed === "allowed", "fallback detects mate allowed via playerScoreAfter");

const fallbackMissed = getMateInvolvement({
  turn: "w",
  playerScoreBefore: 9980,
  playerScoreAfter: 50,
});
assert(fallbackMissed === "missed", "fallback detects mate missed via playerScoreBefore/After");

// 6. NaN and missing fields
const nanCase = formatMoveLoss({ evalDrop: NaN });
assert(nanCase.kind === "none" && nanCase.text === "Neutral", "NaN evalDrop returns Neutral");

const missingNull = formatMoveLoss(null);
assert(missingNull.kind === "none" && missingNull.text === "Neutral", "null returns Neutral");

const missingEmpty = formatMoveLoss({});
assert(missingEmpty.kind === "none" && missingEmpty.text === "Neutral", "empty object returns Neutral");

// 7. Prompt builder & fallback wording for mate swing (no huge pawn number)
const { userPrompt } = buildExplanationPrompt({
  moveSan: "Nf6",
  bestMoveSan: "Qe7",
  category: "Blunder",
  evalDrop: 10120,
  mateInvolvement: "allowed",
});
assert(userPrompt.includes("allows forced checkmate"), "prompt uses plain mate phrase");
assert(!userPrompt.includes("10120"), "prompt does not leak raw 10120 centipawns");

const fbEn = getFallbackExplanation({
  moveSan: "Nf6",
  bestMoveSan: "Qe7",
  category: "Blunder",
  evalDrop: 10120,
  explanationLanguage: "English",
});
assert(fbEn.whatHappened.includes("forced checkmate"), "English fallback uses forced checkmate wording");
assert(!fbEn.whatHappened.includes("101.2"), "English fallback does not say -101.2 pawns");

console.log(`\nResults: ${passed} PASSED, ${failed} FAILED`);
process.exit(failed > 0 ? 1 : 0);

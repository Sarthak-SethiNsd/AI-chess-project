/**
 * Pure formatting helpers for per-move evaluation loss and mate-swing wording.
 * No React, no browser APIs, no Node APIs.
 */

function isWinningMate(score, turn) {
  if (!score || score.type !== "mate" || typeof score.whiteScore !== "number" || !Number.isFinite(score.whiteScore)) {
    return false;
  }
  if (turn === "w") return score.whiteScore > 0;
  if (turn === "b") return score.whiteScore < 0;
  return false;
}

function isLosingMate(score, turn) {
  if (!score || score.type !== "mate" || typeof score.whiteScore !== "number" || !Number.isFinite(score.whiteScore)) {
    return false;
  }
  if (turn === "w") return score.whiteScore < 0;
  if (turn === "b") return score.whiteScore > 0;
  return false;
}

/**
 * Determines whether a move allowed or missed a forced mate sequence.
 * Uses evalBefore.score, evalAfter.score, and turn (with playerScoreAfter fallback if scores missing).
 *
 * @param {Object|null|undefined} moveEval
 * @returns {'allowed'|'missed'|null}
 */
export function getMateInvolvement(moveEval) {
  if (!moveEval || typeof moveEval !== "object") return null;

  const { evalBefore, evalAfter, turn, playerScoreBefore, playerScoreAfter } = moveEval;
  const hadWinning = isWinningMate(evalBefore?.score, turn);
  const hasWinning = isWinningMate(evalAfter?.score, turn);
  const hadLosing = isLosingMate(evalBefore?.score, turn);
  const hasLosing = isLosingMate(evalAfter?.score, turn);

  if (!hadLosing && hasLosing) {
    return "allowed";
  }

  if (hadWinning && !hasWinning) {
    return "missed";
  }

  // Fallback for synthetic/partial objects containing only playerScoreBefore/After
  if (
    !evalBefore?.score &&
    !evalAfter?.score &&
    typeof playerScoreAfter === "number" &&
    Number.isFinite(playerScoreAfter)
  ) {
    const beforeFinite = typeof playerScoreBefore === "number" && Number.isFinite(playerScoreBefore);
    if ((!beforeFinite || playerScoreBefore > -9000) && playerScoreAfter <= -9000) {
      return "allowed";
    }
    if (beforeFinite && playerScoreBefore >= 9000 && playerScoreAfter < 9000) {
      return "missed";
    }
  }

  return null;
}

/**
 * Formats a move's loss for display in the board annotation bar.
 *
 * @param {Object|null|undefined} moveEval
 * @returns {{ kind: 'mate_allowed'|'mate_missed'|'cp'|'none', text: string, pawns: number|null }}
 */
export function formatMoveLoss(moveEval) {
  if (!moveEval || typeof moveEval !== "object") {
    return { kind: "none", text: "Neutral", pawns: null };
  }

  const mateState = getMateInvolvement(moveEval);
  if (mateState === "allowed") {
    return { kind: "mate_allowed", text: "allows forced checkmate", pawns: null };
  }
  if (mateState === "missed") {
    return { kind: "mate_missed", text: "misses forced checkmate", pawns: null };
  }

  const drop = moveEval.evalDrop;
  if (typeof drop !== "number" || !Number.isFinite(drop) || drop <= 0) {
    return { kind: "none", text: "Neutral", pawns: 0 };
  }

  // Guard against unflagged mate-scale evalDrop values
  if (drop >= 9000) {
    return { kind: "mate_allowed", text: "allows forced checkmate", pawns: null };
  }

  const pawns = -(drop / 100);
  return {
    kind: "cp",
    text: `-${(drop / 100).toFixed(1)} pawns`,
    pawns,
  };
}

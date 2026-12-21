import path from "node:path";
import { pathToFileURL } from "node:url";

console.log("=== Testing Stockfish Browser Branch (FakeWorker Regression Test) ===");

const targetArg = process.argv[2];
const modulePath = targetArg
  ? path.resolve(process.cwd(), targetArg)
  : path.resolve(process.cwd(), "lib/stockfishEngine.js");

const moduleUrl = `${pathToFileURL(modulePath).href}?t=${Date.now()}-${Math.random()}`;
console.log("Target module:", modulePath);

const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
const originalWindow = globalThis.window;
const hadWorker = Object.prototype.hasOwnProperty.call(globalThis, "Worker");
const originalWorker = globalThis.Worker;

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message}`);
    failed++;
  }
}

const constructedWorkers = [];

class FakeWorker {
  constructor(scriptPath, options) {
    this.scriptPath = scriptPath;
    this.options = options;
    this.onmessage = null;
    this.onerror = null;
    this.terminated = false;
    this.receivedCommands = [];
    this.lastFen = null;
    constructedWorkers.push(this);
  }

  emitMessage(data) {
    if (typeof this.onmessage === "function" && !this.terminated) {
      // Match real browser Worker MessageEvent shape: { data }
      this.onmessage({ data });
    }
  }

  postMessage(cmd) {
    if (this.terminated) return;
    this.receivedCommands.push(cmd);

    if (cmd === "uci") {
      queueMicrotask(() => {
        this.emitMessage("id name FakeStockfish");
        this.emitMessage("uciok");
      });
    } else if (cmd === "isready") {
      queueMicrotask(() => {
        this.emitMessage("readyok");
      });
    } else if (typeof cmd === "string" && cmd.startsWith("position fen ")) {
      this.lastFen = cmd.slice("position fen ".length).trim();
    } else if (typeof cmd === "string" && cmd.startsWith("go ")) {
      queueMicrotask(() => {
        if (this.lastFen && this.lastFen.includes("r1bqkb1r/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR")) {
          this.emitMessage("info depth 12 score mate 1 pv h5f7");
          this.emitMessage("bestmove h5f7");
        } else {
          this.emitMessage("info depth 12 score cp 35 pv e2e4 e7e5");
          this.emitMessage("bestmove e2e4 ponder e7e5");
        }
      });
    }
  }

  terminate() {
    this.terminated = true;
  }
}

let exitCode = 0;

try {
  // Simulate browser environment BEFORE importing the engine module
  globalThis.window = {};
  globalThis.Worker = FakeWorker;

  const {
    isBrowserEnvironment,
    initStockfish,
    isEngineReady,
    evaluatePosition,
    terminateStockfish,
  } = await import(moduleUrl);

  assert(isBrowserEnvironment() === true, "isBrowserEnvironment() returns true when window & Worker exist");

  // Compute expected script path using the same WebAssembly check
  const wasmSupported =
    typeof WebAssembly === "object" &&
    typeof WebAssembly.validate === "function" &&
    WebAssembly.validate(Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00));
  const expectedScriptPath = wasmSupported
    ? "/stockfish/stockfish.wasm.js"
    : "/stockfish/stockfish.js";

  console.log("\n[Test 1] initStockfish() in simulated browser:");
  await initStockfish();

  assert(constructedWorkers.length === 1, "FakeWorker was constructed exactly once");
  assert(
    constructedWorkers[0]?.scriptPath === expectedScriptPath,
    `FakeWorker constructed with expected script path '${expectedScriptPath}' (got '${constructedWorkers[0]?.scriptPath}')`
  );
  assert(isEngineReady() === true, "isEngineReady() is true after initStockfish()");

  console.log("\n[Test 2] evaluatePosition() on legal position:");
  const fen = "r1bqkb1r/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
  const result = await evaluatePosition(fen, { depth: 12 });

  assert(result?.bestMove?.uci === "h5f7", `bestMove.uci is 'h5f7' (got '${result?.bestMove?.uci}')`);
  assert(result?.bestMove?.san === "Qxf7#", `bestMove.san is 'Qxf7#' (got '${result?.bestMove?.san}')`);
  assert(result?.score?.type === "mate" && result?.score?.value === 1, "score parsed as mate in 1");
  assert(result?.depth === 12, `depth is 12 (got ${result?.depth})`);

  console.log("\n[Test 3] terminateStockfish() terminates FakeWorker:");
  terminateStockfish();
  assert(constructedWorkers[0]?.terminated === true, "FakeWorker.terminate() was called");
  assert(isEngineReady() === false, "isEngineReady() is false after terminateStockfish()");

  if (failed > 0) {
    exitCode = 1;
  }
} catch (err) {
  console.error(`\nUNEXPECTED ERROR: ${err?.name}: ${err?.message}`);
  if (err?.stack) {
    console.error(err.stack);
  }
  failed++;
  exitCode = 1;
} finally {
  // Restore globals cleanly
  if (hadWindow) {
    globalThis.window = originalWindow;
  } else {
    delete globalThis.window;
  }
  if (hadWorker) {
    globalThis.Worker = originalWorker;
  } else {
    delete globalThis.Worker;
  }
}

console.log("\n=======================================================");
console.log(`Results: ${passed} PASSED, ${failed} FAILED`);
console.log("=======================================================");

process.exit(exitCode);

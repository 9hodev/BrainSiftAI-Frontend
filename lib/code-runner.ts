/*
 * Runs learner code in the browser, isolated in Web Workers.
 *
 * - JavaScript: a fresh worker per run. Read input with input() / readline()
 *   (one line per call) or the INPUT string; print with console.log or
 *   process.stdout.write.
 * - Python: Pyodide (CPython on WebAssembly) in a long-lived worker, loaded
 *   on first use. Read with input() or sys.stdin; print with print().
 *
 * Runs that take longer than the time limit are stopped by terminating the
 * worker (the only reliable way to stop an infinite loop).
 */

export type CodeLanguage = "javascript" | "python"

export type RunResult = {
    stdout: string
    stderr: string
    error: string | null
    timedOut: boolean
    ms: number
}

export const RUN_TIME_LIMIT_MS = 5000
const PYODIDE_INDEX = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/"
const PYODIDE_LOAD_LIMIT_MS = 90_000

const JS_WORKER = `
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
self.onmessage = async (event) => {
  const { code, input } = event.data;
  let stdout = "";
  let stderr = "";
  const text = String(input ?? "").replace(/\\r\\n?/g, "\\n");
  const lines = text.split("\\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  let next = 0;
  const readLine = () => (next < lines.length ? lines[next++] : null);
  const show = (v) => {
    if (typeof v === "string") return v;
    try { return typeof v === "object" ? JSON.stringify(v) : String(v); } catch { return String(v); }
  };
  const fmt = (args) => args.map(show).join(" ");
  const shimConsole = {
    log: (...a) => { stdout += fmt(a) + "\\n"; },
    info: (...a) => { stdout += fmt(a) + "\\n"; },
    warn: (...a) => { stderr += fmt(a) + "\\n"; },
    error: (...a) => { stderr += fmt(a) + "\\n"; },
  };
  const shimProcess = { stdout: { write: (s) => { stdout += String(s); return true; } }, argv: [], env: {} };
  const shimRequire = (name) => {
    if (name === "fs") return { readFileSync: () => text };
    throw new Error("require('" + name + "') is not available here");
  };
  const started = performance.now();
  let error = null;
  try {
    const fn = new AsyncFunction("console", "input", "readline", "prompt", "INPUT", "process", "require", code);
    await fn(shimConsole, readLine, readLine, readLine, text, shimProcess, shimRequire);
  } catch (e) {
    error = (e && e.name ? e.name + ": " : "") + (e && e.message ? e.message : String(e));
  }
  self.postMessage({ stdout, stderr, error, ms: Math.round(performance.now() - started) });
};
`

// Pyodide 314+ only runs in module workers (classic workers are rejected).
const PY_WORKER = `
import { loadPyodide } from "${PYODIDE_INDEX}pyodide.mjs";
const ready = loadPyodide({ indexURL: "${PYODIDE_INDEX}" });
ready.then(() => self.postMessage({ type: "ready" }), (e) => self.postMessage({ type: "load-error", error: String(e) }));
self.onmessage = async (event) => {
  const { id, code, input } = event.data;
  const py = await ready;
  let stdout = "";
  let stderr = "";
  let given = false;
  py.setStdout({ batched: (s) => { stdout += s + "\\n"; } });
  py.setStderr({ batched: (s) => { stderr += s + "\\n"; } });
  py.setStdin({ stdin: () => { if (given) return undefined; given = true; return String(input ?? ""); } });
  const started = performance.now();
  let error = null;
  const scope = py.globals.get("dict")();
  try {
    await py.runPythonAsync(code, { globals: scope });
  } catch (e) {
    const msg = String(e && e.message ? e.message : e);
    // Keep the useful end of the traceback (the learner's frames and the error).
    const marker = msg.indexOf('File "<exec>"');
    error = marker >= 0 ? "Traceback (most recent call last):\\n  " + msg.slice(marker) : msg;
  } finally {
    scope.destroy();
  }
  self.postMessage({ type: "result", id, stdout, stderr, error, ms: Math.round(performance.now() - started) });
};
`

function workerFrom(source: string, type: WorkerType = "classic") {
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }))
    const worker = new Worker(url, { type })
    URL.revokeObjectURL(url)
    return worker
}

function runJavascript(code: string, input: string, limitMs: number): Promise<RunResult> {
    return new Promise((resolve) => {
        const worker = workerFrom(JS_WORKER)
        const timer = setTimeout(() => {
            worker.terminate()
            resolve({ stdout: "", stderr: "", error: `Time limit exceeded (${limitMs / 1000}s). Check for an infinite loop.`, timedOut: true, ms: limitMs })
        }, limitMs)
        worker.onmessage = (e) => {
            clearTimeout(timer)
            worker.terminate()
            resolve({ ...e.data, timedOut: false })
        }
        worker.onerror = (e) => {
            clearTimeout(timer)
            worker.terminate()
            resolve({ stdout: "", stderr: "", error: e.message || "Script error", timedOut: false, ms: 0 })
        }
        worker.postMessage({ code, input })
    })
}

// --- Python -----------------------------------------------------------------

let pyWorker: Worker | null = null
let pyReady: Promise<Worker> | null = null
let runId = 0
const pending = new Map<number, (r: RunResult) => void>()

function startPython(): Promise<Worker> {
    if (pyReady) return pyReady
    pyReady = new Promise<Worker>((resolve, reject) => {
        const worker = workerFrom(PY_WORKER, "module")
        pyWorker = worker
        const timer = setTimeout(() => {
            resetPython()
            reject(new Error("Python took too long to load. Check your connection and try again."))
        }, PYODIDE_LOAD_LIMIT_MS)
        worker.onmessage = (e) => {
            const msg = e.data
            if (msg.type === "ready") { clearTimeout(timer); resolve(worker) }
            else if (msg.type === "load-error") { clearTimeout(timer); resetPython(); reject(new Error("Could not load Python: " + msg.error)) }
            else if (msg.type === "result") {
                const done = pending.get(msg.id)
                pending.delete(msg.id)
                done?.({ stdout: msg.stdout, stderr: msg.stderr, error: msg.error, timedOut: false, ms: msg.ms })
            }
        }
        worker.onerror = (e) => { clearTimeout(timer); resetPython(); reject(new Error(e.message || "Python worker failed")) }
    })
    return pyReady
}

function resetPython() {
    pyWorker?.terminate()
    pyWorker = null
    pyReady = null
    for (const [, done] of pending) done({ stdout: "", stderr: "", error: "Stopped", timedOut: true, ms: 0 })
    pending.clear()
}

/** Starts downloading Python in the background (call when a Python question is shown). */
export function preloadPython() {
    startPython().catch(() => {})
}

export function isPythonReady() {
    return pyWorker !== null && pyReady !== null
}

async function runPython(code: string, input: string, limitMs: number): Promise<RunResult> {
    let worker: Worker
    try {
        worker = await startPython()
    } catch (e: any) {
        return { stdout: "", stderr: "", error: e.message, timedOut: false, ms: 0 }
    }
    return new Promise((resolve) => {
        const id = ++runId
        const timer = setTimeout(() => {
            pending.delete(id)
            // An infinite loop blocks the worker; replace it (Python reloads on next run).
            resetPython()
            resolve({ stdout: "", stderr: "", error: `Time limit exceeded (${limitMs / 1000}s). Check for an infinite loop.`, timedOut: true, ms: limitMs })
        }, limitMs)
        pending.set(id, (r) => { clearTimeout(timer); resolve(r) })
        worker.postMessage({ id, code, input })
    })
}

// --- API --------------------------------------------------------------------

export function runCode(language: CodeLanguage, code: string, input: string, limitMs = RUN_TIME_LIMIT_MS): Promise<RunResult> {
    return language === "python" ? runPython(code, input, limitMs) : runJavascript(code, input, limitMs)
}

/** Runs the code once per input, in order. */
export async function runAll(language: CodeLanguage, code: string, inputs: string[], onEach?: (i: number, r: RunResult) => void): Promise<RunResult[]> {
    const results: RunResult[] = []
    for (let i = 0; i < inputs.length; i++) {
        const r = await runCode(language, code, inputs[i])
        results.push(r)
        onEach?.(i, r)
    }
    return results
}

/** Same rule as the server: ignore line endings and trailing whitespace. */
export function normalizeOutput(text: string): string {
    return text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/\n+$/, "")
}

/** What gets sent to the server for one test: stdout, or the error if it crashed. */
export function outputForGrading(r: RunResult): string {
    return r.error ? `${r.stdout}\n${r.error}` : r.stdout
}

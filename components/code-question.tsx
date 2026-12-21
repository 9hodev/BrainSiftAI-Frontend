"use client"

import { useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, EyeOff, FlaskConical, Loader2, Play, RotateCcw, Terminal, XCircle } from "lucide-react"
import { javascript } from "@codemirror/lang-javascript"
import { python } from "@codemirror/lang-python"
import { tokyoNight } from "@uiw/codemirror-theme-tokyo-night"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { normalizeOutput, outputForGrading, preloadPython, runAll, runCode, type CodeLanguage, type RunResult } from "@/lib/code-runner"

const CodeMirror = dynamic(() => import("@uiw/react-codemirror"), {
    ssr: false,
    loading: () => <div className="h-[280px] animate-pulse rounded-xl bg-[#1a1b26]" />,
})

export type PublicTest = { input: string; expected?: string; hidden: boolean }
export type PublicCodeSpec = { language: CodeLanguage; starterCode: string; tests: PublicTest[] }

/** Result of checking against every test on the server (practice mode / after submit). */
export type ServerTestResult = { passed: boolean; hidden: boolean; input?: string; expected?: string; output?: string | null }

const HINT: Record<CodeLanguage, string> = {
    javascript: "Read input with input() (one line per call) or the INPUT string. Print with console.log().",
    python: "Read input with input(). Print with print().",
}

function OutputBox({ label, text, tone }: { label: string; text: string; tone?: "error" | "muted" }) {
    return (
        <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
            <pre className={cn(
                "max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 px-3 py-2 font-mono text-xs",
                tone === "error" ? "text-red-300" : tone === "muted" ? "text-muted-foreground" : "text-emerald-100"
            )}>{text === "" ? "(empty)" : text}</pre>
        </div>
    )
}

export function CodeQuestion({
    spec,
    code,
    onCodeChange,
    disabled,
    practice,
}: {
    spec: PublicCodeSpec
    code: string
    onCodeChange: (code: string) => void
    disabled?: boolean
    /** Practice mode: run every test and let the server grade it. */
    practice?: {
        onCheck: (outputs: string[]) => Promise<void>
        result?: { passed: number; total: number; tests: ServerTestResult[]; explanation: string | null } | null
    }
}) {
    const [running, setRunning] = useState<"samples" | "custom" | "check" | null>(null)
    const [sampleResults, setSampleResults] = useState<{ test: PublicTest; run: RunResult }[] | null>(null)
    const [customInput, setCustomInput] = useState("")
    const [showCustom, setShowCustom] = useState(false)
    const [customResult, setCustomResult] = useState<RunResult | null>(null)

    const extensions = useMemo(() => [spec.language === "python" ? python() : javascript()], [spec.language])
    const visible = spec.tests.filter((t) => !t.hidden)
    const hiddenCount = spec.tests.length - visible.length

    useEffect(() => {
        if (spec.language === "python") preloadPython()
    }, [spec.language])

    const runSamples = async () => {
        setRunning("samples")
        setSampleResults(null)
        const runs = await runAll(spec.language, code, visible.map((t) => t.input))
        setSampleResults(visible.map((test, i) => ({ test, run: runs[i] })))
        setRunning(null)
    }

    const runCustom = async () => {
        setRunning("custom")
        setCustomResult(await runCode(spec.language, code, customInput))
        setRunning(null)
    }

    const checkAll = async () => {
        if (!practice) return
        setRunning("check")
        const runs = await runAll(spec.language, code, spec.tests.map((t) => t.input))
        await practice.onCheck(runs.map(outputForGrading))
        setRunning(null)
    }

    const busy = running !== null
    const label = spec.language === "python" ? "Python" : "JavaScript"

    return (
        <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-border/70">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#16161e] px-3 py-2">
                    <span className="flex items-center gap-2 font-mono text-xs text-white/60"><Terminal className="h-3.5 w-3.5" /> {label}</span>
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => { if (confirm("Reset your code to the starter code?")) onCodeChange(spec.starterCode) }}
                        className="flex items-center gap-1 text-xs text-white/50 hover:text-white disabled:opacity-40"
                    >
                        <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                </div>
                <CodeMirror
                    value={code}
                    height="280px"
                    theme={tokyoNight}
                    extensions={extensions}
                    editable={!disabled}
                    onChange={onCodeChange}
                    basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: true, tabSize: 4 }}
                    aria-label="Code editor"
                />
            </div>
            <p className="text-xs text-muted-foreground">{HINT[spec.language]}</p>

            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={runSamples} disabled={busy || disabled || visible.length === 0}>
                    {running === "samples" ? <Loader2 className="animate-spin" /> : <Play />} Run examples ({visible.length})
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowCustom((v) => !v)} disabled={disabled}>
                    <Terminal /> Custom input
                </Button>
                {practice && (
                    <Button type="button" size="sm" onClick={checkAll} disabled={busy || disabled} className="ml-auto">
                        {running === "check" ? <Loader2 className="animate-spin" /> : <FlaskConical />} Check all tests
                    </Button>
                )}
            </div>
            {spec.language === "python" && running && <p className="text-xs text-muted-foreground">The first Python run downloads the interpreter (a few seconds).</p>}

            <AnimatePresence>
                {showCustom && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-2 overflow-hidden">
                        <Textarea value={customInput} onChange={(e) => setCustomInput(e.target.value)} placeholder="stdin…" className="min-h-[80px] rounded-xl font-mono text-sm" />
                        <Button type="button" size="sm" variant="outline" onClick={runCustom} disabled={busy}>
                            {running === "custom" ? <Loader2 className="animate-spin" /> : <Play />} Run with this input
                        </Button>
                        {customResult && (
                            <div className="grid gap-2 rounded-xl border border-border/60 bg-background/30 p-3 sm:grid-cols-2">
                                <OutputBox label="Output" text={customResult.stdout} />
                                {(customResult.error || customResult.stderr) && <OutputBox label="Error" text={customResult.error || customResult.stderr} tone="error" />}
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {sampleResults && (
                <div className="space-y-2">
                    {sampleResults.map(({ test, run }, i) => {
                        const ok = !run.error && test.expected !== undefined && normalizeOutput(run.stdout) === normalizeOutput(test.expected)
                        return (
                            <div key={i} className={cn("rounded-xl border p-3", ok ? "border-emerald-400/40 bg-emerald-400/5" : "border-red-400/40 bg-red-400/5")}>
                                <p className={cn("mb-2 flex items-center gap-1.5 text-sm font-medium", ok ? "text-emerald-400" : "text-red-400")}>
                                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} Example {i + 1} {ok ? "passed" : "failed"}
                                    <span className="ml-auto text-xs font-normal text-muted-foreground">{run.ms} ms</span>
                                </p>
                                <div className="grid gap-2 sm:grid-cols-3">
                                    <OutputBox label="Input" text={test.input} tone="muted" />
                                    <OutputBox label="Expected" text={test.expected ?? ""} tone="muted" />
                                    <OutputBox label={run.error ? "Error" : "Your output"} text={run.error ? `${run.stdout}${run.error}` : run.stdout} tone={run.error ? "error" : undefined} />
                                </div>
                            </div>
                        )
                    })}
                    {hiddenCount > 0 && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <EyeOff className="h-3.5 w-3.5" /> Plus {hiddenCount} hidden test{hiddenCount === 1 ? "" : "s"}, checked when you {practice ? "check all tests" : "submit"}.
                        </p>
                    )}
                </div>
            )}

            {practice?.result && <ServerTestSummary {...practice.result} />}
        </div>
    )
}

/** Pass/fail per test from the server (hidden tests show no expected output while practising). */
export function ServerTestSummary({ passed, total, tests, explanation }: { passed: number; total: number; tests: ServerTestResult[]; explanation?: string | null }) {
    const all = passed === total
    return (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className={cn("rounded-2xl border p-4", all ? "border-emerald-400/40 bg-emerald-400/5" : "border-amber-400/40 bg-amber-400/5")}>
            <p className={cn("font-semibold", all ? "text-emerald-400" : "text-amber-300")}>
                {all ? "All tests passed!" : `${passed} of ${total} tests passed`}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
                {tests.map((t, i) => (
                    <span key={i} title={t.hidden ? "Hidden test" : `Input: ${t.input ?? ""}`}
                        className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-xs", t.passed ? "bg-emerald-400/15 text-emerald-400" : "bg-red-400/15 text-red-400")}>
                        {t.passed ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {t.hidden ? `Hidden ${i + 1}` : `Test ${i + 1}`}
                    </span>
                ))}
            </div>
            {explanation && <p className="mt-3 text-sm text-muted-foreground">💡 {explanation}</p>}
        </motion.div>
    )
}

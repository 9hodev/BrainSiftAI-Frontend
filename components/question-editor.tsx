"use client"

import { useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { CircleDot, Code2, EyeOff, Loader2, Plus, Trash2, Wand2 } from "lucide-react"
import { javascript } from "@codemirror/lang-javascript"
import { python } from "@codemirror/lang-python"
import { tokyoNight } from "@uiw/codemirror-theme-tokyo-night"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import axiosInstance from "@/lib/axios"
import { cn } from "@/lib/utils"
import { outputForGrading, runAll, type CodeLanguage } from "@/lib/code-runner"

const CodeMirror = dynamic(() => import("@uiw/react-codemirror"), { ssr: false })

type Test = { input: string; expected: string; hidden: boolean }

/** An existing question to edit, as returned by the owner's full view. */
export type EditableQuestion = {
    id?: string
    type?: string
    questionText: string
    options: string[]
    correctAnswer?: number
    explanation?: string | null
    topic?: string | null
    codeSpec?: { language: CodeLanguage; starterCode: string; tests: { input: string; expected?: string; hidden: boolean }[]; solution?: string; unverified?: boolean }
}

/** What has to stay unchanged for outputs filled from the solution to still hold. */
const runKey = (language: string, solution: string, tests: Test[]) => JSON.stringify([language, solution, tests.map((t) => [t.input, t.expected])])

const STARTER: Record<CodeLanguage, string> = {
    python: "n = int(input())\n# your code here\nprint(n)\n",
    javascript: "const n = Number(input())\n// your code here\nconsole.log(n)\n",
}

function Editor({ value, onChange, language, height = "180px" }: { value: string; onChange: (v: string) => void; language: CodeLanguage; height?: string }) {
    const ext = useMemo(() => [language === "python" ? python() : javascript()], [language])
    return (
        <div className="overflow-hidden rounded-xl border border-border/70">
            <CodeMirror value={value} onChange={onChange} height={height} theme={tokyoNight} extensions={ext} basicSetup={{ foldGutter: false, tabSize: 4 }} />
        </div>
    )
}

/**
 * Add a multiple-choice or coding question to an exam the user owns, or edit
 * one when `question` is given (mount with a key per question).
 */
export function QuestionEditorDialog({ examId, question, open, onOpenChange, onSaved }: {
    examId: string; question?: EditableQuestion; open: boolean; onOpenChange: (v: boolean) => void; onSaved: () => void
}) {
    const spec = question?.codeSpec
    const [type, setType] = useState<"mcq" | "code">(question?.type === "code" ? "code" : "mcq")
    const [text, setText] = useState(question?.questionText ?? "")
    const [explanation, setExplanation] = useState(question?.explanation ?? "")
    const [topic, setTopic] = useState(question?.topic ?? "")
    // multiple choice
    const [options, setOptions] = useState(question && question.type !== "code" ? question.options : ["", "", "", ""])
    const [correct, setCorrect] = useState(question?.correctAnswer ?? 0)
    // coding
    const [language, setLanguage] = useState<CodeLanguage>(spec?.language ?? "python")
    const [starter, setStarter] = useState(spec?.starterCode ?? STARTER.python)
    const [solution, setSolution] = useState(spec?.solution ?? "")
    const [tests, setTests] = useState<Test[]>(spec
        ? spec.tests.map((t) => ({ input: t.input, expected: t.expected ?? "", hidden: t.hidden }))
        : [{ input: "", expected: "", hidden: false }, { input: "", expected: "", hidden: true }])
    const [filledKey, setFilledKey] = useState<string | null>(null)
    const [filling, setFilling] = useState(false)
    const [fillError, setFillError] = useState<string | null>(null)

    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const reset = () => {
        setText(""); setExplanation(""); setTopic(""); setOptions(["", "", "", ""]); setCorrect(0)
        setSolution(""); setTests([{ input: "", expected: "", hidden: false }, { input: "", expected: "", hidden: true }]); setError(null); setFillError(null)
    }

    const switchLanguage = (lang: CodeLanguage) => {
        if (starter === STARTER[language]) setStarter(STARTER[lang])
        setLanguage(lang)
    }

    /** Runs the reference solution on every test input and fills in the expected outputs. */
    const fillExpected = async () => {
        setFilling(true)
        setFillError(null)
        const runs = await runAll(language, solution, tests.map((t) => t.input))
        const failed = runs.findIndex((r) => r.error)
        if (failed >= 0) {
            setFillError(`Your solution failed on test ${failed + 1}: ${runs[failed].error}`)
        } else {
            const filled = tests.map((t, i) => ({ ...t, expected: outputForGrading(runs[i]).replace(/\s+$/, "") }))
            setTests(filled)
            setFilledKey(runKey(language, solution, filled))
        }
        setFilling(false)
    }

    const save = async () => {
        setSaving(true)
        setError(null)
        try {
            const base = { questionText: text, explanation: explanation || null, topic: topic || null }
            // Empty options are dropped, so the correct index is counted among the kept ones.
            const kept = options.map((o, i) => ({ text: o.trim(), i })).filter((o) => o.text)
            // AI tasks stay "not checked" until their outputs come from the solution.
            const unverified = Boolean(spec?.unverified && solution.trim() && filledKey !== runKey(language, solution, tests))
            const fields = type === "mcq"
                ? { ...base, options: kept.map((o) => o.text), correctAnswer: kept.findIndex((o) => o.i === correct) }
                : { ...base, codeSpec: { language, starterCode: starter, tests, ...(solution.trim() ? { solution } : {}), ...(unverified ? { unverified } : {}) } }
            if (question) {
                await axiosInstance.patch("/api/exam/question", { id: question.id, ...fields })
            } else {
                await axiosInstance.post("/api/exam/question", { examId, type, ...fields })
                reset()
            }
            onOpenChange(false)
            onSaved()
        } catch (err: any) {
            setError(err?.response?.data?.error_message?.[0] || "Could not save the question")
        } finally {
            setSaving(false)
        }
    }

    const filledOptions = options.filter((o) => o.trim()).length
    const canSave = text.trim() && (type === "mcq"
        ? filledOptions >= 2 && options[correct]?.trim()
        : tests.length > 0 && tests.some((t) => !t.hidden) && tests.every((t) => t.expected !== "" || t.input !== ""))

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="glass max-h-[90vh] max-w-3xl overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{question ? "Edit question" : "Add a question"}</DialogTitle>
                    <DialogDescription>Use ```python fenced blocks``` in the text to show code.</DialogDescription>
                </DialogHeader>

                {/* The type of an existing question cannot change. */}
                <div className={cn("w-fit rounded-xl border border-border/70 bg-background/40 p-1", question ? "hidden" : "inline-flex")}>
                    {([["mcq", CircleDot, "Multiple choice"], ["code", Code2, "Coding"]] as const).map(([value, Icon, label]) => (
                        <button key={value} type="button" onClick={() => setType(value)}
                            className={cn("flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium", type === value ? "bg-accent text-foreground" : "text-muted-foreground")}>
                            <Icon className="h-4 w-4" /> {label}
                        </button>
                    ))}
                </div>

                <div className="space-y-2">
                    <Label>{type === "code" ? "Task" : "Question"}</Label>
                    <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-[100px] rounded-xl font-mono text-sm"
                        placeholder={type === "code" ? "Read an integer n and print n squared." : "What does this code print?\n```python\nprint(2 ** 3)\n```"} />
                </div>

                {type === "mcq" ? (
                    <div className="space-y-2">
                        <Label>Options <span className="text-muted-foreground">(select the correct one)</span></Label>
                        {options.map((o, i) => (
                            <div key={i} className="flex items-center gap-2">
                                <input type="radio" name="correct" checked={correct === i} onChange={() => setCorrect(i)} aria-label={`Option ${i + 1} is correct`} className="h-4 w-4 accent-[hsl(262_83%_68%)]" />
                                <Input value={o} onChange={(e) => setOptions((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${String.fromCharCode(65 + i)}`} className="h-10 rounded-xl" />
                                {options.length > 2 && (
                                    <Button type="button" size="icon" variant="ghost" onClick={() => { setOptions((prev) => prev.filter((_, j) => j !== i)); setCorrect((c) => (c >= i && c > 0 ? c - 1 : c)) }} aria-label="Remove option"><Trash2 className="h-4 w-4" /></Button>
                                )}
                            </div>
                        ))}
                        {options.length < 8 && <Button type="button" size="sm" variant="ghost" onClick={() => setOptions((prev) => [...prev, ""])}><Plus /> Add option</Button>}
                    </div>
                ) : (
                    <div className="space-y-5">
                        <div className="flex gap-2">
                            {(["python", "javascript"] as const).map((l) => (
                                <Button key={l} type="button" size="sm" variant={language === l ? "default" : "outline"} onClick={() => switchLanguage(l)}>
                                    {l === "python" ? "Python" : "JavaScript"}
                                </Button>
                            ))}
                        </div>
                        <div className="space-y-2">
                            <Label>Starter code <span className="text-muted-foreground">(what learners start with)</span></Label>
                            <Editor value={starter} onChange={setStarter} language={language} />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label>Test cases <span className="text-muted-foreground">(stdin → expected stdout)</span></Label>
                                {tests.length < 30 && <Button type="button" size="sm" variant="ghost" onClick={() => setTests((p) => [...p, { input: "", expected: "", hidden: true }])}><Plus /> Add test</Button>}
                            </div>
                            {tests.map((t, i) => (
                                <div key={i} className="grid gap-2 rounded-xl border border-border/60 p-3 sm:grid-cols-[1fr_1fr_auto]">
                                    <Textarea value={t.input} onChange={(e) => setTests((p) => p.map((x, j) => (j === i ? { ...x, input: e.target.value } : x)))} placeholder={`Input ${i + 1}`} className="min-h-[60px] rounded-lg font-mono text-xs" />
                                    <Textarea value={t.expected} onChange={(e) => setTests((p) => p.map((x, j) => (j === i ? { ...x, expected: e.target.value } : x)))} placeholder="Expected output" className="min-h-[60px] rounded-lg font-mono text-xs" />
                                    <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-end">
                                        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <input type="checkbox" checked={t.hidden} onChange={(e) => setTests((p) => p.map((x, j) => (j === i ? { ...x, hidden: e.target.checked } : x)))} />
                                            <EyeOff className="h-3 w-3" /> Hidden
                                        </label>
                                        {tests.length > 1 && <Button type="button" size="icon" variant="ghost" onClick={() => setTests((p) => p.filter((_, j) => j !== i))} aria-label="Remove test"><Trash2 className="h-4 w-4" /></Button>}
                                    </div>
                                </div>
                            ))}
                            {!tests.some((t) => !t.hidden) && <p className="text-xs text-amber-300">Keep at least one test visible as an example for learners.</p>}
                        </div>

                        <div className="space-y-2 rounded-xl border border-dashed border-border p-3">
                            <Label className="flex items-center gap-1.5"><Wand2 className="h-4 w-4 text-primary" /> Reference solution <span className="font-normal text-muted-foreground">(optional, only you can see it)</span></Label>
                            <p className="text-xs text-muted-foreground">Write a correct solution, then fill every expected output by running it on the inputs above.</p>
                            <Editor value={solution} onChange={setSolution} language={language} height="140px" />
                            <Button type="button" size="sm" variant="outline" onClick={fillExpected} disabled={filling || !solution.trim()}>
                                {filling ? <Loader2 className="animate-spin" /> : <Wand2 />} Fill expected outputs from my solution
                            </Button>
                            {fillError && <p className="text-xs text-destructive">{fillError}</p>}
                        </div>
                    </div>
                )}

                <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                    <div className="space-y-2">
                        <Label>{type === "code" ? "Explanation / approach" : "Explanation"} <span className="text-muted-foreground">(shown after answering)</span></Label>
                        <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} className="min-h-[70px] rounded-xl" />
                    </div>
                    <div className="space-y-2">
                        <Label>Topic</Label>
                        <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Loops" className="h-10 rounded-xl" />
                    </div>
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button size="lg" onClick={save} disabled={!canSave || saving}>
                    {saving ? <Loader2 className="animate-spin" /> : question ? "Save changes" : "Add question"}
                </Button>
            </DialogContent>
        </Dialog>
    )
}

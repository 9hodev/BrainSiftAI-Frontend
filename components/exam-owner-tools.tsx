"use client"

import { useCallback, useEffect, useState } from "react"
import toast from "react-hot-toast"
import { AlertTriangle, Check, Flag, Loader2, ShieldCheck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import axiosInstance from "@/lib/axios"
import { runCode, type CodeLanguage } from "@/lib/code-runner"
import { apiError, REPORT_REASONS, reportsApi, type QuestionReport, type ReportReason } from "@/lib/study"
import { cn } from "@/lib/utils"

type Spec = { language: CodeLanguage; starterCode: string; tests: { input: string; expected?: string; hidden: boolean }[]; solution?: string; unverified?: boolean }
type Q = { id?: string; type?: string; codeSpec?: Spec | null }

/**
 * AI-written coding tasks come with a reference solution. Running it here sets
 * each test's expected output to what the solution really prints, so a wrong
 * expected output from the AI cannot mark correct learners wrong.
 */
export function VerifyCodeQuestions({ questions, onDone }: { questions: Q[]; onDone: () => void }) {
    const pending = questions.filter((q) => q.type === "code" && q.codeSpec?.unverified && q.codeSpec.solution && q.id)
    const [busy, setBusy] = useState(false)
    const [log, setLog] = useState<string[]>([])
    if (!pending.length) return null

    const verify = async () => {
        setBusy(true)
        setLog([])
        let fixed = 0
        let failed = 0
        for (const [n, q] of pending.entries()) {
            const spec = q.codeSpec!
            setLog((l) => [...l, `Task ${n + 1}: running ${spec.tests.length} tests…`])
            const tests = []
            let broken: string | null = null
            for (const t of spec.tests) {
                const r = await runCode(spec.language, spec.solution!, t.input)
                if (r.error || r.timedOut) { broken = r.timedOut ? "timed out" : r.error; break }
                if ((t.expected ?? "").trim() !== r.stdout.trim()) fixed++
                tests.push({ ...t, expected: r.stdout.replace(/\s+$/, "") })
            }
            if (broken) {
                failed++
                setLog((l) => [...l, `Task ${n + 1}: the reference solution failed (${broken}). Edit or delete this task.`])
                continue
            }
            try {
                await axiosInstance.patch("/api/exam/question", { id: q.id, codeSpec: { ...spec, tests, unverified: false } })
                setLog((l) => [...l, `Task ${n + 1}: verified ✓`])
            } catch (e) {
                failed++
                setLog((l) => [...l, `Task ${n + 1}: could not save (${apiError(e)})`])
            }
        }
        setBusy(false)
        toast.success(`Checked ${pending.length - failed} coding task(s)${fixed ? `, corrected ${fixed} expected output(s)` : ""}`)
        onDone()
    }

    return (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                    <div>
                        <p className="font-medium">{pending.length} AI coding task{pending.length === 1 ? "" : "s"} not checked yet</p>
                        <p className="text-sm text-muted-foreground">Run the AI&apos;s reference solutions in your browser to confirm every test&apos;s expected output before learners take this exam.</p>
                    </div>
                </div>
                <Button onClick={verify} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Verify now</Button>
            </div>
            {log.length > 0 && <ul className="mt-3 space-y-0.5 font-mono text-xs text-muted-foreground">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
    )
}

const REASON_LABEL = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label]))

/** Open learner reports on one exam, for its owner. */
export function ExamReports({ examId }: { examId: string }) {
    const [reports, setReports] = useState<QuestionReport[] | null>(null)
    const load = useCallback(() => reportsApi.list({ examId }).then((r) => setReports(r.reports)).catch(() => setReports([])), [examId])
    useEffect(() => { load() }, [load])
    const open = reports?.filter((r) => r.status === "open") ?? []
    if (!open.length) return null

    const set = async (id: string, status: QuestionReport["status"]) => {
        try { await reportsApi.update(id, status); load() } catch (e) { toast.error(apiError(e)) }
    }
    return (
        <div className="rounded-2xl border border-red-400/40 bg-red-400/5 p-4">
            <p className="mb-3 flex items-center gap-2 font-medium"><Flag className="h-4 w-4 text-red-400" /> {open.length} problem report{open.length === 1 ? "" : "s"} from learners</p>
            <div className="space-y-2">
                {open.map((r) => (
                    <div key={r.id} className="rounded-xl border border-border/70 bg-background/50 p-3 text-sm">
                        <p className="font-medium">{REASON_LABEL[r.reason] ?? r.reason} <span className="font-normal text-muted-foreground">· {r.reporter} · {new Date(r.createdAt).toLocaleDateString()}</span></p>
                        <p className="mt-1 line-clamp-2 text-muted-foreground">Q: {r.question.questionText}</p>
                        {r.question.type !== "code" && r.question.options[r.question.correctAnswer] && <p className="text-xs text-muted-foreground">Current key: {r.question.options[r.question.correctAnswer]}</p>}
                        {r.message && <p className="mt-1">“{r.message}”</p>}
                        <div className="mt-2 flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => set(r.id, "resolved")}><Check /> Fixed</Button>
                            <Button size="sm" variant="ghost" onClick={() => set(r.id, "dismissed")}><X /> Dismiss</Button>
                        </div>
                    </div>
                ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Fix a question by deleting it and adding a corrected one below, then mark the report fixed.</p>
        </div>
    )
}

/** "Report a problem" link + dialog for learners. */
export function ReportQuestionButton({ questionId, className }: { questionId: string; className?: string }) {
    const [open, setOpen] = useState(false)
    const [reason, setReason] = useState<ReportReason>("wrong_answer")
    const [message, setMessage] = useState("")
    const [busy, setBusy] = useState(false)
    const [sent, setSent] = useState(false)
    const submit = async () => {
        setBusy(true)
        try {
            await reportsApi.report(questionId, reason, message || undefined)
            setSent(true)
            setOpen(false)
            toast.success("Thanks! The exam owner will see your report.")
        } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
    }
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} disabled={sent} className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-red-400 disabled:opacity-60", className)}>
                <Flag className="h-3 w-3" /> {sent ? "Reported" : "Report a problem"}
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Report a problem</DialogTitle>
                        <DialogDescription>The exam owner sees reports and can fix the question.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        {REPORT_REASONS.map((r) => (
                            <label key={r.value} className={cn("flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm", reason === r.value ? "border-primary bg-primary/10" : "border-border/70")}>
                                <input type="radio" checked={reason === r.value} onChange={() => setReason(r.value)} /> {r.label}
                            </label>
                        ))}
                        <Textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} placeholder="What's wrong? (optional) e.g. 'B is correct because…'" />
                        <Button className="w-full" onClick={submit} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : "Send report"}</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    )
}

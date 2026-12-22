"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, FileText, FileUp, Loader2, Lock, ShieldCheck, Sparkles, Tag as TagIcon, Type, Wand2, X } from "lucide-react"
import toast, { Toaster } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { QuotaCard } from "@/components/quota"
import { useAuth } from "@/components/auth-context"
import { useMyQuota, timeUntil } from "@/lib/quota"
import { cn } from "@/lib/utils"
import {
    clearPendingJob,
    errorMessage,
    followGenerationJob,
    getPendingJob,
    startGenerationJob,
    type GenerationJob,
} from "@/lib/generation"

const toastStyle = { background: "hsl(240 24% 9%)", color: "#fff", border: "1px solid hsl(240 14% 18%)" }
const STAGE_ORDER = ["Waiting in queue", "Reading the material", "Writing questions", "Writing coding tasks", "Checking the answers", "Filling in missing questions", "Writing the study summary", "Saving the exam", "Done"]

export default function CreateExam() {
    const [mode, setMode] = useState<"upload" | "text">("upload")
    const [file, setFile] = useState<File | null>(null)
    const [dragging, setDragging] = useState(false)
    const [textContent, setTextContent] = useState("")
    const [isPrivate, setIsPrivate] = useState(false)
    const [verify, setVerify] = useState(true)
    const [questionType, setQuestionType] = useState<"mcq" | "mixed" | "code">("mcq")
    const [codeLanguage, setCodeLanguage] = useState<"python" | "javascript">("python")
    const [examTitle, setExamTitle] = useState("")
    const [examTimer, setExamTimer] = useState<number | null>(15)
    const [questionCount, setQuestionCount] = useState<number | null>(10)
    const [tags, setTags] = useState<string[]>([])
    const [tagInput, setTagInput] = useState("")
    const [errors, setErrors] = useState<{ title?: string; timer?: string; questionCount?: string; content?: string }>({})
    const [isGenerating, setIsGenerating] = useState(false)
    const [job, setJob] = useState<GenerationJob | null>(null)
    const followAbort = useRef<AbortController | null>(null)
    const fileInput = useRef<HTMLInputElement>(null)

    const { isAuthenticated, isLoading } = useAuth()
    const router = useRouter()
    const quota = useMyQuota(isAuthenticated)

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`)
        }
    }, [isAuthenticated, isLoading, router])

    // Stop following the job if the user leaves the page (the job keeps running).
    useEffect(() => () => followAbort.current?.abort(), [])

    // Resume a generation that was still running when the page was left or reloaded.
    useEffect(() => {
        if (isLoading || !isAuthenticated) return
        const pendingId = getPendingJob()
        if (pendingId && !followAbort.current) {
            setIsGenerating(true)
            followJob(pendingId)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoading, isAuthenticated])

    if (isLoading || !isAuthenticated) return null

    const userQuota = quota.data?.user
    const systemQuota = quota.data?.system
    const outOfQuota = Boolean(userQuota && !userQuota.unlimited && (userQuota.remaining ?? 0) <= 0)
    const systemExhausted = Boolean(systemQuota && systemQuota.generations.estimatedRemaining <= 0)

    const pickFile = (f: File | undefined | null) => {
        if (!f) return
        if (f.type !== "application/pdf") {
            toast.error("Please choose a PDF file.", { style: toastStyle })
            return
        }
        setFile(f)
        if (!examTitle) setExamTitle(f.name.replace(/\.pdf$/i, ""))
    }

    const addTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) {
            e.preventDefault()
            const tag = tagInput.trim().replace(/,$/, "")
            if (!tags.includes(tag)) setTags([...tags, tag])
            setTagInput("")
        }
    }

    const validate = () => {
        const next: typeof errors = {}
        if (!examTitle.trim()) next.title = "Give your exam a title"
        if (!examTimer || examTimer <= 0) next.timer = "Set a time limit in minutes"
        if (!questionCount || questionCount < 3) next.questionCount = "At least 3 questions"
        else if (questionCount > 30) next.questionCount = "At most 30 questions"
        if (mode === "upload" ? !file : textContent.trim().length < 50) {
            next.content = mode === "upload" ? "Choose a PDF to continue" : "Paste at least a paragraph of material (50+ characters)"
        }
        setErrors(next)
        return Object.keys(next).length === 0
    }

    const followJob = async (jobId: string) => {
        const controller = new AbortController()
        followAbort.current = controller
        try {
            const finished = await followGenerationJob(jobId, setJob, controller.signal)
            if (finished.status === "succeeded" && finished.examId) {
                toast.success("Your exam is ready!", { style: toastStyle })
                router.push(`/exam-preview/${finished.examId}`)
                return
            }
            throw new Error(finished.error || "Generation failed. It doesn't count towards your daily limit.")
        } catch (error: any) {
            if (error?.name === "AbortError" || error?.name === "CanceledError") return
            if (error?.response?.status === 404) clearPendingJob()
            toast.error(errorMessage(error, "The AI is busy right now. Please try again shortly."), { duration: 6000, style: toastStyle })
            setJob(null)
            setIsGenerating(false)
            quota.refresh()
        }
    }

    const handleGenerate = async () => {
        if (!validate()) return
        setIsGenerating(true)
        try {
            const formData = new FormData()
            if (mode === "upload" && file) {
                formData.append("file", file)
                formData.append("contentType", "file")
            } else {
                formData.append("text", textContent)
                formData.append("contentType", "text")
            }
            formData.append("isPrivate", isPrivate.toString())
            formData.append("verify", verify.toString())
            formData.append("question_type", questionType)
            formData.append("code_language", codeLanguage)
            formData.append("title", examTitle)
            formData.append("timer", examTimer?.toString() || "")
            formData.append("number_of_question", questionCount?.toString() || "")
            if (tags.length > 0) formData.append("tags", JSON.stringify(tags))

            const queued = await startGenerationJob(formData)
            setJob(queued)
            quota.refresh()
            await followJob(queued.id)
        } catch (error: any) {
            toast.error(errorMessage(error, "Could not start generation. Please try again."), { duration: 6000, style: toastStyle })
            setJob(null)
            setIsGenerating(false)
            quota.refresh()
        }
    }

    const stageIndex = job?.stage ? Math.max(0, STAGE_ORDER.findIndex((s) => job.stage!.startsWith(s))) : 0

    return (
        <div className="flex min-h-screen flex-col">
            <NavbarWrapper />
            <Toaster position="bottom-right" />
            <main className="flex-1 px-4 pb-10 pt-28">
                <div className="mx-auto max-w-6xl">
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
                        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Create a new <span className="text-gradient">exam</span></h1>
                        <p className="mt-2 text-muted-foreground">Upload a PDF or paste your notes. The AI writes the questions, checks every answer and explains each one.</p>
                    </motion.div>

                    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                        <div className="space-y-6">
                            {/* SOURCE */}
                            <section className="rounded-3xl border border-border/70 glass p-6">
                                <div className="mb-5 inline-flex rounded-xl border border-border/70 bg-background/40 p-1">
                                    {([["upload", FileUp, "Upload PDF"], ["text", Type, "Paste text"]] as const).map(([value, Icon, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setMode(value)}
                                            className={cn("relative flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors", mode === value ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                                        >
                                            {mode === value && <motion.span layoutId="source-tab" className="absolute inset-0 -z-10 rounded-lg bg-accent" />}
                                            <Icon className="h-4 w-4" /> {label}
                                        </button>
                                    ))}
                                </div>

                                <AnimatePresence mode="wait">
                                    {mode === "upload" ? (
                                        <motion.div key="upload" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                                            <div
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => fileInput.current?.click()}
                                                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInput.current?.click()}
                                                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                                                onDragLeave={() => setDragging(false)}
                                                onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files?.[0]) }}
                                                className={cn(
                                                    "group relative grid cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all",
                                                    dragging ? "border-primary bg-primary/10 scale-[1.01]" : "border-border hover:border-primary/60 hover:bg-accent/30"
                                                )}
                                            >
                                                <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
                                                {file ? (
                                                    <div className="flex items-center gap-4 text-left">
                                                        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient text-white"><FileText className="h-6 w-6" /></div>
                                                        <div>
                                                            <p className="font-medium">{file.name}</p>
                                                            <p className="text-sm text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB · click to change</p>
                                                        </div>
                                                        <button type="button" onClick={(e) => { e.stopPropagation(); setFile(null) }} className="ml-2 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Remove file">
                                                            <X className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-border/70 glass text-primary transition-transform group-hover:-translate-y-1">
                                                            <FileUp className="h-7 w-7" />
                                                        </div>
                                                        <p className="font-medium">Drop your PDF here, or click to browse</p>
                                                        <p className="mt-1 text-sm text-muted-foreground">Lecture slides, textbook chapters, notes. The whole document is used.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                    ) : (
                                        <motion.div key="text" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                                            <Textarea
                                                placeholder="Paste your study material here… (Thai or English)"
                                                className="min-h-[260px] rounded-2xl bg-background/40"
                                                value={textContent}
                                                onChange={(e) => setTextContent(e.target.value)}
                                            />
                                            <p className="mt-2 text-right text-xs text-muted-foreground">{textContent.length.toLocaleString()} characters</p>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                                {errors.content && <p className="mt-3 text-sm text-destructive">{errors.content}</p>}
                            </section>

                            {/* SETTINGS */}
                            <section className="space-y-5 rounded-3xl border border-border/70 glass p-6">
                                <div className="space-y-2">
                                    <Label htmlFor="exam-title">Exam title</Label>
                                    <Input id="exam-title" placeholder="e.g. Cell Biology – Midterm review" className="h-11 rounded-xl" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
                                    {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
                                </div>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="question-count">Questions <span className="text-muted-foreground">(3–30)</span></Label>
                                        <Input id="question-count" type="number" min={3} max={30} className="h-11 rounded-xl" value={questionCount ?? ""}
                                            onChange={(e) => { const v = parseInt(e.target.value, 10); setQuestionCount(isNaN(v) ? null : v) }} />
                                        {errors.questionCount && <p className="text-sm text-destructive">{errors.questionCount}</p>}
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="exam-timer">Time limit <span className="text-muted-foreground">(minutes)</span></Label>
                                        <Input id="exam-timer" type="number" min={1} className="h-11 rounded-xl" value={examTimer ?? ""}
                                            onChange={(e) => { const v = parseInt(e.target.value, 10); setExamTimer(isNaN(v) ? null : v) }} />
                                        {errors.timer && <p className="text-sm text-destructive">{errors.timer}</p>}
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="exam-tags" className="flex items-center gap-1.5"><TagIcon className="h-3.5 w-3.5" /> Tags</Label>
                                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-input bg-background/40 px-3 py-2">
                                        {tags.map((tag) => (
                                            <Badge key={tag} variant="secondary" className="gap-1 rounded-lg">
                                                {tag}
                                                <button type="button" onClick={() => setTags(tags.filter((t) => t !== tag))} className="text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /></button>
                                            </Badge>
                                        ))}
                                        <input id="exam-tags" placeholder={tags.length ? "" : "Type and press Enter"} className="min-w-[8rem] flex-1 bg-transparent py-1 text-sm outline-none" value={tagInput}
                                            onChange={(e) => setTagInput(e.target.value)} onKeyDown={addTag} />
                                    </div>
                                </div>
                                <div className="space-y-2 rounded-xl border border-border/60 bg-background/30 px-4 py-3">
                                    <Label>Question type</Label>
                                    <div className="flex flex-wrap gap-1">
                                        {([["mcq", "Multiple choice"], ["mixed", "Mixed (~30% coding)"], ["code", "Coding only"]] as const).map(([v, l]) => (
                                            <button key={v} type="button" onClick={() => setQuestionType(v)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition", questionType === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{l}</button>
                                        ))}
                                    </div>
                                    {questionType !== "mcq" && (
                                        <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
                                            <span className="text-muted-foreground">Language</span>
                                            {(["python", "javascript"] as const).map((l) => (
                                                <button key={l} type="button" onClick={() => setCodeLanguage(l)} className={cn("rounded-lg border px-2.5 py-1 text-xs", codeLanguage === l ? "border-primary text-foreground" : "border-border/60 text-muted-foreground")}>{l === "python" ? "Python" : "JavaScript"}</button>
                                            ))}
                                            <p className="w-full text-xs text-muted-foreground">Up to 10 coding tasks. The AI also writes a reference solution; open the exam preview once to check its tests in your browser before sharing.</p>
                                        </div>
                                    )}
                                </div>
                                <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/30 px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <ShieldCheck className={cn("h-4 w-4", verify ? "text-emerald-400" : "text-muted-foreground")} />
                                        <div>
                                            <Label htmlFor="verify-answers">Double-check answers</Label>
                                            <p className="text-xs text-muted-foreground">
                                                {verify
                                                    ? "A second AI pass re-answers every question and replaces wrong or ambiguous ones. Recommended."
                                                    : "Off: saves one AI request, but wrong answer keys may slip through."}
                                            </p>
                                        </div>
                                    </div>
                                    <Switch id="verify-answers" checked={verify} onCheckedChange={setVerify} />
                                </div>
                                <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/30 px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <Lock className="h-4 w-4 text-muted-foreground" />
                                        <div>
                                            <Label htmlFor="private-exam">Private exam</Label>
                                            <p className="text-xs text-muted-foreground">Only you can see and take it</p>
                                        </div>
                                    </div>
                                    <Switch id="private-exam" checked={isPrivate} onCheckedChange={setIsPrivate} />
                                </div>
                            </section>
                        </div>

                        {/* SIDEBAR */}
                        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
                            {quota.data ? (
                                <QuotaCard user={quota.data.user} system={quota.data.system} />
                            ) : (
                                <div className="h-56 animate-pulse rounded-2xl border border-border/70 glass" />
                            )}

                            <AnimatePresence mode="wait">
                                {job && isGenerating ? (
                                    <motion.div key="progress" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl border-gradient p-5">
                                        <div className="mb-3 flex items-center justify-between text-sm">
                                            <span className="flex items-center gap-2 font-medium">
                                                <Wand2 className="h-4 w-4 animate-pulse text-primary" />
                                                {job.status === "queued" ? "Waiting in queue…" : job.stage || "Generating…"}
                                            </span>
                                            <span className="tabular-nums text-muted-foreground">{job.progress}%</span>
                                        </div>
                                        <Progress value={job.progress} />
                                        <ol className="mt-4 space-y-1.5 text-xs">
                                            {["Reading the material", "Writing questions", "Writing coding tasks", "Checking the answers", "Writing the study summary"]
                                                .filter((s) => (verify && questionType !== "code") || s !== "Checking the answers")
                                                .filter((s) => (questionType !== "mcq" || s !== "Writing coding tasks") && (questionType !== "code" || s !== "Writing questions"))
                                                .map((s) => {
                                                const idx = STAGE_ORDER.indexOf(s)
                                                const doneStep = stageIndex > idx
                                                const current = STAGE_ORDER[stageIndex] === s
                                                return (
                                                    <li key={s} className={cn("flex items-center gap-2", doneStep ? "text-foreground" : current ? "text-primary" : "text-muted-foreground")}>
                                                        {doneStep ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : current ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="h-3.5 w-3.5 rounded-full border border-border" />}
                                                        {s}
                                                    </li>
                                                )
                                            })}
                                        </ol>
                                        <p className="mt-4 text-xs text-muted-foreground">Usually 2–3 minutes{questionType !== "mcq" ? " (coding tasks can take up to 5)" : ""}. You can leave this page; the exam will be on your dashboard.</p>
                                    </motion.div>
                                ) : (
                                    <motion.div key="cta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                                        <Button size="xl" className="w-full" onClick={handleGenerate} disabled={isGenerating || outOfQuota || systemExhausted}>
                                            {isGenerating ? <><Loader2 className="animate-spin" /> Starting…</> : <><Sparkles /> Generate exam</>}
                                        </Button>
                                        {outOfQuota && userQuota && (
                                            <p className="text-center text-sm text-muted-foreground">
                                                You&apos;ve used today&apos;s 3 AI exams. More in {timeUntil(userQuota.resetsAt)}. You can still{" "}
                                                <Link href="/explore" className="text-primary hover:underline">practise public exams</Link>.
                                            </p>
                                        )}
                                        {!outOfQuota && systemExhausted && systemQuota && (
                                            <p className="text-center text-sm text-muted-foreground">Today&apos;s shared AI quota is used up. It resets in {timeUntil(systemQuota.resetsAt)}.</p>
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </aside>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    )
}

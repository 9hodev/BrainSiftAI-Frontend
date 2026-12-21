"use client"

import type React from "react"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import {
    ArrowLeft, BarChart3, CalendarClock, Check, Copy, Link2, Loader2, LogOut, Play, Plus, RefreshCw, Search, Trash2, UserMinus, Users,
} from "lucide-react"
import toast, { Toaster } from "react-hot-toast"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/components/auth-context"
import axiosInstance from "@/lib/axios"
import { cn } from "@/lib/utils"
import { apiError, classroomApi, formatDue, inviteLink, STATUS_LABEL, type ClassroomAssignment, type ClassroomDetail } from "@/lib/classroom"

const toastStyle = { background: "hsl(240 24% 9%)", color: "#fff", border: "1px solid hsl(240 14% 18%)" }

type MyExam = { id: string; title: string; visibility: boolean; questionsCount: number }

function CopyButton({ text, label }: { text: string; label: string }) {
    const [copied, setCopied] = useState(false)
    return (
        <Button
            variant="outline"
            size="sm"
            onClick={async () => {
                await navigator.clipboard.writeText(text)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
            }}
        >
            {copied ? <Check className="text-emerald-400" /> : label === "Code" ? <Copy /> : <Link2 />}
            {copied ? "Copied" : label === "Code" ? "Copy code" : "Copy invite link"}
        </Button>
    )
}

function AssignDialog({ classroom, open, onOpenChange, onAssigned }: {
    classroom: ClassroomDetail; open: boolean; onOpenChange: (v: boolean) => void; onAssigned: () => void
}) {
    const [exams, setExams] = useState<MyExam[] | null>(null)
    const [search, setSearch] = useState("")
    const [examId, setExamId] = useState<string | null>(null)
    const [due, setDue] = useState("")
    const [saving, setSaving] = useState(false)
    const assigned = new Set(classroom.assignments.map((a) => a.exam.id))

    useEffect(() => {
        if (!open || exams) return
        axiosInstance.get("/api/exam/dashboard?page=1&limit=100")
            .then((r) => setExams(r.data.data))
            .catch(() => setExams([]))
    }, [open, exams])

    const submit = async () => {
        if (!examId) return
        setSaving(true)
        try {
            await classroomApi.assign(classroom.id, examId, due ? new Date(due).toISOString() : null)
            toast.success("Exam assigned", { style: toastStyle })
            setExamId(null)
            setDue("")
            onOpenChange(false)
            onAssigned()
        } catch (err) {
            toast.error(apiError(err, "Could not assign the exam"), { style: toastStyle })
        } finally {
            setSaving(false)
        }
    }

    const shown = (exams ?? []).filter((e) => e.title.toLowerCase().includes(search.toLowerCase()))

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="glass max-w-lg">
                <DialogHeader>
                    <DialogTitle>Assign an exam</DialogTitle>
                    <DialogDescription>Students can take assigned exams even if they are private.</DialogDescription>
                </DialogHeader>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your exams" className="h-10 rounded-xl pl-9" />
                </div>
                <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                    {!exams ? (
                        <div className="grid h-24 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
                    ) : shown.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            No exams found. <Link href="/create-exam" className="text-primary hover:underline">Create one</Link>
                        </p>
                    ) : shown.map((e) => {
                        const already = assigned.has(e.id)
                        return (
                            <button
                                key={e.id}
                                disabled={already}
                                onClick={() => setExamId(e.id)}
                                className={cn(
                                    "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                                    examId === e.id ? "border-primary bg-primary/10" : "border-border/60 hover:border-primary/50",
                                    already && "cursor-not-allowed opacity-50"
                                )}
                            >
                                <span className="truncate">{e.title}</span>
                                <span className="shrink-0 text-xs text-muted-foreground">
                                    {already ? "Assigned" : `${e.questionsCount} Q · ${e.visibility ? "Public" : "Private"}`}
                                </span>
                            </button>
                        )
                    })}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="due">Due <span className="text-muted-foreground">(optional)</span></Label>
                    <Input id="due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="h-10 rounded-xl" />
                </div>
                <Button size="lg" onClick={submit} disabled={!examId || saving}>
                    {saving ? <Loader2 className="animate-spin" /> : "Assign"}
                </Button>
            </DialogContent>
        </Dialog>
    )
}

function AssignmentRow({ a, role, classroomId, onRemove }: { a: ClassroomAssignment; role: "owner" | "student"; classroomId: string; onRemove: () => void }) {
    const overdue = a.dueAt && new Date(a.dueAt) < new Date()
    return (
        <div className="flex flex-col gap-4 rounded-2xl border border-border/70 glass p-5 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.exam.title}</p>
                <p className={cn("mt-1 flex items-center gap-1.5 text-sm", overdue ? "text-amber-300" : "text-muted-foreground")}>
                    <CalendarClock className="h-3.5 w-3.5" /> {formatDue(a.dueAt)} · {a.exam.questions} questions · {a.exam.timerMinutes} min
                </p>
            </div>

            {role === "student" && a.mine && (
                <div className="flex items-center gap-3">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STATUS_LABEL[a.mine.status].className)}>{STATUS_LABEL[a.mine.status].label}</span>
                    {a.mine.bestScore !== null && <span className="text-sm text-muted-foreground">Best <span className="font-semibold text-foreground">{a.mine.bestScore}%</span></span>}
                    <Button size="sm" asChild>
                        <Link href={`/exam/${a.exam.id}`}><Play /> {a.mine.attempts ? "Retake" : "Start"}</Link>
                    </Button>
                </div>
            )}

            {role === "owner" && a.progress && (
                <div className="flex items-center gap-4">
                    <div className="w-40">
                        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                            <span>{a.progress.done}/{a.progress.total} done</span>
                            {a.progress.averageBest !== null && <span>avg {a.progress.averageBest}%</span>}
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <motion.div className="h-full bg-brand-gradient" initial={{ width: 0 }}
                                animate={{ width: `${a.progress.total ? (a.progress.done / a.progress.total) * 100 : 0}%` }} />
                        </div>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                        <Link href={`/classrooms/${classroomId}/assignments/${a.id}`}><BarChart3 /> Results</Link>
                    </Button>
                    <Button size="icon" variant="ghost" onClick={onRemove} aria-label="Remove assignment"><Trash2 className="h-4 w-4" /></Button>
                </div>
            )}
        </div>
    )
}

export default function ClassroomPage() {
    const { id } = useParams<{ id: string }>()
    const { isAuthenticated, isLoading } = useAuth()
    const router = useRouter()
    const [classroom, setClassroom] = useState<ClassroomDetail | null>(null)
    const [notFound, setNotFound] = useState(false)
    const [assignOpen, setAssignOpen] = useState(false)

    const load = useCallback(() => {
        classroomApi.get(id).then(setClassroom).catch((err) => {
            if (err?.response?.status === 404) setNotFound(true)
        })
    }, [id])

    useEffect(() => {
        if (!isLoading && !isAuthenticated) router.push(`/login?redirect=${encodeURIComponent(`/classrooms/${id}`)}`)
        if (isAuthenticated) load()
    }, [isAuthenticated, isLoading, router, id, load])

    if (isLoading || !isAuthenticated) return null

    const act = async (fn: () => Promise<unknown>, ok: string, fail: string) => {
        try {
            await fn()
            toast.success(ok, { style: toastStyle })
            load()
        } catch (err) {
            toast.error(apiError(err, fail), { style: toastStyle })
        }
    }

    return (
        <div className="flex min-h-screen flex-col">
            <NavbarWrapper />
            <Toaster position="bottom-right" />
            <main className="flex-1 px-4 pb-10 pt-28">
                <div className="mx-auto max-w-6xl">
                    <Link href="/classrooms" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                        <ArrowLeft className="h-4 w-4" /> All classrooms
                    </Link>

                    {notFound ? (
                        <div className="rounded-3xl border border-border/70 glass p-10 text-center">
                            <p className="font-semibold">Classroom not found</p>
                            <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or you&apos;re not a member.</p>
                        </div>
                    ) : !classroom ? (
                        <div className="grid h-60 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                    ) : (
                        <div className="space-y-8">
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                                <div>
                                    <p className="text-sm text-muted-foreground">{classroom.role === "owner" ? "You teach this class" : `Teacher: ${classroom.teacher.username}`}</p>
                                    <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">{classroom.name}</h1>
                                    {classroom.description && <p className="mt-2 max-w-2xl text-muted-foreground">{classroom.description}</p>}
                                    <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground"><Users className="h-4 w-4" /> {classroom.memberCount} student{classroom.memberCount === 1 ? "" : "s"}</p>
                                </div>

                                {classroom.role === "owner" && classroom.joinCode && (
                                    <div className="rounded-2xl border-gradient p-5 lg:w-96">
                                        <p className="text-sm text-muted-foreground">Join code</p>
                                        <p className="mt-1 font-mono text-4xl font-bold tracking-[0.25em] text-gradient">{classroom.joinCode}</p>
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            <CopyButton text={classroom.joinCode} label="Code" />
                                            <CopyButton text={inviteLink(classroom.joinCode)} label="Link" />
                                            <Button size="sm" variant="ghost" onClick={() => {
                                                if (confirm("Make a new code? The old code and links will stop working; current students stay in the class.")) {
                                                    act(() => classroomApi.newCode(classroom.id), "New join code created", "Could not change the code")
                                                }
                                            }}><RefreshCw /> New code</Button>
                                        </div>
                                    </div>
                                )}
                            </motion.div>

                            <section>
                                <div className="mb-4 flex items-center justify-between">
                                    <h2 className="text-lg font-semibold">Assignments</h2>
                                    {classroom.role === "owner" && <Button onClick={() => setAssignOpen(true)}><Plus /> Assign exam</Button>}
                                </div>
                                {classroom.assignments.length === 0 ? (
                                    <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
                                        {classroom.role === "owner" ? "Assign an exam to get started." : "No assignments yet. Check back later."}
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {classroom.assignments.map((a) => (
                                            <AssignmentRow key={a.id} a={a} role={classroom.role} classroomId={classroom.id}
                                                onRemove={() => {
                                                    if (confirm(`Remove "${a.exam.title}" from this class? Students' past attempts are kept.`)) {
                                                        act(() => classroomApi.unassign(classroom.id, a.id), "Assignment removed", "Could not remove it")
                                                    }
                                                }} />
                                        ))}
                                    </div>
                                )}
                            </section>

                            {classroom.role === "owner" && classroom.members && (
                                <section>
                                    <h2 className="mb-4 text-lg font-semibold">Students</h2>
                                    {classroom.members.length === 0 ? (
                                        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
                                            Share the join code or invite link to add students.
                                        </div>
                                    ) : (
                                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                            {classroom.members.map((m) => (
                                                <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-border/70 glass p-3">
                                                    <Avatar className="h-9 w-9">
                                                        <AvatarImage src={m.profileUrl ?? undefined} />
                                                        <AvatarFallback className="bg-brand-gradient text-white">{m.username.charAt(0).toUpperCase()}</AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-sm font-medium">{m.username}</p>
                                                        <p className="text-xs text-muted-foreground">Joined {new Date(m.joinedAt).toLocaleDateString()}</p>
                                                    </div>
                                                    <Button size="icon" variant="ghost" aria-label={`Remove ${m.username}`} onClick={() => {
                                                        if (confirm(`Remove ${m.username} from the class?`)) act(() => classroomApi.removeMember(classroom.id, m.id), "Student removed", "Could not remove the student")
                                                    }}><UserMinus className="h-4 w-4" /></Button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            )}

                            <div className="border-t border-border/60 pt-6">
                                {classroom.role === "owner" ? (
                                    <Button variant="ghost" className="text-destructive" onClick={() => {
                                        if (confirm(`Delete "${classroom.name}"? Students lose access to its assignments. This can't be undone.`)) {
                                            classroomApi.remove(classroom.id).then(() => router.push("/classrooms")).catch((err) => toast.error(apiError(err, "Could not delete"), { style: toastStyle }))
                                        }
                                    }}><Trash2 /> Delete classroom</Button>
                                ) : (
                                    <Button variant="ghost" className="text-destructive" onClick={() => {
                                        if (confirm(`Leave "${classroom.name}"?`)) {
                                            classroomApi.leave(classroom.id).then(() => router.push("/classrooms")).catch((err) => toast.error(apiError(err, "Could not leave"), { style: toastStyle }))
                                        }
                                    }}><LogOut /> Leave classroom</Button>
                                )}
                            </div>

                            {classroom.role === "owner" && (
                                <AssignDialog classroom={classroom} open={assignOpen} onOpenChange={setAssignOpen} onAssigned={load} />
                            )}
                        </div>
                    )}
                </div>
            </main>
            <Footer />
        </div>
    )
}

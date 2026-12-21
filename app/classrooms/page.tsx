"use client"

import type React from "react"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowRight, BookOpen, GraduationCap, KeyRound, Loader2, Plus, School, Users } from "lucide-react"
import toast, { Toaster } from "react-hot-toast"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Reveal } from "@/components/motion"
import { useAuth } from "@/components/auth-context"
import { apiError, classroomApi, type ClassroomSummaryEnrolled, type ClassroomSummaryTeaching } from "@/lib/classroom"

const toastStyle = { background: "hsl(240 24% 9%)", color: "#fff", border: "1px solid hsl(240 14% 18%)" }

function ClassCard({ href, title, subtitle, description, stats }: {
    href: string; title: string; subtitle: React.ReactNode; description: string | null; stats: { members: number; assignments: number }
}) {
    return (
        <Link href={href} className="group block rounded-2xl border border-border/70 glass p-5 transition hover:-translate-y-0.5 hover:border-primary/50">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold">{title}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
            </div>
            {description && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{description}</p>}
            <div className="mt-4 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {stats.members} student{stats.members === 1 ? "" : "s"}</span>
                <span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" /> {stats.assignments} assignment{stats.assignments === 1 ? "" : "s"}</span>
            </div>
        </Link>
    )
}

export default function Classrooms() {
    const { isAuthenticated, isLoading } = useAuth()
    const router = useRouter()
    const [data, setData] = useState<{ teaching: ClassroomSummaryTeaching[]; enrolled: ClassroomSummaryEnrolled[] } | null>(null)
    const [code, setCode] = useState("")
    const [joining, setJoining] = useState(false)
    const [createOpen, setCreateOpen] = useState(false)
    const [name, setName] = useState("")
    const [description, setDescription] = useState("")
    const [creating, setCreating] = useState(false)

    const load = useCallback(() => classroomApi.list().then(setData).catch(() => setData({ teaching: [], enrolled: [] })), [])

    useEffect(() => {
        if (!isLoading && !isAuthenticated) router.push(`/login?redirect=${encodeURIComponent("/classrooms")}`)
        if (isAuthenticated) load()
    }, [isAuthenticated, isLoading, router, load])

    if (isLoading || !isAuthenticated) return null

    const join = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!code.trim()) return
        setJoining(true)
        try {
            const res = await classroomApi.join(code)
            toast.success(res.alreadyMember ? `You're already in ${res.name}` : `Joined ${res.name}`, { style: toastStyle })
            router.push(`/classrooms/${res.id}`)
        } catch (err) {
            toast.error(apiError(err, "Could not join that classroom"), { style: toastStyle })
        } finally {
            setJoining(false)
        }
    }

    const create = async (e: React.FormEvent) => {
        e.preventDefault()
        setCreating(true)
        try {
            const res = await classroomApi.create(name, description || undefined)
            router.push(`/classrooms/${res.id}`)
        } catch (err) {
            toast.error(apiError(err, "Could not create the classroom"), { style: toastStyle })
            setCreating(false)
        }
    }

    return (
        <div className="flex min-h-screen flex-col">
            <NavbarWrapper />
            <Toaster position="bottom-right" />
            <main className="flex-1 px-4 pb-10 pt-28">
                <div className="mx-auto max-w-6xl">
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Class<span className="text-gradient">rooms</span></h1>
                            <p className="mt-2 text-muted-foreground">Teach a class, or join one with the code your teacher shared.</p>
                        </div>
                        <Button size="lg" onClick={() => setCreateOpen(true)}><Plus /> New classroom</Button>
                    </motion.div>

                    <Reveal className="mb-10 rounded-3xl border-gradient p-6 md:p-8">
                        <form onSubmit={join} className="flex flex-col gap-4 md:flex-row md:items-center">
                            <div className="flex items-center gap-3 md:flex-1">
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-gradient text-white"><KeyRound className="h-5 w-5" /></span>
                                <div>
                                    <p className="font-semibold">Join a classroom</p>
                                    <p className="text-sm text-muted-foreground">Enter the 7-character code from your teacher.</p>
                                </div>
                            </div>
                            <div className="flex gap-2 md:w-96">
                                <Input
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    placeholder="e.g. K7QX2MP"
                                    maxLength={12}
                                    className="h-11 rounded-xl font-mono tracking-[0.3em] uppercase"
                                    aria-label="Join code"
                                />
                                <Button type="submit" size="lg" disabled={joining || code.trim().length < 4}>
                                    {joining ? <Loader2 className="animate-spin" /> : "Join"}
                                </Button>
                            </div>
                        </form>
                    </Reveal>

                    {!data ? (
                        <div className="grid h-40 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                    ) : (
                        <div className="space-y-10">
                            <section>
                                <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><School className="h-5 w-5 text-primary" /> Teaching</h2>
                                {data.teaching.length === 0 ? (
                                    <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
                                        <p>You don&apos;t teach any classes yet.</p>
                                        <p className="mt-1 text-sm">Create one, share the code, and assign exams to your students.</p>
                                    </div>
                                ) : (
                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {data.teaching.map((c) => (
                                            <ClassCard key={c.id} href={`/classrooms/${c.id}`} title={c.name} description={c.description}
                                                subtitle={<span className="font-mono tracking-widest">{c.joinCode}</span>} stats={c} />
                                        ))}
                                    </div>
                                )}
                            </section>

                            <section>
                                <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><GraduationCap className="h-5 w-5 text-primary" /> Enrolled</h2>
                                {data.enrolled.length === 0 ? (
                                    <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
                                        You haven&apos;t joined a classroom yet.
                                    </div>
                                ) : (
                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                        {data.enrolled.map((c) => (
                                            <ClassCard key={c.id} href={`/classrooms/${c.id}`} title={c.name} description={c.description}
                                                subtitle={<>Teacher: {c.teacher.username}</>} stats={c} />
                                        ))}
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                </div>
            </main>
            <Footer />

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="glass">
                    <DialogHeader>
                        <DialogTitle>New classroom</DialogTitle>
                        <DialogDescription>You&apos;ll get a join code to share with your students.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={create} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="class-name">Name</Label>
                            <Input id="class-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Biology M.5/2" maxLength={100} className="h-11 rounded-xl" autoFocus />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="class-desc">Description <span className="text-muted-foreground">(optional)</span></Label>
                            <Textarea id="class-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} className="rounded-xl" />
                        </div>
                        <Button type="submit" className="w-full" size="lg" disabled={creating || !name.trim()}>
                            {creating ? <Loader2 className="animate-spin" /> : "Create classroom"}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    )
}

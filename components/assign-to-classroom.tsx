"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Loader2, Plus, School } from "lucide-react"
import { Button } from "@/components/ui/button"
import { apiError, classroomApi } from "@/lib/classroom"

/** Lets the exam's owner assign it to classrooms they teach. */
export function AssignToClassroom({ examId }: { examId: string }) {
    const [classes, setClasses] = useState<{ id: string; name: string; assigned: boolean }[] | null>(null)
    const [busy, setBusy] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        classroomApi.teachingForExam(examId).then(setClasses).catch(() => setClasses([]))
    }, [examId])

    const assign = async (classroomId: string) => {
        setBusy(classroomId)
        setError(null)
        try {
            await classroomApi.assign(classroomId, examId, null)
            setClasses((prev) => prev?.map((c) => (c.id === classroomId ? { ...c, assigned: true } : c)) ?? prev)
        } catch (err) {
            setError(apiError(err, "Could not assign the exam"))
        } finally {
            setBusy(null)
        }
    }

    return (
        <div className="space-y-3">
            <div>
                <p className="flex items-center gap-2 font-medium"><School className="h-4 w-4 text-primary" /> Share with a classroom</p>
                <p className="text-sm text-muted-foreground">Students in the classroom can take it, even when it&apos;s private. Set due dates on the classroom page.</p>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            {!classes ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
            ) : classes.length === 0 ? (
                <Button variant="outline" size="sm" asChild><Link href="/classrooms"><Plus /> Create a classroom</Link></Button>
            ) : (
                <div className="flex flex-wrap gap-2">
                    {classes.map((c) => (
                        <Button key={c.id} variant={c.assigned ? "ghost" : "outline"} size="sm" disabled={c.assigned || busy !== null} onClick={() => assign(c.id)}>
                            {busy === c.id ? <Loader2 className="animate-spin" /> : c.assigned ? <Check className="text-emerald-400" /> : <Plus />}
                            {c.name}
                        </Button>
                    ))}
                </div>
            )}
        </div>
    )
}

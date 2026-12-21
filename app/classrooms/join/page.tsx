"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, XCircle } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-context"
import { apiError, classroomApi } from "@/lib/classroom"

/** Invite link target: /classrooms/join?code=XXXXXXX joins and opens the class. */
function JoinByLink() {
    const { isAuthenticated, isLoading } = useAuth()
    const router = useRouter()
    const params = useSearchParams()
    const code = params.get("code") || ""
    const [error, setError] = useState<string | null>(null)
    const started = useRef(false)

    useEffect(() => {
        if (isLoading) return
        if (!isAuthenticated) {
            router.replace(`/login?redirect=${encodeURIComponent(`/classrooms/join?code=${code}`)}`)
            return
        }
        if (started.current) return
        started.current = true
        if (!code) { setError("This invite link has no code."); return }
        classroomApi.join(code)
            .then((res) => router.replace(`/classrooms/${res.id}`))
            .catch((err) => setError(apiError(err, "Could not join this classroom.")))
    }, [isAuthenticated, isLoading, code, router])

    return (
        <main className="grid min-h-screen place-items-center px-4">
            {error ? (
                <div className="max-w-sm rounded-3xl border border-border/70 glass p-8 text-center">
                    <XCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
                    <p className="font-semibold">Couldn&apos;t join</p>
                    <p className="mt-1 text-sm text-muted-foreground">{error}</p>
                    <Button asChild className="mt-6"><Link href="/classrooms">Enter a code instead</Link></Button>
                </div>
            ) : (
                <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin text-primary" /> Joining classroom…</p>
            )}
        </main>
    )
}

export default function JoinPage() {
    return (
        <>
            <NavbarWrapper />
            <Suspense fallback={null}><JoinByLink /></Suspense>
        </>
    )
}

"use client"

import { useState } from "react"
import { CheckCircle2, Loader2, Unlink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { GoogleSignInButton } from "@/components/google-sign-in"
import { useAuth } from "@/components/auth-context"
import axiosInstance from "@/lib/axios"

function GoogleMark() {
    return (
        <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
    )
}

/** Link or unlink a Google account for the signed-in user. */
export function ConnectedAccounts() {
    const { user, updateUser } = useAuth()
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)
    const linked = Boolean(user?.googleLinked)

    const fail = (err: any, fallback: string) =>
        setMessage({ kind: "error", text: err?.response?.data?.error_message?.[0] || fallback })

    const link = async (credential: string) => {
        setBusy(true)
        setMessage(null)
        try {
            const { data } = await axiosInstance.post("/api/authentication/google/link", { credential })
            updateUser({ googleLinked: true })
            setMessage({ kind: "ok", text: `Linked ${data.email}. You can now sign in with Google.` })
        } catch (err) {
            fail(err, "Could not link your Google account.")
        } finally {
            setBusy(false)
        }
    }

    const unlink = async () => {
        setBusy(true)
        setMessage(null)
        try {
            await axiosInstance.delete("/api/authentication/google/link")
            updateUser({ googleLinked: false })
            setMessage({ kind: "ok", text: "Google account unlinked." })
        } catch (err) {
            fail(err, "Could not unlink your Google account.")
        } finally {
            setBusy(false)
        }
    }

    return (
        <Card className="mb-8">
            <CardHeader>
                <CardTitle>Connected accounts</CardTitle>
                <CardDescription>Sign in faster by linking your Google account.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {message && (
                    <p className={message.kind === "ok" ? "text-sm text-emerald-400" : "text-sm text-destructive"}>{message.text}</p>
                )}
                <div className="flex flex-col gap-4 rounded-xl border border-border/60 bg-background/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white"><GoogleMark /></span>
                        <div>
                            <p className="font-medium">Google</p>
                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                {linked ? <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Linked</> : "Not linked"}
                            </p>
                        </div>
                    </div>
                    <div className="sm:w-64">
                        {busy ? (
                            <Button variant="outline" disabled className="w-full"><Loader2 className="animate-spin" /> Working…</Button>
                        ) : linked ? (
                            <Button
                                variant="outline"
                                className="w-full"
                                onClick={unlink}
                                disabled={user?.hasPassword === false}
                                title={user?.hasPassword === false ? "Set a password first so you can still sign in" : undefined}
                            >
                                <Unlink /> Unlink
                            </Button>
                        ) : (
                            <GoogleSignInButton
                                onCredential={link}
                                text="continue_with"
                                unavailable={<p className="text-sm text-muted-foreground sm:text-right">Google sign-in isn&apos;t enabled on this server yet.</p>}
                            />
                        )}
                    </div>
                </div>
                {linked && user?.hasPassword === false && (
                    <p className="text-xs text-muted-foreground">Set a password above before unlinking, so you can still sign in.</p>
                )}
            </CardContent>
        </Card>
    )
}

"use client"

import { useEffect, useRef, useState } from "react"
import axiosInstance from "@/lib/axios"

/*
 * "Sign in with Google" via Google Identity Services. The client ID comes from
 * the backend (/api/authentication/google/config), so the frontend needs no
 * extra configuration. Renders nothing when Google sign-in is not set up.
 */

declare global {
    interface Window {
        google?: any
    }
}

const GIS_SRC = "https://accounts.google.com/gsi/client"
let scriptPromise: Promise<void> | null = null
let configPromise: Promise<{ enabled: boolean; clientId: string | null }> | null = null

function loadScript(): Promise<void> {
    if (typeof window === "undefined") return Promise.reject(new Error("no window"))
    if (window.google?.accounts?.id) return Promise.resolve()
    scriptPromise ??= new Promise((resolve, reject) => {
        const script = document.createElement("script")
        script.src = GIS_SRC
        script.async = true
        script.defer = true
        script.onload = () => resolve()
        script.onerror = () => { scriptPromise = null; reject(new Error("Could not load Google sign-in")) }
        document.head.appendChild(script)
    })
    return scriptPromise
}

function loadConfig() {
    configPromise ??= axiosInstance
        .get<{ enabled: boolean; clientId: string | null }>("/api/authentication/google/config")
        .then((r) => r.data)
        .catch(() => { configPromise = null; return { enabled: false, clientId: null } })
    return configPromise
}

type Props = {
    /** Called with Google's ID token ("credential"). */
    onCredential: (credential: string) => void | Promise<void>
    text?: "signin_with" | "signup_with" | "continue_with"
    /** Shown above the button, e.g. an "or" divider; only when the button renders. */
    divider?: React.ReactNode
    dividerPosition?: "before" | "after"
    /** Rendered instead when Google sign-in is not configured on the server. */
    unavailable?: React.ReactNode
}

export function GoogleSignInButton({ onCredential, text = "continue_with", divider, dividerPosition = "after", unavailable }: Props) {
    const container = useRef<HTMLDivElement>(null)
    const callback = useRef(onCredential)
    callback.current = onCredential
    const [ready, setReady] = useState(false)
    const [disabled, setDisabled] = useState(false)

    useEffect(() => {
        let cancelled = false
        ;(async () => {
            const config = await loadConfig()
            if (cancelled) return
            if (!config.enabled || !config.clientId) { setDisabled(true); return }
            await loadScript()
            if (cancelled || !container.current) return
            window.google.accounts.id.initialize({
                client_id: config.clientId,
                callback: (response: { credential: string }) => callback.current(response.credential),
                ux_mode: "popup",
                use_fedcm_for_prompt: true,
            })
            const width = Math.min(400, container.current.offsetWidth || 320)
            window.google.accounts.id.renderButton(container.current, {
                theme: document.documentElement.classList.contains("dark") ? "filled_black" : "outline",
                size: "large",
                shape: "pill",
                text,
                width,
                logo_alignment: "center",
            })
            setReady(true)
        })().catch(() => {})
        return () => { cancelled = true }
    }, [text])

    if (disabled) return <>{unavailable ?? null}</>

    return (
        <div className={ready ? "space-y-4" : "hidden"}>
            {ready && dividerPosition === "before" && divider}
            <div ref={container} className="flex w-full justify-center [color-scheme:normal]" />
            {ready && dividerPosition === "after" && divider}
        </div>
    )
}

export function OrDivider({ label = "or" }: { label?: string }) {
    return (
        <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
            <div className="h-px flex-1 bg-border" />
            {label}
            <div className="h-px flex-1 bg-border" />
        </div>
    )
}

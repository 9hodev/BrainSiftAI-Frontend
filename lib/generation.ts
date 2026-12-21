import axiosInstance from "@/lib/axios"

/*
 * Client for the backend's background exam generation.
 *
 * Generation on free AI models takes minutes, so instead of one long request
 * the page queues a job and follows it: first over server-sent events (live
 * progress), falling back to polling if the stream can't be opened or drops.
 * Polling goes through axiosInstance, so an expired token is refreshed there.
 */

export type GenerationStatus = "queued" | "running" | "succeeded" | "failed"

export type GenerationJob = {
    id: string
    status: GenerationStatus
    progress: number
    stage: string | null
    examId: string | null
    error: string | null
}

const PENDING_KEY = "pendingGenerationJob"
const POLL_INTERVAL_MS = 3000
const GIVE_UP_AFTER_MS = 15 * 60 * 1000

export const isFinished = (job: GenerationJob) => job.status === "succeeded" || job.status === "failed"

/** Queues a job (reserves one credit). Remembers it so a reload can resume. */
export async function startGenerationJob(formData: FormData): Promise<GenerationJob> {
    const response = await axiosInstance.post<GenerationJob>(`/api/exam/generate/jobs`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    })
    rememberPendingJob(response.data.id)
    return response.data
}

export function rememberPendingJob(jobId: string) {
    try { localStorage.setItem(PENDING_KEY, jobId) } catch { /* storage unavailable */ }
}

export function getPendingJob(): string | null {
    try { return localStorage.getItem(PENDING_KEY) } catch { return null }
}

export function clearPendingJob() {
    try { localStorage.removeItem(PENDING_KEY) } catch { /* storage unavailable */ }
}

function currentToken(): string | null {
    try {
        const stored = localStorage.getItem("user")
        return stored ? JSON.parse(stored).token ?? null : null
    } catch {
        return null
    }
}

/**
 * Reads the SSE stream until the job finishes. Resolves with the final job, or
 * null if the stream could not be used (caller then polls).
 */
async function followWithEvents(
    jobId: string,
    onUpdate: (job: GenerationJob) => void,
    signal: AbortSignal,
): Promise<GenerationJob | null> {
    const token = currentToken()
    if (!token || typeof ReadableStream === "undefined") return null

    let response: Response
    try {
        response = await fetch(`${axiosInstance.defaults.baseURL}/api/exam/generate/jobs/${jobId}/events`, {
            headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
            signal,
        })
    } catch {
        return null
    }
    if (!response.ok || !response.body) return null

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ""
    try {
        while (true) {
            const { value, done } = await reader.read()
            if (done) return null // stream ended without "done": let polling confirm
            buffer += decoder.decode(value, { stream: true })

            let boundary: number
            while ((boundary = buffer.indexOf("\n\n")) !== -1) {
                const raw = buffer.slice(0, boundary)
                buffer = buffer.slice(boundary + 2)
                const event = /^event: (.+)$/m.exec(raw)?.[1]
                const data = /^data: (.+)$/m.exec(raw)?.[1]
                if (!event || !data) continue // comments / pings
                const job = JSON.parse(data) as GenerationJob
                onUpdate(job)
                if (event === "done" || isFinished(job)) return job
            }
        }
    } catch {
        return null
    } finally {
        reader.cancel().catch(() => {})
    }
}

async function followWithPolling(
    jobId: string,
    onUpdate: (job: GenerationJob) => void,
    signal: AbortSignal,
): Promise<GenerationJob> {
    const deadline = Date.now() + GIVE_UP_AFTER_MS
    while (Date.now() < deadline) {
        if (signal.aborted) throw new DOMException("Aborted", "AbortError")
        const { data } = await axiosInstance.get<GenerationJob>(`/api/exam/generate/jobs/${jobId}`, { signal })
        onUpdate(data)
        if (isFinished(data)) return data
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
    }
    throw new Error("Generation is taking longer than expected. Check your dashboard in a few minutes.")
}

/** Follows a job to the end, reporting progress. */
export async function followGenerationJob(
    jobId: string,
    onUpdate: (job: GenerationJob) => void,
    signal: AbortSignal,
): Promise<GenerationJob> {
    const viaEvents = await followWithEvents(jobId, onUpdate, signal)
    const job = viaEvents ?? (await followWithPolling(jobId, onUpdate, signal))
    clearPendingJob()
    return job
}

/** Turns an API error into a message for the user. */
export function errorMessage(error: any, fallback: string): string {
    const data = error?.response?.data
    const fromApi = Array.isArray(data?.error_message) ? data.error_message[0] : data?.message
    return fromApi || error?.message || fallback
}

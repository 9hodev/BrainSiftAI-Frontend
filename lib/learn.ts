import axiosInstance from "@/lib/axios"

/* Client for the study hub API (/api/learn). */

export type MasteryLevel = "new" | "learning" | "reviewing" | "mastered"

export type CheckResult = {
    questionId: string
    isCorrect: boolean
    correctAnswer: number
    explanation: string | null
    nextReviewAt: string | null
    level: MasteryLevel
    /** Coding questions: tests passed / total and per-test results (hidden ones without expected output). */
    passed?: number
    total?: number
    tests?: { passed: boolean; hidden: boolean; input?: string; expected?: string; output?: string | null }[]
}

export type ReviewItem = {
    questionId: string
    questionText: string
    options: string[]
    topic: string | null
    exam: { id: string; title: string }
    dueAt: string
    lapses: number
}

export type ReviewQueue = { dueCount: number; nextDueAt: string | null; items: ReviewItem[] }

export type TopicStat = { topic: string; questions: number; attempts: number; correct: number; accuracy: number; mastered: number }

export type LearningOverview = {
    questionsStudied: number
    dueNow: number
    accuracy: number
    attempts: number
    levels: Record<MasteryLevel, number>
    topics: TopicStat[]
}

export type Mistake = {
    questionId: string
    questionText: string
    options: string[]
    correctAnswer: number
    explanation: string | null
    topic: string | null
    exam: { id: string; title: string }
    lapses: number
    lastReviewed: string
}

export const learnApi = {
    overview: () => axiosInstance.get<LearningOverview>("/api/learn/overview").then((r) => r.data),
    review: (limit = 20) => axiosInstance.get<ReviewQueue>(`/api/learn/review?limit=${limit}`).then((r) => r.data),
    check: (questionId: string, answer: number) =>
        axiosInstance.post<CheckResult>("/api/learn/check", { questionId, answer }).then((r) => r.data),
    checkCode: (questionId: string, outputs: string[]) =>
        axiosInstance.post<CheckResult>("/api/learn/check", { questionId, outputs }).then((r) => r.data),
    mistakes: () => axiosInstance.get<Mistake[]>("/api/learn/mistakes").then((r) => r.data),
    studyExam: (examId: string) =>
        axiosInstance.post<{ examId: string; added: number; alreadyStudying: number }>(`/api/learn/study/${examId}`).then((r) => r.data),
}

/** "in 3 days", "in 10 min", "now". */
export function relativeTime(iso: string | null, now = Date.now()): string {
    if (!iso) return "–"
    const ms = new Date(iso).getTime() - now
    if (ms <= 60_000) return "now"
    const minutes = Math.round(ms / 60_000)
    if (minutes < 60) return `in ${minutes} min`
    const hours = Math.round(minutes / 60)
    if (hours < 24) return `in ${hours} h`
    const days = Math.round(hours / 24)
    return `in ${days} day${days === 1 ? "" : "s"}`
}

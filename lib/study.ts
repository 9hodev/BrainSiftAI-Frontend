import axiosInstance from "@/lib/axios"

/* Clients for flashcards (/api/cards), the English track (/api/english),
 * study habits (/api/study), question reports and mock exams. */

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const
export type CefrLevel = (typeof CEFR_LEVELS)[number]
export type Grade = "again" | "hard" | "good" | "easy"

export function apiError(err: any, fallback = "Something went wrong. Please try again."): string {
    const data = err?.response?.data
    return (Array.isArray(data?.error_message) ? data.error_message[0] : data?.message) || fallback
}

// ---------------------------------------------------------------------------
// Flashcards
// ---------------------------------------------------------------------------

export type DeckProgress = { studying: number; due: number; fresh: number; mastered: number }
export type DeckSummary = {
    id: string; title: string; description: string | null; level: string | null; language: string; visibility: boolean
    source: string; cardCount: number; isOwner: boolean; progress: DeckProgress; createdAt: string; updatedAt: string
}
export type CardLevel = "new" | "learning" | "reviewing" | "mastered"
export type CardData = {
    id: string; front: string; back: string; definition: string | null; phonetic: string | null; partOfSpeech: string | null
    example: string | null; exampleTranslation: string | null; position?: number
    review?: { dueAt: string; attempts: number; intervalDays: number; level: CardLevel } | null
}
export type DeckDetail = DeckSummary & { cards: CardData[] }
export type QueueCard = CardData & { deckId: string; deckTitle: string; language: string; isNew: boolean; dueAt: string }
export type CardQueue = { dueCount: number; newCount: number; nextDueAt: string | null; items: QueueCard[] }
export type CardInput = Omit<CardData, "id" | "review" | "position">

export const cardsApi = {
    myDecks: () => axiosInstance.get<{ totals: DeckProgress; decks: DeckSummary[] }>("/api/cards/decks").then((r) => r.data),
    library: (params: { search?: string; level?: string } = {}) =>
        axiosInstance.get<DeckSummary[]>("/api/cards/library", { params }).then((r) => r.data),
    deck: (id: string) => axiosInstance.get<DeckDetail>(`/api/cards/decks/${id}`).then((r) => r.data),
    create: (body: { title: string; description?: string; level?: string | null; visibility?: boolean; cards?: CardInput[] }) =>
        axiosInstance.post<DeckDetail>("/api/cards/decks", body).then((r) => r.data),
    generate: (body: { mode: "topic" | "text" | "words"; topic?: string; text?: string; words?: string[]; level?: string; count?: number; purpose?: "english" | "concepts"; title?: string }) =>
        axiosInstance.post<DeckDetail>("/api/cards/decks/generate", body).then((r) => r.data),
    fromMistakes: () => axiosInstance.post<DeckDetail>("/api/cards/decks/from-mistakes").then((r) => r.data),
    update: (id: string, body: { title?: string; description?: string | null; level?: string | null; visibility?: boolean }) =>
        axiosInstance.patch<DeckDetail>(`/api/cards/decks/${id}`, body).then((r) => r.data),
    remove: (id: string) => axiosInstance.delete(`/api/cards/decks/${id}`).then((r) => r.data),
    addCards: (id: string, cards: CardInput[]) => axiosInstance.post(`/api/cards/decks/${id}/cards`, { cards }).then((r) => r.data),
    study: (id: string) => axiosInstance.post<{ added: number; total: number }>(`/api/cards/decks/${id}/study`).then((r) => r.data),
    unstudy: (id: string) => axiosInstance.delete(`/api/cards/decks/${id}/study`).then((r) => r.data),
    updateCard: (id: string, body: Partial<CardInput>) => axiosInstance.patch(`/api/cards/card/${id}`, body).then((r) => r.data),
    deleteCard: (id: string) => axiosInstance.delete(`/api/cards/card/${id}`).then((r) => r.data),
    queue: (deckId?: string, limit = 30) =>
        axiosInstance.get<CardQueue>("/api/cards/review", { params: { deckId, limit } }).then((r) => r.data),
    review: (cardId: string, grade: Grade) =>
        axiosInstance.post<{ dueAt: string; intervalDays: number; level: CardLevel }>("/api/cards/review", { cardId, grade }).then((r) => r.data),
    saveWord: (word: string, context?: string) =>
        axiosInstance.post<{ deckId: string; cardId: string; entry: WordEntry; alreadySaved: boolean }>("/api/cards/words", { word, context }).then((r) => r.data),
}

/** Parses pasted cards: one per line, "front<TAB>back", "front;back", "front - back" or "front,back". */
export function parseCardLines(text: string): CardInput[] {
    return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).flatMap((line) => {
        const sep = ["\t", ";", " - ", " — ", ",", ":"].find((s) => line.includes(s))
        if (!sep) return []
        const at = line.indexOf(sep)
        const front = line.slice(0, at).trim()
        const back = line.slice(at + sep.length).trim()
        return front && back ? [{ front, back, definition: null, phonetic: null, partOfSpeech: null, example: null, exampleTranslation: null }] : []
    })
}

// ---------------------------------------------------------------------------
// English
// ---------------------------------------------------------------------------

export type WordEntry = {
    word: string; phonetic: string | null; partOfSpeech: string | null; meaning: string; definition: string | null
    example: string | null; exampleTranslation: string | null; level: string | null
}
export type LessonSummary = {
    id: string; title: string; level: string; topic: string | null; source: string; visibility: boolean; words: number
    isOwner: boolean; best: Record<string, number>; createdAt: string
}
export type Lesson = {
    id: string; title: string; level: string; topic: string | null; text: string; sentences: string[]; words: number
    source: string; visibility: boolean; isOwner: boolean
    questions: { question: string; options: string[] }[]
    vocabulary: WordEntry[]
}
export type PracticeKind = "reading" | "listening" | "dictation" | "shadowing"
export type PracticeResult = {
    id: string; kind: PracticeKind; score: number; total: number; percent: number
    results?: { correct: boolean; correctAnswer: number; explanation: string | null }[]
}
export type AiLimits = { resetsAt: string; actions: Record<"word" | "deck" | "lesson" | "roleplay" | "writing", { used: number; limit: number; remaining: number }> }
export type Scenario = { id: string; title: string; description: string; goal: string }
export type SkillStat = { skill: string; sessions: number; last30Days: number; averagePercent: number | null; lastAt: string | null }
export type EnglishProgress = {
    level: string | null; levelAt: string | null; words: { studied: number; mastered: number }
    skills: SkillStat[]; ai: AiLimits; scenarios: Scenario[]
}
export type Correction = { original: string; corrected: string; explanation: string }
export type ChatMessage = { role: "assistant" | "user"; text: string; correction?: Correction | null; hint?: string | null }
export type SpeakingFeedback = {
    summary: string; scores: { fluency: number; grammar: number; vocabulary: number; task: number }
    strengths: string[]; improvements: { original: string; better: string; explanation: string }[]; usefulPhrases: string[]
}
export type SpeakingSession = {
    id: string; scenario: { id: string; title: string }; level: string; messages: ChatMessage[]; feedback: SpeakingFeedback | null
    turns: number; maxTurns: number; finished: boolean; createdAt: string
}
export type WritingResult = {
    corrected: string; score: number; level: string
    issues: { original: string; suggestion: string; explanation: string; type: string }[]; tips: string[]
}
export type PlacementQuestion = { index: number; level: string; skill: string; question: string; audio: string | null; options: string[] }
export type PlacementResult = { level: string; correct: number; total: number; bands: { level: string; correct: number; total: number; passed: boolean }[] }

export const englishApi = {
    progress: () => axiosInstance.get<EnglishProgress>("/api/english/progress").then((r) => r.data),
    lookup: (word: string, context?: string) =>
        axiosInstance.get<{ entry: WordEntry; source: string }>("/api/english/lookup", { params: { word, context } }).then((r) => r.data),
    lessons: (params: { level?: string; search?: string; mine?: boolean } = {}) =>
        axiosInstance.get<LessonSummary[]>("/api/english/lessons", { params }).then((r) => r.data),
    lesson: (id: string) => axiosInstance.get<Lesson>(`/api/english/lessons/${id}`).then((r) => r.data),
    generateLesson: (body: { topic: string; level: string; length: string }) =>
        axiosInstance.post<Lesson>("/api/english/lessons/generate", body).then((r) => r.data),
    lessonFromText: (body: { title?: string; text: string; level: string; withQuestions: boolean }) =>
        axiosInstance.post<Lesson>("/api/english/lessons/from-text", body).then((r) => r.data),
    deleteLesson: (id: string) => axiosInstance.delete(`/api/english/lessons/${id}`).then((r) => r.data),
    submit: (id: string, body: { kind: PracticeKind; answers?: number[]; score?: number; total?: number; detail?: unknown }) =>
        axiosInstance.post<PracticeResult>(`/api/english/lessons/${id}/attempts`, body).then((r) => r.data),
    writing: (text: string, kind: "email" | "general") =>
        axiosInstance.post<WritingResult>("/api/english/writing", { text, kind }).then((r) => r.data),
    placement: () => axiosInstance.get<{ questions: PlacementQuestion[] }>("/api/english/placement").then((r) => r.data),
    submitPlacement: (answers: number[]) => axiosInstance.post<PlacementResult>("/api/english/placement", { answers }).then((r) => r.data),
    setLevel: (level: string) => axiosInstance.put("/api/english/level", { level }).then((r) => r.data),
    scenarios: () => axiosInstance.get<Scenario[]>("/api/english/speaking/scenarios").then((r) => r.data),
    speakingHistory: () => axiosInstance.get<(Omit<SpeakingSession, "messages" | "feedback" | "maxTurns"> & { scores: SpeakingFeedback["scores"] | null })[]>("/api/english/speaking").then((r) => r.data),
    startSpeaking: (scenario: string, level?: string) =>
        axiosInstance.post<SpeakingSession>("/api/english/speaking", { scenario, level }).then((r) => r.data),
    speaking: (id: string) => axiosInstance.get<SpeakingSession>(`/api/english/speaking/${id}`).then((r) => r.data),
    turn: (id: string, text: string) =>
        axiosInstance.post<SpeakingSession & { reply: string; correction: Correction | null; hint: string | null }>(`/api/english/speaking/${id}/turn`, { text }).then((r) => r.data),
    finish: (id: string) => axiosInstance.post<SpeakingSession>(`/api/english/speaking/${id}/finish`).then((r) => r.data),
}

// ---------------------------------------------------------------------------
// Study habits
// ---------------------------------------------------------------------------

export type StudyStatus = {
    today: string; timezone: string; dailyGoal: number; pointsToday: number; goalMet: boolean
    streak: number; longestStreak: number; activeToday: boolean; history: { day: string; points: number }[]
}
export type PlanItem = { key: string; title: string; detail: string; count?: number; done: boolean; href: string }
export type TodayData = {
    status: StudyStatus; level: string | null; needsPlacement: boolean
    cards: { due: number; new: number }; questions: { due: number }
    lessons: { reading: { id: string; title: string; level: string } | null; listening: { id: string; title: string; level: string } | null }
    scenario: { id: string; title: string; description: string }
    plan: PlanItem[]
}
export type StudySettings = { dailyGoal: number; timezone: string; reminderEmails: boolean; englishLevel: string | null; canEmail: boolean }

export const studyApi = {
    today: () => axiosInstance.get<TodayData>("/api/study/today").then((r) => r.data),
    streak: () => axiosInstance.get<StudyStatus>("/api/study/streak").then((r) => r.data),
    aiLimits: () => axiosInstance.get<AiLimits>("/api/study/ai-limits").then((r) => r.data),
    settings: () => axiosInstance.get<StudySettings>("/api/study/settings").then((r) => r.data),
    updateSettings: (body: Partial<Pick<StudySettings, "dailyGoal" | "timezone" | "reminderEmails">>) =>
        axiosInstance.patch<StudySettings>("/api/study/settings", body).then((r) => r.data),
}

// ---------------------------------------------------------------------------
// Question reports and mock exams
// ---------------------------------------------------------------------------

export type ReportReason = "wrong_answer" | "unclear" | "typo" | "other"
export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
    { value: "wrong_answer", label: "The answer key is wrong" },
    { value: "unclear", label: "The question is unclear" },
    { value: "typo", label: "Typo or formatting problem" },
    { value: "other", label: "Something else" },
]
export type QuestionReport = {
    id: string; examId: string; examTitle: string; reason: ReportReason; message: string | null
    status: "open" | "resolved" | "dismissed"; createdAt: string; resolvedAt: string | null; reporter: string
    question: { id: string; questionText: string; options: string[]; correctAnswer: number; type: string; explanation: string | null }
}

export const reportsApi = {
    report: (questionId: string, reason: ReportReason, message?: string) =>
        axiosInstance.post(`/api/exam/question/${questionId}/report`, { reason, message }).then((r) => r.data),
    list: (params: { examId?: string; status?: string } = {}) =>
        axiosInstance.get<{ openCount: number; reports: QuestionReport[] }>("/api/exam/reports", { params }).then((r) => r.data),
    update: (id: string, status: QuestionReport["status"]) =>
        axiosInstance.patch(`/api/exam/reports/${id}`, { status }).then((r) => r.data),
}

export type BlueprintTopic = { topic: string; available: number; code: number; attempts: number; correct: number; accuracy: number | null }

export const mockApi = {
    topics: (examIds: string[]) =>
        axiosInstance.post<{ exams: { id: string; title: string; questions: number }[]; totalQuestions: number; topics: BlueprintTopic[] }>("/api/exam/mock/topics", { examIds }).then((r) => r.data),
    create: (body: { title?: string; examIds: string[]; blueprint: { topic: string; count: number }[]; timerMinutes?: number; shuffle?: boolean }) =>
        axiosInstance.post<{ examId: string; questions: number; shortfall: { topic: string; requested: number; available: number }[] }>("/api/exam/mock", body).then((r) => r.data),
}

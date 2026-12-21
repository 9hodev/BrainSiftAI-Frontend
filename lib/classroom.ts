import axiosInstance from "@/lib/axios"

/* Client for /api/classroom. */

export type PublicUser = { id: number; username: string; profileUrl: string | null }

export type AssignmentStatus = {
    status: "not_started" | "missing" | "done" | "late"
    attempts: number
    bestScore: number | null
    latestScore: number | null
    firstCompletedAt: string | null
}

export type ClassroomSummaryTeaching = {
    id: string; name: string; description: string | null; joinCode: string; createdAt: string
    members: number; assignments: number
}

export type ClassroomSummaryEnrolled = {
    id: string; name: string; description: string | null; teacher: PublicUser; joinedAt: string
    members: number; assignments: number
}

export type ClassroomAssignment = {
    id: string
    dueAt: string | null
    createdAt: string
    exam: { id: string; title: string; tags: string[]; timerMinutes: number; questions: number }
    mine?: AssignmentStatus
    progress?: { done: number; total: number; averageBest: number | null }
}

export type ClassroomDetail = {
    id: string
    name: string
    description: string | null
    role: "owner" | "student"
    teacher: PublicUser
    createdAt: string
    memberCount: number
    joinCode?: string
    members?: (PublicUser & { joinedAt: string })[]
    assignments: ClassroomAssignment[]
}

export type AssignmentResults = {
    assignment: { id: string; dueAt: string | null; createdAt: string }
    classroom: { id: string; name: string }
    exam: { id: string; title: string; questions: number }
    summary: { students: number; done: number; late: number; missing: number; averageBest: number | null }
    students: (AssignmentStatus & { user: PublicUser })[]
    questions: {
        id: string; number: number; questionText: string; options: string[]; correctAnswer: number; topic: string | null
        responses: number; correct: number; correctRate: number | null; optionCounts: number[]
    }[]
    topics: { topic: string; correct: number; responses: number; correctRate: number | null }[]
}

const base = "/api/classroom"

export const classroomApi = {
    list: () => axiosInstance.get<{ teaching: ClassroomSummaryTeaching[]; enrolled: ClassroomSummaryEnrolled[] }>(base).then((r) => r.data),
    create: (name: string, description?: string) => axiosInstance.post<{ id: string }>(base, { name, description }).then((r) => r.data),
    join: (code: string) => axiosInstance.post<{ id: string; name: string; alreadyMember: boolean }>(`${base}/join`, { code }).then((r) => r.data),
    get: (id: string) => axiosInstance.get<ClassroomDetail>(`${base}/${id}`).then((r) => r.data),
    update: (id: string, data: { name?: string; description?: string | null }) => axiosInstance.patch(`${base}/${id}`, data).then((r) => r.data),
    remove: (id: string) => axiosInstance.delete(`${base}/${id}`).then((r) => r.data),
    leave: (id: string) => axiosInstance.post(`${base}/${id}/leave`).then((r) => r.data),
    newCode: (id: string) => axiosInstance.post<{ joinCode: string }>(`${base}/${id}/join-code`).then((r) => r.data),
    removeMember: (id: string, userId: number) => axiosInstance.delete(`${base}/${id}/members/${userId}`).then((r) => r.data),
    assign: (id: string, examId: string, dueAt: string | null) => axiosInstance.post(`${base}/${id}/assignments`, { examId, dueAt }).then((r) => r.data),
    unassign: (id: string, assignmentId: string) => axiosInstance.delete(`${base}/${id}/assignments/${assignmentId}`).then((r) => r.data),
    results: (id: string, assignmentId: string) =>
        axiosInstance.get<AssignmentResults>(`${base}/${id}/assignments/${assignmentId}/results`).then((r) => r.data),
    teachingForExam: (examId: string) =>
        axiosInstance.get<{ id: string; name: string; assigned: boolean }[]>(`${base}/teaching/for-exam/${examId}`).then((r) => r.data),
}

export function apiError(err: any, fallback: string): string {
    const data = err?.response?.data
    return (Array.isArray(data?.error_message) ? data.error_message[0] : data?.message) || fallback
}

export const STATUS_LABEL: Record<AssignmentStatus["status"], { label: string; className: string }> = {
    not_started: { label: "Not started", className: "bg-muted text-muted-foreground" },
    missing: { label: "Missing", className: "bg-red-400/15 text-red-400" },
    done: { label: "Done", className: "bg-emerald-400/15 text-emerald-400" },
    late: { label: "Late", className: "bg-amber-400/15 text-amber-300" },
}

export function formatDue(iso: string | null): string {
    if (!iso) return "No due date"
    return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
}

export function inviteLink(code: string) {
    return `${typeof window !== "undefined" ? window.location.origin : ""}/classrooms/join?code=${code}`
}

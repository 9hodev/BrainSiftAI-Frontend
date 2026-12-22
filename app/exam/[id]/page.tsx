"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { ArrowLeft, ArrowRight, CheckCircle, GraduationCap, Loader2, Timer } from "lucide-react"
import NavbarWrapper from "@/components/navbar-wrapper"
import Footer from "@/components/footer"
import { useAuth } from "@/components/auth-context"
import { useRouter } from "next/navigation"
import axiosInstance from "@/lib/axios"
import { AnimatePresence, motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { OptionTiles, ExplanationBox } from "@/components/answer-feedback"
import { ReportQuestionButton } from "@/components/exam-owner-tools"
import { learnApi, relativeTime, type CheckResult } from "@/lib/learn"
import { RichText } from "@/components/rich-text"
import { CodeQuestion, ServerTestSummary, type PublicCodeSpec, type ServerTestResult } from "@/components/code-question"
import { outputForGrading, runAll } from "@/lib/code-runner"
import Summary from "@/components/summary"
import LoadingScreen from "@/components/loading-screen"

type Props = {
    params: Promise<{ id: string }>
}

export default function TakeExam({ params }: Props) {
    const [examId, setExamId] = useState<string | null>(null)
    const [currentQuestion, setCurrentQuestion] = useState(0)
    const [answers, setAnswers] = useState<Record<string, number>>({})
    const [isSubmitted, setIsSubmitted] = useState(false)
    const [showSummary, setShowSummary] = useState(true)
    const [timer, setTimer] = useState(-1)
    const [examData, setExamData] = useState<{
        title?: string;
        summary?: [];
        questions: {
            id: string;
            questionText: string;
            options: string[];
            correctAnswer?: number;
            type?: string;
            codeSpec?: PublicCodeSpec;
        }[]
    }>({ questions: [] });
    // Coding questions: the learner's code per question (starts from the starter code).
    const [codeAnswers, setCodeAnswers] = useState<Record<string, string>>({})
    const [runningTests, setRunningTests] = useState<string | null>(null)
    const [loadingScreen,setLoadingScreen] = useState(true);
    const [showAnswerKey, setShowAnswerKey] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    // Latest submit function, so the timer effect submits the current answers.
    const submitRef = useRef<() => void>(() => {})
    // Practice mode: untimed, each answer is checked immediately with its explanation.
    const [mode, setMode] = useState<"exam" | "practice">("exam")
    const [feedback, setFeedback] = useState<Record<string, CheckResult>>({})
    const [checkingId, setCheckingId] = useState<string | null>(null)
    const [studyState, setStudyState] = useState<"idle" | "busy" | "done">("idle")
    const answerRef = useRef<(index: number) => void>(() => {})
    const [examResult, setExamResult] = useState<{
        examId: string;
        examTitle: string;
        score: number;
        correctAnswers: number;
        totalQuestions: number;
        percentage: number;
        solutions: {
            questionId: string;
            correctAnswer: number;
            explanation?: string;
            tests?: ServerTestResult[];
        }[];
    } | null>(null)

    const { isAuthenticated, isLoading, getToken } = useAuth()
    const router = useRouter()

    useEffect(() => {
        params.then(({ id }) => {
            const examIdFromUrl = window.location.pathname.split("/exam/")[1];
            setExamId(examIdFromUrl || id);
        });
    }, [params])
    useEffect(() => {
        if (examId) {
            axiosInstance
                .get(`/api/exam/${examId}`)
                .then((response: any) => {
                    setExamData(response.data);
                    setTimer(response.data.timer_minute*60);
                })
                .catch(() => {
                    router.push("/explore");
                }).finally(()=>{
                    setLoadingScreen(false);
                })
        }
    }, [examId]);
    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            // Store current URL for redirect after login
            const currentPath = window.location.pathname
            router.push(`/login?redirect=${encodeURIComponent(currentPath)}`)
        }
    }, [isAuthenticated, isLoading, router])
    useEffect(() => {
        if (!showSummary && mode === "exam" && timer > 0) {
            const interval = setInterval(() => {
                setTimer((prev) => prev - 1)
            }, 1000)
            return () => clearInterval(interval)
        } else if (timer === 0 && mode === "exam") {
            // Time is up: submit what has been answered (unanswered count as wrong).
            submitRef.current()
        }
    }, [showSummary, timer, mode])

    // Keyboard: A–H or 1–8 picks an option, ←/→ moves between questions.
    useEffect(() => {
        if (showSummary || isSubmitted || !examData?.questions?.length) return
        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement
            if (target?.closest("input, textarea, [contenteditable=true]")) return
            const q = examData.questions[currentQuestion]
            if (!q) return
            const key = e.key.toLowerCase()
            let index = -1
            if (/^[1-8]$/.test(key)) index = Number(key) - 1
            else if (/^[a-h]$/.test(key)) index = key.charCodeAt(0) - 97
            const isCode = q.type === "code"
            const answered = isCode ? codeAnswers[q.id] !== undefined : answers[q.id] !== undefined
            if (!isCode && index >= 0 && index < q.options.length) {
                answerRef.current(index)
            } else if (e.key === "ArrowRight" && answered && currentQuestion < examData.questions.length - 1) {
                setCurrentQuestion((c) => c + 1)
            } else if (e.key === "ArrowLeft" && currentQuestion > 0) {
                setCurrentQuestion((c) => c - 1)
            }
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [showSummary, isSubmitted, examData, currentQuestion, answers, codeAnswers])

    if (isLoading || !isAuthenticated || !examId || !examData) {
        return null
    }

    type ExamQuestion = (typeof examData.questions)[number]
    const isCodeQ = (q: ExamQuestion) => q.type === "code" && !!q.codeSpec
    const codeOf = (q: ExamQuestion) => codeAnswers[q.id] ?? q.codeSpec?.starterCode ?? ""
    /** A coding question counts as answered once the learner changed the starter code. */
    const isAnswered = (q: ExamQuestion) => isCodeQ(q)
        ? (codeAnswers[q.id] ?? "").trim() !== "" && codeAnswers[q.id] !== (q.codeSpec?.starterCode ?? "")
        : answers[q.id] !== undefined

    const handleAnswerChange = (value: string) => {
        const answerIndex = Number.parseInt(value.split("-")[1])
        const currentQuestionId = examData.questions[currentQuestion]?.id
        if (currentQuestionId) {
            setAnswers({
                ...answers,
                [currentQuestionId]: answerIndex,
            })
        }
    }

    const nextQuestion = () => {
        if (currentQuestion < examData.questions.length - 1) {
            setCurrentQuestion(currentQuestion + 1)
        }
    }

    const prevQuestion = () => {
        if (currentQuestion > 0) {
            setCurrentQuestion(currentQuestion - 1)
        }
    }

    const submitExam = async () => {
        if (!examId || isSubmitting || isSubmitted) return;
        setIsSubmitting(true);

        // Multiple choice: the picked index.
        const formattedAnswers: { questionId: string; answer?: number; code?: string; outputs?: string[] }[] =
            Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer }));

        // Coding: run the code on every test input here; the server compares the outputs.
        const codeQuestions = examData.questions.filter(isCodeQ)
        for (let i = 0; i < codeQuestions.length; i++) {
            const q = codeQuestions[i]
            const code = codeOf(q)
            setRunningTests(`Running your code on the tests (${i + 1}/${codeQuestions.length})…`)
            const runs = code.trim() ? await runAll(q.codeSpec!.language, code, q.codeSpec!.tests.map((t) => t.input)) : []
            formattedAnswers.push({ questionId: q.id, code, outputs: runs.map(outputForGrading) })
        }
        setRunningTests(null)

        try {
            const response = await axiosInstance.post(
                `/api/exam/submit`,
                {
                    examId,
                    answers: formattedAnswers
                }
            );

            setExamResult(response.data);
            setIsSubmitted(true);
        } catch (error) {
            console.error('Error submitting exam:', error);
            // Fallback to old scoring method if API fails
            setIsSubmitted(true);
        } finally {
            setIsSubmitting(false);
        }
    }
    submitRef.current = submitExam

    const practicePick = async (index: number) => {
        const q = examData.questions[currentQuestion]
        if (!q || feedback[q.id] || checkingId) return
        setAnswers((prev) => ({ ...prev, [q.id]: index }))
        setCheckingId(q.id)
        try {
            const result = await learnApi.check(q.id, index)
            setFeedback((prev) => ({ ...prev, [q.id]: result }))
        } catch {
            setAnswers((prev) => { const next = { ...prev }; delete next[q.id]; return next })
        } finally {
            setCheckingId(null)
        }
    }

    const practiceCheckCode = async (outputs: string[]) => {
        const q = examData.questions[currentQuestion]
        if (!q) return
        try {
            const result = await learnApi.checkCode(q.id, outputs)
            setFeedback((prev) => ({ ...prev, [q.id]: result }))
        } catch {
            // keep the editor as it is; the learner can try again
        }
    }

    // Practice results come from the checks already made; nothing is submitted.
    const finishPractice = () => {
        const results = Object.values(feedback)
        const correct = results.filter((r) => r.isCorrect).length
        const total = examData.questions.length
        setExamResult({
            examId: examId!,
            examTitle: examData.title || "",
            score: Math.round((correct / total) * 100),
            correctAnswers: correct,
            totalQuestions: total,
            percentage: Math.round((correct / total) * 100),
            solutions: results.map((r) => ({ questionId: r.questionId, correctAnswer: r.correctAnswer, explanation: r.explanation ?? undefined, tests: r.tests })),
        })
        setIsSubmitted(true)
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    }

    const studyThisExam = async () => {
        setStudyState("busy")
        try {
            await learnApi.studyExam(examId!)
            setStudyState("done")
        } catch {
            setStudyState("idle")
        }
    }

    answerRef.current = (index: number) => {
        if (mode === "practice") practicePick(index)
        else handleAnswerChange(`option-${index}`)
    }

    const start = (nextMode: "exam" | "practice") => {
        setMode(nextMode)
        setShowSummary(false)
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    }

    const calculateScore = () => {
        // If API result, use it
        if (examResult) {
            return {
                correct: examResult.correctAnswers,
                total: examResult.totalQuestions,
                percentage: examResult.percentage,
            };
        }

        // Fallback to old method for backward compatibility
        let correctCount = 0
        examData.questions.forEach((question, index) => {
            const userAnswer = answers[question.id];
            if (userAnswer !== undefined && userAnswer === question.correctAnswer) {
                correctCount++
            }
        })
        return {
            correct: correctCount,
            total: examData.questions.length,
            percentage: Math.round((correctCount / examData.questions.length) * 100),
        }
    }

    const score = calculateScore()
    const progress = ((currentQuestion + 1) / examData.questions.length) * 100
    const currentQuestionData = examData.questions[currentQuestion]
    const currentQuestionId = currentQuestionData?.id
    // Coding questions may be skipped (they score by tests passed); MCQ must be answered.
    const hasAnsweredCurrent = currentQuestionData ? (isCodeQ(currentQuestionData) || isAnswered(currentQuestionData)) : false
    const allQuestionsAnswered = examData.questions.every((q) => isCodeQ(q) || answers[q.id] !== undefined)

    if (loadingScreen) return <LoadingScreen/>

    if (isSubmitted) {
        return (
            <div className="flex flex-col min-h-screen">
                <NavbarWrapper />

                <main className="flex-1 container mx-auto max-w-4xl px-4 md:px-6 pb-8 pt-28">
                    <Card className="max-w-2xl mx-auto">
                        <CardHeader className="text-center">
                            <CardTitle className="text-2xl">Exam Completed!</CardTitle>
                            <CardDescription>You've completed the {examResult?.examTitle || examData.title} exam</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex flex-col items-center justify-center py-6">
                                <div className="relative w-32 h-32 mb-4">
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <span className="text-3xl font-bold">{score.percentage}%</span>
                                    </div>
                                    <svg className="w-full h-full" viewBox="0 0 100 100">
                                        <circle
                                            className="text-muted-foreground/20"
                                            strokeWidth="10"
                                            stroke="currentColor"
                                            fill="transparent"
                                            r="40"
                                            cx="50"
                                            cy="50"
                                        />
                                        <circle
                                            className="text-primary"
                                            strokeWidth="10"
                                            strokeDasharray={251.2}
                                            strokeDashoffset={251.2 - (251.2 * score.percentage) / 100}
                                            strokeLinecap="round"
                                            stroke="currentColor"
                                            fill="transparent"
                                            r="40"
                                            cx="50"
                                            cy="50"
                                        />
                                    </svg>
                                </div>
                                <p className="text-lg font-medium">
                                    You got {score.correct} out of {score.total} questions correct
                                </p>
                            </div>

                            <div className="space-y-2">
                                <h3 className="font-medium">Performance Summary</h3>
                                <div className="bg-muted p-4 rounded-lg">
                                    <p>
                                        {score.percentage >= 80
                                            ? "Excellent work! You have a strong understanding of the material."
                                            : score.percentage >= 60
                                                ? "Good job! You have a solid grasp of most concepts."
                                                : "You might want to review the material again to strengthen your understanding."}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-col sm:flex-row gap-4 flex-wrap">
                            <Button variant="outline" className="w-full" onClick={() => setShowSummary(!showSummary)}>
                                {showSummary ? "Hide Content Summary" : "View Content Summary"}
                            </Button>
                            <Button variant="outline" className="w-full" onClick={() => setShowAnswerKey(!showAnswerKey)}>
                                {showAnswerKey ? "Hide Answers" : "View Answers"}
                            </Button>
                            <Button className="w-full" asChild>
                                <a href="/dashboard">Return to Dashboard</a>
                            </Button>
                            <Button variant="outline" className="w-full" onClick={studyThisExam} disabled={studyState !== "idle"}>
                                <GraduationCap /> {studyState === "done" ? "Added to your study hub" : studyState === "busy" ? "Adding…" : "Study this exam with spaced repetition"}
                            </Button>
                            {studyState === "done" && (
                                <Button variant="ghost" className="w-full" asChild>
                                    <a href="/learn">Open study hub <ArrowRight /></a>
                                </Button>
                            )}
                        </CardFooter>
                    </Card>

                    {showSummary && (
                        <Card className="max-w-2xl mx-auto mt-8">
                            <CardHeader>
                                <CardTitle>Content Summary</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <Summary content={examData.summary || []}></Summary>
                            </CardContent>
                        </Card>
                    )}

                    {showAnswerKey && (
                        <Card className="max-w-2xl mx-auto mt-8">
                            <CardHeader>
                                <CardTitle>Answer Key</CardTitle>
                                <CardDescription>See correct answers and your responses</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-6">
                                    {examData.questions.map((question, qIndex) => {
                                        // Get correct answer from API result or fallback to question data
                                        const solution = examResult?.solutions.find(s => s.questionId === question.id);
                                        const correctAnswer = solution?.correctAnswer ?? question.correctAnswer;
                                        const userSelected = answers[question.id];

                                        if (isCodeQ(question)) {
                                            return (
                                                <div key={qIndex} className="space-y-3 rounded-lg border p-4">
                                                    <div className="flex gap-2 font-medium"><span>{qIndex + 1}.</span><RichText text={question.questionText} /></div>
                                                    {question.id && <ReportQuestionButton questionId={question.id} />}
                                                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Your code</p>
                                                    <RichText text={"```" + question.codeSpec!.language + "\n" + codeOf(question) + "\n```"} compact />
                                                    {solution?.tests ? (
                                                        <>
                                                            <ServerTestSummary
                                                                passed={solution.tests.filter((t) => t.passed).length}
                                                                total={solution.tests.length}
                                                                tests={solution.tests}
                                                                explanation={solution.explanation ?? null}
                                                            />
                                                            <div className="space-y-2">
                                                                {solution.tests.filter((t) => !t.passed && t.expected !== undefined).slice(0, 3).map((t, i) => (
                                                                    <div key={i} className="grid gap-2 rounded-xl border border-red-400/30 p-3 text-xs sm:grid-cols-3">
                                                                        <div><p className="mb-1 text-muted-foreground">Input</p><pre className="whitespace-pre-wrap rounded bg-black/40 p-2 font-mono">{t.input}</pre></div>
                                                                        <div><p className="mb-1 text-muted-foreground">Expected</p><pre className="whitespace-pre-wrap rounded bg-black/40 p-2 font-mono">{t.expected}</pre></div>
                                                                        <div><p className="mb-1 text-muted-foreground">Your output</p><pre className="whitespace-pre-wrap rounded bg-black/40 p-2 font-mono text-red-300">{t.output ?? "(no output)"}</pre></div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <p className="text-sm text-muted-foreground">Not checked.</p>
                                                    )}
                                                </div>
                                            )
                                        }

                                        return (
                                            <div key={qIndex} className="border rounded-lg p-4">
                                                <div className="mb-2 flex gap-2 font-medium"><span>{qIndex + 1}.</span><RichText text={question.questionText} /></div>
                                                {question.id && <ReportQuestionButton questionId={question.id} className="mb-2" />}
                                                <div className="space-y-2">
                                                    {question.options.map((option, oIndex) => {
                                                        const isCorrect = oIndex === correctAnswer;
                                                        const isUserSelected = userSelected === oIndex;

                                                        let bgColor = "";
                                                        if (isCorrect) {
                                                            bgColor = "bg-green-100 dark:bg-green-900/30";
                                                        } else if (isUserSelected) {
                                                            bgColor = "bg-red-100 dark:bg-red-900/30";
                                                        }

                                                        return (
                                                            <div
                                                                key={oIndex}
                                                                className={`flex items-center p-2 rounded-md ${bgColor}`}
                                                            >
                                                                <div className="w-6 h-6 flex items-center justify-center mr-2">
                                                                    {isCorrect && (
                                                                        <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                                                                    )}
                                                                    {isUserSelected && !isCorrect && (
                                                                        <span className="h-5 w-5 text-red-600 dark:text-red-400 font-bold">✕</span>
                                                                    )}
                                                                </div>
                                                                <span className="flex-1">
                                                                    <RichText text={option} compact />
                                                                    {isCorrect && " (Correct Answer)"}
                                                                    {isUserSelected && !isCorrect && " (Your Answer)"}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                {solution?.explanation && (
                                                    <div className="mt-3 rounded-md bg-muted p-3 text-sm">
                                                        <span className="font-medium">Explanation: </span>
                                                        {solution.explanation}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </main>

                <Footer />
            </div>
        )
    }

    return (
        <div className="flex flex-col min-h-screen">
            <NavbarWrapper />

            <main className="flex-1 container mx-auto max-w-4xl px-4 md:px-6 pb-8 pt-28">
                <div className="mb-8">
                    <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{examData.title}</h1>
                    {!showSummary && (
                        <>
                            <div className="mt-4 flex items-center justify-between">
                                <p className="text-sm text-muted-foreground">
                                    Question <span className="font-semibold text-foreground">{currentQuestion + 1}</span> of {examData.questions.length}
                                </p>
                                {mode === "practice" ? (
                                    <div className="flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-sm font-medium text-emerald-400">
                                        <GraduationCap className="h-4 w-4" /> Practice · {Object.values(feedback).filter((f) => f.isCorrect).length}/{Object.keys(feedback).length} correct
                                    </div>
                                ) : (
                                <div className={cn(
                                    "flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium tabular-nums",
                                    timer <= 60 ? "border-red-400/50 bg-red-400/10 text-red-400 animate-pulse" : "border-border/70 glass"
                                )}>
                                    <Timer className="h-4 w-4" />
                                    {`${Math.floor(timer / 60).toString().padStart(2, "0")}:${(timer % 60).toString().padStart(2, "0")}`}
                                </div>
                                )}
                            </div>
                            <Progress value={progress} className="mt-3" />
                            <div className="mt-4 flex flex-wrap gap-1.5">
                                {examData.questions.map((q, i) => (
                                    <button
                                        key={q.id}
                                        onClick={() => setCurrentQuestion(i)}
                                        aria-label={`Go to question ${i + 1}`}
                                        className={cn(
                                            "h-7 w-7 rounded-lg text-xs font-medium transition-all",
                                            i === currentQuestion ? "bg-brand-gradient text-white scale-110"
                                                : isAnswered(q) ? "bg-accent text-accent-foreground"
                                                : "border border-border/70 text-muted-foreground hover:border-primary/60"
                                        )}
                                    >
                                        {i + 1}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {showSummary && (
                    <Card className="mb-8">
                        <CardHeader>
                            <CardTitle>Content Summary</CardTitle>
                            <CardDescription>Review this summary before taking the exam</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Summary content={examData.summary || []}></Summary>
                            <div className="mt-6 grid gap-3 sm:grid-cols-2">
                                <button onClick={() => start("exam")} className="group rounded-2xl border border-primary/40 bg-primary/10 p-4 text-left transition hover:-translate-y-0.5 hover:border-primary">
                                    <p className="flex items-center gap-2 font-semibold"><Timer className="h-4 w-4 text-primary" /> Exam mode</p>
                                    <p className="mt-1 text-sm text-muted-foreground">Timed. See your score and answers at the end.</p>
                                </button>
                                <button onClick={() => start("practice")} className="group rounded-2xl border border-border/70 bg-background/30 p-4 text-left transition hover:-translate-y-0.5 hover:border-emerald-400/60">
                                    <p className="flex items-center gap-2 font-semibold"><GraduationCap className="h-4 w-4 text-emerald-400" /> Practice mode</p>
                                    <p className="mt-1 text-sm text-muted-foreground">No timer. Instant feedback and an explanation after each answer.</p>
                                </button>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {showSummary ? null :
                    <Card className="overflow-hidden">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={currentQuestion}
                                initial={{ opacity: 0, x: 24 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -24 }}
                                transition={{ duration: 0.22, ease: "easeOut" }}
                                className="space-y-6"
                            >
                                <CardHeader>
                                    <CardTitle className="text-xl leading-snug md:text-2xl"><RichText text={currentQuestionData.questionText} /></CardTitle>
                                </CardHeader>
                                <CardContent>
                                    {isCodeQ(currentQuestionData) ? (
                                        <CodeQuestion
                                            spec={currentQuestionData.codeSpec!}
                                            code={codeOf(currentQuestionData)}
                                            onCodeChange={(code) => setCodeAnswers((prev) => ({ ...prev, [currentQuestionData.id]: code }))}
                                            disabled={isSubmitting}
                                            practice={mode === "practice" ? {
                                                onCheck: practiceCheckCode,
                                                result: feedback[currentQuestionData.id] && feedback[currentQuestionData.id].tests
                                                    ? {
                                                        passed: feedback[currentQuestionData.id].passed ?? 0,
                                                        total: feedback[currentQuestionData.id].total ?? 0,
                                                        tests: feedback[currentQuestionData.id].tests!,
                                                        explanation: feedback[currentQuestionData.id].explanation,
                                                    }
                                                    : null,
                                            } : undefined}
                                        />
                                    ) : mode === "practice" ? (
                                        <>
                                            <OptionTiles
                                                options={currentQuestionData.options}
                                                selected={currentQuestionId ? answers[currentQuestionId] : undefined}
                                                correctAnswer={currentQuestionId ? feedback[currentQuestionId]?.correctAnswer : undefined}
                                                disabled={!!(currentQuestionId && feedback[currentQuestionId]) || checkingId !== null}
                                                onSelect={practicePick}
                                            />
                                            {currentQuestionId && feedback[currentQuestionId] && (
                                                <ExplanationBox
                                                    isCorrect={feedback[currentQuestionId].isCorrect}
                                                    explanation={feedback[currentQuestionId].explanation}
                                                    footer={<span className="flex flex-wrap items-center gap-3">Added to your review queue · next review {relativeTime(feedback[currentQuestionId].nextReviewAt)} <ReportQuestionButton questionId={currentQuestionId} /></span>}
                                                />
                                            )}
                                        </>
                                    ) : (
                                    <div role="radiogroup" className="space-y-3">
                                        {currentQuestionData.options.map((option, i) => {
                                            const selected = currentQuestionId !== undefined && answers[currentQuestionId] === i
                                            return (
                                                <button
                                                    key={i}
                                                    role="radio"
                                                    aria-checked={selected}
                                                    onClick={() => handleAnswerChange(`option-${i}`)}
                                                    className={cn(
                                                        "group flex w-full items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-all",
                                                        selected
                                                            ? "border-primary bg-primary/10 shadow-[0_0_0_1px_hsl(262_83%_68%/0.4)]"
                                                            : "border-border/70 bg-background/30 hover:-translate-y-0.5 hover:border-primary/50"
                                                    )}
                                                >
                                                    <span className={cn(
                                                        "grid h-8 w-8 shrink-0 place-items-center rounded-xl text-sm font-semibold transition-colors",
                                                        selected ? "bg-brand-gradient text-white" : "bg-muted text-muted-foreground group-hover:text-foreground"
                                                    )}>
                                                        {String.fromCharCode(65 + i)}
                                                    </span>
                                                    <span className="min-w-0 flex-1"><RichText text={option} compact /></span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                    )}
                                    {!isCodeQ(currentQuestionData) && <p className="mt-4 hidden text-xs text-muted-foreground md:block">
                                        Tip: press <kbd className="rounded border border-border px-1">A</kbd>–<kbd className="rounded border border-border px-1">D</kbd> to answer, <kbd className="rounded border border-border px-1">←</kbd> <kbd className="rounded border border-border px-1">→</kbd> to move.
                                    </p>}
                                </CardContent>
                            </motion.div>
                        </AnimatePresence>
                        <CardFooter className="flex justify-between">
                            <Button variant="outline" onClick={prevQuestion} disabled={currentQuestion === 0}>
                                <ArrowLeft className="mr-2 h-4 w-4" /> Previous
                            </Button>

                            {currentQuestion === examData.questions.length - 1 && mode === "practice" ? (
                                <Button onClick={finishPractice} disabled={!currentQuestionData || (!isCodeQ(currentQuestionData) && !feedback[currentQuestionData.id])}>
                                    <CheckCircle className="mr-2 h-4 w-4" /> Finish practice
                                </Button>
                            ) : currentQuestion === examData.questions.length - 1 ? (
                                <Button onClick={submitExam} disabled={!allQuestionsAnswered || isSubmitting}>
                                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />} Submit Exam
                                </Button>
                            ) : (
                                <Button onClick={nextQuestion} disabled={!hasAnsweredCurrent}>
                                    Next <ArrowRight className="ml-2 h-4 w-4" />
                                </Button>
                            )}
                        </CardFooter>
                    </Card>
                }
                {runningTests && (
                    <div className="mt-4 flex items-center justify-center gap-2 text-sm text-primary"><Loader2 className="h-4 w-4 animate-spin" /> {runningTests}</div>
                )}
                {!allQuestionsAnswered && !showSummary && mode === "exam" && (
                    <div className="mt-4 text-sm text-muted-foreground text-center">Answer all questions to submit the exam</div>
                )}
            </main>

            <Footer />
        </div>
    )
}


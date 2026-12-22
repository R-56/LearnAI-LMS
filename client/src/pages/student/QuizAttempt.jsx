import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
} from 'lucide-react'
import api from '../../services/api'

export default function QuizAttempt() {
  const { quizId } = useParams()
  const navigate = useNavigate()

  const [attempt, setAttempt] = useState(null)
  const [answers, setAnswers] = useState({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [saveStatus, setSaveStatus] = useState('saved')

  const submittedRef = useRef(false)
  const startPromiseRef = useRef(null)
  const saveTimers = useRef(new Map())
  const pendingValues = useRef(new Map())
  const pendingSaves = useRef(new Map())

  // Start or resume an existing quiz attempt
  useEffect(() => {
    let active = true

    if (!startPromiseRef.current || startPromiseRef.current.quizId !== quizId) {
      startPromiseRef.current = {
        quizId,
        promise: api.post(`/quiz-attempts/${quizId}/start`),
      }
    }

    const requestPromise = startPromiseRef.current.promise

    async function startAttempt() {
      try {
        setLoading(true)
        setError('')

        const response = await requestPromise

        if (!response.data.success) {
          throw new Error(response.data.message || 'Unable to start quiz.')
        }

        if (active) {
          const data = response.data.data

          setAttempt(data)

          setAnswers(
            Object.fromEntries(
              (data.answers || [])
                .filter(
                  (answer) =>
                    answer.selectedOptionId !== null &&
                    answer.selectedOptionId !== undefined
                )
                .map((answer) => [
                  answer.questionId,
                  answer.selectedOptionId,
                ])
            )
          )

          setSecondsLeft(
            Math.max(
              0,
              Math.floor(
                (new Date(data.expiresAt).getTime() - Date.now()) / 1000
              )
            )
          )
        }
      } catch (err) {
        if (active) {
          const data = err.response?.data?.data

          // Resume an active attempt if API returns HTTP 409
          if (err.response?.status === 409 && data?.questions) {
            setAttempt(data)

            setAnswers(
              Object.fromEntries(
                (data.answers || []).map((answer) => [
                  answer.questionId,
                  answer.selectedOptionId,
                ])
              )
            )

            setSecondsLeft(
              Math.max(
                0,
                Math.floor(
                  (new Date(data.expiresAt).getTime() - Date.now()) / 1000
                )
              )
            )
          } else {
            setError(
              err.response?.data?.message ||
                err.message ||
                'Unable to start this assessment.'
            )
          }
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    startAttempt()

    return () => {
      active = false
    }
  }, [quizId])

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      saveTimers.current.forEach((timer) => window.clearTimeout(timer))
      saveTimers.current.clear()
    }
  }, [])

  // Save the latest answer for one question
  const saveAnswerNow = useCallback(
    (questionId) => {
      const selectedOptionId = pendingValues.current.get(questionId)

      if (selectedOptionId === undefined || !attempt?.attemptId) {
        return Promise.resolve()
      }

      const previous =
        pendingSaves.current.get(questionId) || Promise.resolve()

      const request = previous
        .catch(() => {})
        .then(() =>
          api.patch(`/quiz-attempts/${attempt.attemptId}/answer`, {
            questionId,
            selectedOptionId,
          })
        )
        .then(() => {
          if (pendingValues.current.get(questionId) === selectedOptionId) {
            pendingValues.current.delete(questionId)
          }

          if (pendingValues.current.size === 0) {
            setSaveStatus('saved')
          }
        })
        .catch((err) => {
          setSaveStatus('error')
          throw err
        })

      pendingSaves.current.set(questionId, request)

      return request
    },
    [attempt?.attemptId]
  )

  // Debounce answer saving
  const queueAnswerSave = useCallback(
    (questionId, selectedOptionId) => {
      pendingValues.current.set(questionId, selectedOptionId)
      setSaveStatus('saving')

      const existingTimer = saveTimers.current.get(questionId)

      if (existingTimer) {
        window.clearTimeout(existingTimer)
      }

      const timer = window.setTimeout(() => {
        saveTimers.current.delete(questionId)

        saveAnswerNow(questionId).catch((err) => {
          console.error('Autosave failed:', err)
        })
      }, 350)

      saveTimers.current.set(questionId, timer)
    },
    [saveAnswerNow]
  )

  // Save pending answers before submission
  const flushPendingSaves = useCallback(async () => {
    const questionIds = [...pendingValues.current.keys()]

    questionIds.forEach((questionId) => {
      const timer = saveTimers.current.get(questionId)

      if (timer) {
        window.clearTimeout(timer)
      }

      saveTimers.current.delete(questionId)
    })

    await Promise.all(
      questionIds.map((questionId) => saveAnswerNow(questionId))
    )
  }, [saveAnswerNow])

  // Submit quiz
  const submitQuiz = useCallback(async () => {
    if (!attempt || submittedRef.current) return

    submittedRef.current = true
    setSubmitting(true)
    setError('')

    try {
      await flushPendingSaves()

      const formattedAnswers = attempt.questions
        .filter((question) => Object.prototype.hasOwnProperty.call(answers, question.id))
        .map((question) => ({
          questionId: question.id,
          selectedOptionId: answers[question.id] ?? null,
        }))

      const response = await api.post(
        `/quiz-attempts/${attempt.attemptId}/submit`,
        {
          answers: formattedAnswers,
        }
      )

      if (!response.data.success) {
        throw new Error(response.data.message || 'Submission failed.')
      }

      navigate(`/student/quizzes/attempts/${attempt.attemptId}/result`)
    } catch (err) {
      submittedRef.current = false

      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to submit your assessment.'
      )
    } finally {
      setSubmitting(false)
    }
  }, [attempt, answers, navigate, flushPendingSaves])

  // Countdown timer
  useEffect(() => {
    if (!attempt || result || secondsLeft === null) return

    if (secondsLeft <= 0) {
      submitQuiz()
      return
    }

    const timer = window.setTimeout(() => {
      setSecondsLeft((value) => Math.max(0, value - 1))
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [attempt, result, secondsLeft, submitQuiz])

  const formatTime = (totalSeconds) => {
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  // Loading screen
  if (loading) {
    return (
      <div className="flex min-h-96 items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />

          <p className="mt-4 text-sm text-slate-500">
            Starting your assessment...
          </p>
        </div>
      </div>
    )
  }

  // Error screen
  if (error && !attempt && !result) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <AlertCircle className="text-red-600" size={24} />

        <h2 className="mt-3 font-bold text-red-800">
          Unable to start assessment
        </h2>

        <p className="mt-2 text-sm text-red-700">{error}</p>

        <button
          onClick={() => navigate('/student/quizzes')}
          className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Assessments
        </button>
      </div>
    )
  }

  // Result screen
  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 size={34} />
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          Assessment submitted!
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Your answers have been submitted successfully.
        </p>

        <div className="mt-7 grid grid-cols-2 gap-4">
          <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Your score</p>

            <p className="mt-2 text-3xl font-bold text-violet-700">
              {result.score ?? 0}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Percentage</p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {result.percentage ?? 0}%
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-500">
          Correct answers: {result.correctAnswers ?? 0} /{' '}
          {result.totalQuestions ?? attempt.questions.length}
        </p>

        <button
          onClick={() => navigate('/student/quizzes')}
          className="mt-7 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
        >
          Back to Assessments
        </button>
      </div>
    )
  }

  const questions = attempt?.questions || []
  const question = questions[currentIndex]

  const answeredCount = Object.keys(answers).filter(
    (id) => answers[id]
  ).length

  if (!question) return null

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-violet-600">
            LIVE ASSESSMENT
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {attempt.title}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Question {currentIndex + 1} of {questions.length}
          </p>

          <p className="mt-2 text-xs font-medium" aria-live="polite">
            {saveStatus === 'saving' && (
              <span className="text-amber-600">Saving answers...</span>
            )}

            {saveStatus === 'saved' && (
              <span className="text-emerald-600">
                ✓ All answers saved
              </span>
            )}

            {saveStatus === 'error' && (
              <span className="text-red-600">
                Save failed — check your connection and try selecting again.
              </span>
            )}
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 font-bold ${
            secondsLeft <= 60
              ? 'bg-red-50 text-red-700'
              : 'bg-violet-50 text-violet-700'
          }`}
        >
          <Clock3 size={19} />
          {formatTime(secondsLeft ?? 0)}
        </div>
      </div>

      {/* Progress */}
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-violet-600 transition-all"
          style={{
            width: `${((currentIndex + 1) / questions.length) * 100}%`,
          }}
        />
      </div>

      {/* Question */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-700">
            QUESTION {currentIndex + 1}
          </span>

          <span className="text-xs font-medium text-slate-500">
            {question.points} points
          </span>
        </div>

        <h2 className="mt-6 text-xl font-semibold leading-8 text-slate-900">
          {question.text}
        </h2>

        {/* Options */}
        <div className="mt-7 space-y-3">
          {question.options.map((option, index) => {
            const selected = answers[question.id] === option.id

            return (
              <button
                key={option.id}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setAnswers((previous) => ({
                    ...previous,
                    [question.id]: option.id,
                  }))

                  queueAnswerSave(question.id, option.id)
                }}
                className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${
                  selected
                    ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-100'
                    : 'border-slate-200 hover:border-violet-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                    selected
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {String.fromCharCode(65 + index)}
                </span>

                <span className="text-sm font-medium text-slate-800">
                  {option.text}
                </span>
              </button>
            )
          })}
        </div>

        {/* Navigation */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
          <button
            type="button"
            disabled={currentIndex === 0 || submitting}
            onClick={() => setCurrentIndex((index) => index - 1)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            <ArrowLeft size={16} />
            Previous
          </button>

          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setCurrentIndex((index) => index + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              Next question
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                if (
                  window.confirm(
                    'Are you sure you want to submit this assessment?'
                  )
                ) {
                  submitQuiz()
                }
              }}
              className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit assessment'}
            </button>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {answeredCount} of {questions.length} answered
          </span>

          <span>Unanswered questions will be submitted as blank.</span>
        </div>
      </div>

      {/* Question Navigator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="mb-3 text-sm font-semibold text-slate-700">
          Question navigator
        </p>

        <div className="flex flex-wrap gap-2">
          {questions.map((item, index) => (
            <button
              key={item.id}
              type="button"
              disabled={submitting}
              onClick={() => setCurrentIndex(index)}
              className={`h-10 w-10 rounded-lg text-sm font-semibold ${
                currentIndex === index
                  ? 'bg-violet-600 text-white'
                  : answers[item.id]
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {index + 1}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
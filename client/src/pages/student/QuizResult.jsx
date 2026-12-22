
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock3,
  Award,
  FileQuestion,
  AlertCircle,
} from 'lucide-react'
import api from '../../services/api'

export default function QuizResult() {
  const { attemptId } = useParams()
  const navigate = useNavigate()

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function fetchResult() {
      try {
        setLoading(true)
        setError('')

        const response = await api.get(
          `/quiz-attempts/${attemptId}/result`
        )

        if (!response.data.success) {
          throw new Error(
            response.data.message || 'Unable to load result.'
          )
        }

        if (active) {
          setResult(response.data.data)
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            err.message ||
            'Unable to load assessment result.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    if (attemptId) {
      fetchResult()
    } else {
      setError('Assessment attempt ID is missing.')
      setLoading(false)
    }

    return () => {
      active = false
    }
  }, [attemptId])

  if (loading) {
    return (
      <div className="flex min-h-96 items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />
          <p className="mt-4 text-sm text-slate-500">
            Loading your detailed result...
          </p>
        </div>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <AlertCircle size={24} className="text-red-600" />

        <h2 className="mt-3 font-bold text-red-800">
          Unable to load result
        </h2>

        <p className="mt-2 text-sm text-red-700">
          {error || 'Result not found.'}
        </p>

        <button
          onClick={() => navigate('/student/quizzes')}
          className="mt-5 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white"
        >
          Back to Assessments
        </button>
      </div>
    )
  }

  const review = result.review || []
  const correctCount = review.filter(
    item => item.isCorrect
  ).length

  const incorrectCount = review.length - correctCount

  const percentage = Math.min(
    100,
    Math.max(0, Number(result.percentage) || 0)
  )
const canRetake = result.canRetake === true
const remainingAttempts = result.remainingAttempts ?? 0
const allowRetakes = result.allowRetakes === true

  return (
    <div className="mx-auto max-w-4xl space-y-7">

      {/* Header */}
      <div>
        <button
          onClick={() => navigate('/student/quizzes')}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600"
        >
          <ArrowLeft size={17} />
          Back to Assessments
        </button>

        <p className="text-sm font-semibold text-violet-600">
          ASSESSMENT REPORT
        </p>

        <h1 className="mt-1 text-3xl font-bold text-slate-900">
          {result.quiz?.title || 'Assessment Result'}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Review your performance and understand every answer.
        </p>
      </div>

      {/* Score Summary */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Your final percentage
            </p>

            <p className="mt-2 text-5xl font-bold text-violet-700">
              {percentage}%
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {result.score ?? 0} out of {result.totalPoints ?? 0} points
            </p>
          </div>

          <div className="rounded-2xl bg-violet-50 p-5 text-violet-600">
            <Award size={38} />
          </div>
        </div>

        <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-violet-600 transition-all"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">

          <div className="rounded-xl bg-slate-50 p-4">
            <FileQuestion size={19} className="text-violet-600" />
            <p className="mt-3 text-xl font-bold text-slate-900">
              {review.length}
            </p>
            <p className="text-xs text-slate-500">
              Total questions
            </p>
          </div>

          <div className="rounded-xl bg-emerald-50 p-4">
            <CheckCircle2 size={19} className="text-emerald-600" />
            <p className="mt-3 text-xl font-bold text-emerald-700">
              {correctCount}
            </p>
            <p className="text-xs text-emerald-700">
              Correct
            </p>
          </div>

          <div className="rounded-xl bg-red-50 p-4">
            <XCircle size={19} className="text-red-600" />
            <p className="mt-3 text-xl font-bold text-red-700">
              {incorrectCount}
            </p>
            <p className="text-xs text-red-700">
              Incorrect / blank
            </p>
          </div>

          <div className="rounded-xl bg-blue-50 p-4">
            <Clock3 size={19} className="text-blue-600" />
            <p className="mt-3 text-sm font-bold text-blue-700">
              {result.status}
            </p>
            <p className="text-xs text-blue-700">
              Status
            </p>
          </div>
        </div>
      </div>

      {/* Question Analysis */}
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Question-wise Analysis
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Check your answer against the correct answer and explanation.
        </p>
      </div>

      {review.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
          No question review is available.
        </div>
      ) : (
        review.map((item, index) => (
          <article
            key={item.questionId}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div
              className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${
                item.isCorrect
                  ? 'border-emerald-100 bg-emerald-50'
                  : 'border-red-100 bg-red-50'
              }`}
            >
              <span className="text-sm font-bold text-slate-800">
                Question {index + 1}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  item.isCorrect
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {item.isCorrect ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <XCircle size={16} />
                )}

                {item.isCorrect ? 'Correct' : 'Incorrect'}
              </span>
            </div>

            <div className="space-y-5 p-5">

              <h3 className="font-semibold leading-7 text-slate-900">
                {item.question}
              </h3>

              {/* Selected Answer */}
              <div
                className={`rounded-xl p-4 ${
                  item.isCorrect ? 'bg-emerald-50' : 'bg-red-50'
                }`}
              >
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Your answer
                </p>

                <p className="mt-2 text-sm font-medium text-slate-800">
                  {item.selectedAnswer ?? 'Not answered'}
                </p>
              </div>

              {/* Correct Answer */}
              <div className="rounded-xl bg-emerald-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                  Correct answer
                </p>

                <p className="mt-2 text-sm font-semibold text-emerald-800">
                  {item.correctAnswer ?? 'Not available'}
                </p>
              </div>

              {/* Explanation */}
              {item.explanation && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
                    Explanation
                  </p>

                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {item.explanation}
                  </p>
                </div>
              )}

              {/* Marks */}
              <div className="flex justify-between border-t border-slate-100 pt-4 text-sm">
                <span className="text-slate-500">
                  Points awarded
                </span>

                <span className="font-bold text-slate-900">
                  {item.awardedPoints ?? 0} / {item.totalPoints ?? 0}
                </span>
              </div>

            </div>
          </article>
        ))
      )}
{/* Retake Assessment */}
<div className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h3 className="text-lg font-bold text-slate-900">
        Retake Assessment
      </h3>

      <p className="mt-1 text-sm text-slate-600">
        {canRetake
          ? `You have ${remainingAttempts} attempt(s) remaining.`
          : !allowRetakes
            ? 'Retakes are disabled for this assessment.'
            : 'You have reached the maximum number of attempts.'}
      </p>
    </div>

    <button
      type="button"
      disabled={!canRetake}
      onClick={() =>
        navigate(`/student/quizzes/${result.quiz.id}/attempt`)
      }
      className={`rounded-xl px-6 py-3 font-semibold text-white transition ${
        canRetake
          ? 'bg-violet-600 hover:bg-violet-700'
          : 'cursor-not-allowed bg-slate-400'
      }`}
    >
      <span className="inline-flex items-center gap-2">
        <span>↻</span>
        Retake Assessment
      </span>
    </button>
  </div>
</div>

      <button
        onClick={() => navigate('/student/quizzes')}
        className="w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white hover:bg-violet-700"
      >
        Back to Assessments
      </button>
    </div>
  )
}


import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Clock3,
  FileQuestion,
  RefreshCw,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react'
import api from '../../services/api'

export default function StudentQuizzes() {
  const navigate = useNavigate()

  const [quizzes, setQuizzes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchQuizzes = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/quiz-attempts/available')
      const result = response.data

      if (!result.success) {
        throw new Error(result.message || 'Unable to load assessments.')
      }

      setQuizzes(Array.isArray(result.data) ? result.data : [])
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Could not load assessments. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchQuizzes()
  }, [fetchQuizzes])

  const startAssessment = (quizId) => {
    navigate(`/student/quizzes/${quizId}/attempt`)
  }

  return (
    <div className="space-y-7">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-violet-600">
            STUDENT WORKSPACE
          </p>

          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            My Assessments
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            View and attempt quizzes published in your enrolled courses.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchQuizzes}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* Assessment Statistics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
            <ClipboardCheck size={22} />
          </div>

          <div>
            <p className="text-sm text-slate-500">
              Available assessments
            </p>

            <p className="text-2xl font-bold text-slate-900">
              {loading ? '—' : quizzes.length}
            </p>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-violet-200 border-t-violet-600" />

          <p className="mt-4 text-sm text-slate-500">
            Loading your assessments...
          </p>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <p className="font-semibold text-red-700">
            Unable to load assessments
          </p>

          <p className="mt-1 text-sm text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={fetchQuizzes}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && quizzes.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
            <FileQuestion size={26} />
          </div>

          <h2 className="mt-4 text-lg font-bold text-slate-900">
            No assessments available
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            Published quizzes for your enrolled courses will appear here.
            Make sure you are logged in with the correct student account.
          </p>
        </div>
      )}

      {/* Available Quiz Cards */}
      {!loading && !error && quizzes.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2">

          {quizzes.map((quiz) => (
            <article
              key={quiz.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >

              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                  <FileQuestion size={22} />
                </div>

                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Published
                </span>
              </div>

              {/* Quiz Details */}
              <h2 className="mt-5 text-lg font-bold text-slate-900">
                {quiz.title}
              </h2>

              <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                <BookOpen size={15} />
                <span>
                  {quiz.course?.title || 'Course assessment'}
                </span>
              </div>

              {quiz.description && (
                <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-500">
                  {quiz.description}
                </p>
              )}

              {/* Quiz Metadata */}
              <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <FileQuestion size={16} />
                  {quiz._count?.questions ?? 0} questions
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <Clock3 size={16} />
                  {quiz.durationMinutes ?? '—'} minutes
                </span>
              </div>

              {/* Instructions */}
              <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
                Your assessment will be timed after you start.
                Review your answers before submitting.
              </div>

              {/* Start Assessment */}
              <button
                type="button"
                onClick={() => startAssessment(quiz.id)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-700 active:scale-[0.98]"
              >
                Start Assessment
                <ArrowRight size={18} />
              </button>

            </article>
          ))}

        </div>
      )}
    </div>
  )
}

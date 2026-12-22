
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Clock3,
  Trophy,
  Target,
  ArrowRight,
  Sparkles,
  Play,
  GraduationCap,
  ClipboardCheck,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'

export default function StudentDashboard() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [enrolledIds, setEnrolledIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [enrollingId, setEnrollingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [enrollError, setEnrollError] = useState('')

  useEffect(() => {
    let active = true

    const fetchDashboardData = async () => {
      try {
        const [courseResponse, enrollmentResponse] = await Promise.all([
          api.get('/courses'),
          api.get('/enrollments/my-courses'),
        ])

        const courseData = courseResponse.data
        const enrollmentData = enrollmentResponse.data

        const courseList = Array.isArray(courseData)
          ? courseData
          : courseData.courses || courseData.data || []

        const enrollmentList = enrollmentData.enrollments || []

        if (active) {
          setCourses(courseList)
          setEnrolledIds(
            enrollmentList.map((item) => item.courseId || item.course?.id)
          )
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            'Unable to load dashboard data.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchDashboardData()

    return () => {
      active = false
    }
  }, [])

  const handleEnroll = async (courseId) => {
    setEnrollingId(courseId)
    setEnrollError('')
    setSuccess('')

    try {
      const response = await api.post(`/enrollments/${courseId}`)

      setEnrolledIds((previous) =>
        previous.includes(courseId) ? previous : [...previous, courseId]
      )

      setSuccess(response.data.message || 'Enrolled successfully!')
    } catch (err) {
      setEnrollError(
        err.response?.data?.message || 'Unable to enroll in this course.'
      )

      if (err.response?.status === 409) {
        setEnrolledIds((previous) =>
          previous.includes(courseId) ? previous : [...previous, courseId]
        )
      }
    } finally {
      setEnrollingId(null)
    }
  }

  const stats = [
    {
      label: 'Enrolled courses',
      value: enrolledIds.length,
      icon: BookOpen,
      color: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Learning hours',
      value: '-',
      icon: Clock3,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Quizzes completed',
      value: '-',
      icon: ClipboardCheck,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Achievements',
      value: '-',
      icon: Trophy,
      color: 'bg-emerald-50 text-emerald-600',
    },
  ]

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 via-violet-600 to-indigo-700 p-7 text-white shadow-xl shadow-violet-900/10 sm:p-10">
        <div className="absolute -right-16 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 right-1/3 h-64 w-64 rounded-full bg-indigo-300/20 blur-3xl" />

        <div className="relative max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium">
            <Sparkles size={14} />
            Your learning journey continues
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome back, {user?.name?.split(' ')[0] || 'Learner'}!
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-7 text-violet-100 sm:text-base">
            Every lesson brings you closer to your goals. Keep learning,
            practice your skills, and make today count.
          </p>

          <Link
            to="/student/courses"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-violet-700 shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-50"
          >
            Explore learning
            <ArrowRight size={17} />
          </Link>
        </div>

        <GraduationCap
          size={150}
          strokeWidth={0.8}
          className="absolute -bottom-7 right-8 hidden text-white/10 md:block"
        />
      </section>

      <section>
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-900">
            Your learning overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Your activity and achievements at a glance.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <div
              key={label}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div className={`rounded-xl p-3 ${color}`}>
                  <Icon size={21} />
                </div>
                <span className="text-xs font-medium text-slate-400">
                  Overview
                </span>
              </div>

              <p className="mt-5 text-2xl font-bold text-slate-900">
                {value}
              </p>
              <p className="mt-1 text-sm text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Available courses
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Discover courses and build your skills.
            </p>
          </div>

          <Link
            to="/student/courses"
            className="inline-flex items-center gap-1 text-sm font-semibold text-violet-600 hover:text-violet-700"
          >
            View all <ArrowRight size={16} />
          </Link>
        </div>

        {success && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {enrollError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {enrollError}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
            <Loader2 className="animate-spin text-violet-600" size={28} />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <BookOpen size={26} className="mx-auto text-violet-600" />
            <h3 className="mt-5 font-semibold text-slate-900">
              No courses available
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Published courses will appear here when they are available.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {courses.slice(0, 6).map((course) => {
              const isEnrolled = enrolledIds.includes(course.id)
              const isEnrolling = enrollingId === course.id

              return (
                <article
                  key={course.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-36 items-center justify-center bg-gradient-to-br from-violet-100 via-indigo-50 to-blue-100">
                    <BookOpen size={42} className="text-violet-400" />
                  </div>

                  <div className="p-5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-violet-600">
                      {course.category || 'Learning'}
                    </span>

                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {course.title}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                      {course.description || 'Explore this course and start learning.'}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-xs text-slate-400">
                        Learn at your pace
                      </span>

                      {isEnrolled ? (
                        <Link
                          to="/student/courses"
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700"
                        >
                          <CheckCircle2 size={15} />
                          Enrolled
                        </Link>
                      ) : (
                        <button
                          onClick={() => handleEnroll(course.id)}
                          disabled={isEnrolling}
                          className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isEnrolling ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : null}
                          {isEnrolling ? 'Enrolling...' : 'Enroll Now'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Link
          to="/student/quizzes"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-violet-200 hover:shadow-md"
        >
          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <Target size={22} />
            </div>
            <h3 className="font-bold text-slate-900">Practice assessments</h3>
            <p className="mt-1 text-sm text-slate-500">
              Test your knowledge with AI-generated quizzes.
            </p>
          </div>
          <Play className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-violet-600" />
        </Link>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Trophy size={22} />
            </div>
            <h3 className="font-bold text-slate-900">Keep growing</h3>
            <p className="mt-1 text-sm text-slate-500">
              Consistency is the key to mastering new skills.
            </p>
          </div>
          <Sparkles className="text-emerald-400" />
        </div>
      </section>
    </div>
  )
}


import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Users,
  ClipboardCheck,
  Plus,
  ArrowRight,
  Sparkles,
  Loader2,
  GraduationCap,
} from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'

export default function InstructorDashboard() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const fetchCourses = async () => {
      try {
        const response = await api.get('/courses/my')
        const data = response.data

        const courseList = Array.isArray(data)
          ? data
          : data.courses || data.data || []

        if (active) setCourses(courseList)
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            'Unable to load your courses.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchCourses()

    return () => {
      active = false
    }
  }, [])

  const stats = [
    { label: 'Total courses', value: courses.length, icon: BookOpen },
    { label: 'Total students', value: '-', icon: Users },
    { label: 'AI assessments', value: '-', icon: ClipboardCheck },
  ]

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-8 text-white sm:p-10">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-violet-200">
              <Sparkles size={14} />
              Instructor workspace
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Welcome back, {user?.name?.split(' ')[0] || 'Instructor'}!
            </h1>

            <p className="mt-4 text-sm leading-7 text-slate-300">
              Create meaningful learning experiences. Build courses,
              generate AI-powered assessments, and help students grow.
            </p>

            <Link
              to="/instructor/courses"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-violet-50"
            >
              <Plus size={17} />
              Manage courses
            </Link>
          </div>

          <div className="hidden rounded-3xl border border-white/10 bg-white/5 p-7 md:block">
            <GraduationCap size={90} strokeWidth={1} className="text-violet-200" />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-900">
            Teaching overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor your teaching workspace.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {stats.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Icon size={21} />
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
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your courses</h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage your existing learning content.
            </p>
          </div>

          <Link
            to="/instructor/courses"
            className="inline-flex items-center gap-1 text-sm font-semibold text-violet-600"
          >
            View all <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-14">
            <Loader2 size={27} className="animate-spin text-violet-600" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {error}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <BookOpen size={32} className="mx-auto text-violet-500" />
            <h3 className="mt-4 font-semibold text-slate-900">
              No courses yet
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Create your first course to start teaching.
            </p>
            <Link
              to="/instructor/courses"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <Plus size={17} />
              Create course
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {courses.slice(0, 6).map((course) => {
              const statusClass =
                course.status === 'PUBLISHED'
                  ? 'bg-emerald-50 text-emerald-700'
                  : course.status === 'ARCHIVED'
                    ? 'bg-slate-100 text-slate-600'
                    : 'bg-amber-50 text-amber-700'

              return (
              <article
                key={course.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
                    <BookOpen size={22} />
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass}`}>
                    {course.status || 'DRAFT'}
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  {course.title}
                </h3>

                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                  {course.description || 'Manage your course content and materials.'}
                </p>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <Link
                    to={`/instructor/courses/${course.id}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-violet-600"
                  >
                    Manage course <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}


import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  GraduationCap,
  ArrowRight,
  CalendarDays,
  Loader2,
  Search,
  RefreshCw,
} from 'lucide-react'
import api from '../../services/api'

export default function MyLearning() {
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const fetchEnrollments = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/enrollments/my-courses')
      setEnrollments(response.data.enrollments || [])
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load your enrolled courses.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEnrollments()
  }, [])

  const filteredEnrollments = enrollments.filter((item) => {
    const course = item.course

    return (
      course?.title?.toLowerCase().includes(search.toLowerCase()) ||
      course?.category?.toLowerCase().includes(search.toLowerCase()) ||
      course?.instructor?.name?.toLowerCase().includes(search.toLowerCase())
    )
  })

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-violet-700 to-indigo-700 p-8 text-white shadow-xl shadow-violet-900/10">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-white/15 p-3">
            <GraduationCap size={30} />
          </div>
          <div>
            <p className="text-sm text-violet-100">Your personal workspace</p>
            <h1 className="text-3xl font-bold">My Learning</h1>
          </div>
        </div>

        <p className="mt-4 max-w-xl text-sm leading-7 text-violet-100">
          Continue your learning journey. All your enrolled courses are
          organized here in one place.
        </p>

        <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-semibold">
          <BookOpen size={18} />
          {enrollments.length} Enrolled {enrollments.length === 1 ? 'Course' : 'Courses'}
        </div>
      </section>

      <section>
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Your enrolled courses
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Pick up where you left off.
            </p>
          </div>

          <div className="flex gap-2">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search courses..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100 sm:w-64"
              />
            </div>

            <button
              onClick={fetchEnrollments}
              disabled={loading}
              className="rounded-xl border border-slate-200 bg-white px-3 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              title="Refresh courses"
            >
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
            <Loader2 size={28} className="animate-spin text-violet-600" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
            <button
              onClick={fetchEnrollments}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <BookOpen size={30} />
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-900">
              {search ? 'No matching courses' : 'Start your learning journey'}
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              {search
                ? 'Try searching with a different course name or category.'
                : 'You have not enrolled in any courses yet. Explore the catalogue and enroll in a course to get started.'}
            </p>

            {!search && (
              <Link
                to="/student"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-700"
              >
                Explore courses
                <ArrowRight size={17} />
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredEnrollments.map((item) => {
              const course = item.course

              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-36 items-center justify-center bg-gradient-to-br from-violet-100 via-indigo-50 to-blue-100">
                    <BookOpen size={44} className="text-violet-400" />
                  </div>

                  <div className="p-5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-violet-600">
                      {course?.category || 'Learning'}
                    </span>

                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {course?.title || 'Untitled course'}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                      {course?.description || 'Start exploring this course.'}
                    </p>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                      <p className="text-xs text-slate-500">
                        <GraduationCap size={14} className="mr-2 inline" />
                        Instructor: {course?.instructor?.name || 'Instructor'}
                      </p>

                      <p className="text-xs text-slate-500">
                        <CalendarDays size={14} className="mr-2 inline" />
                        Enrolled: {item.enrolledAt
                          ? new Date(item.enrolledAt).toLocaleDateString()
                          : 'Date unavailable'}
                      </p>
                    </div>

                    <Link
                      to={`/courses/${course?.id}`}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-700"
                    >
                      Continue Learning
                      <ArrowRight size={16} />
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

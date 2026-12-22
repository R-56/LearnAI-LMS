
import { Link } from 'react-router-dom'
import { ArrowLeft, Compass, GraduationCap } from 'lucide-react'

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-6 py-12">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
          <GraduationCap size={32} />
        </div>

        <p className="mt-8 text-sm font-bold uppercase tracking-[0.2em] text-violet-600">
          Page not found
        </p>

        <h1 className="mt-3 text-7xl font-extrabold tracking-tight text-slate-900">
          404
        </h1>

        <h2 className="mt-4 text-2xl font-bold text-slate-800">
          Looks like you're off track.
        </h2>

        <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-slate-500">
          The page you're looking for doesn't exist or may have been moved.
          Let's get you back to learning.
        </p>

        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:-translate-y-0.5 hover:bg-violet-700"
        >
          <ArrowLeft size={17} />
          Back to home
        </Link>

        <div className="mt-12 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Compass size={15} />
          LearnAI Learning Platform
        </div>
      </div>
    </main>
  )
}

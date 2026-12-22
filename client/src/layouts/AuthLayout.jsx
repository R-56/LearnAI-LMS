
import { GraduationCap } from 'lucide-react'
import { Outlet } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="rounded-xl bg-violet-600 p-2.5">
            <GraduationCap size={25} />
          </div>
          <span className="text-xl font-bold tracking-tight">LearnAI</span>
        </div>

        <div className="relative max-w-lg">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-violet-300">
            Learn smarter. Grow faster.
          </p>
          <h1 className="text-5xl font-bold leading-tight tracking-tight">
            Your journey to becoming unstoppable starts here.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-slate-300">
            Learn with AI-powered courses, practice with intelligent
            assessments, and track your progress in one place.
          </p>
        </div>

        <p className="relative text-sm text-slate-400">
          © 2026 LearnAI. Built for lifelong learners.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-2 lg:hidden">
            <GraduationCap className="text-violet-600" size={30} />
            <span className="text-xl font-bold text-slate-900">LearnAI</span>
          </div>
          <Outlet />
        </div>
      </section>
    </div>
  )
}

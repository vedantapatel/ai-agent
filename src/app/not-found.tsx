import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#f8fafc] dark:bg-[#0b0d14]">
      <h1 className="text-4xl font-bold text-slate-900 dark:text-white">404</h1>
      <p className="text-sm text-slate-500 mt-2">
        The page you are looking for could not be found.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 px-5 py-2.5 rounded-xl text-xs font-semibold text-white gradient-brand"
      >
        Go to Dashboard
      </Link>
    </div>
  );
}

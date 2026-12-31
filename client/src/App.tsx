const stack = [
  {
    step: '01',
    label: 'Frontend',
    title: 'React + TypeScript',
    description: 'Strict types, fast refresh and a production-ready Vite build.',
  },
  {
    step: '02',
    label: 'Styling',
    title: 'Tailwind CSS',
    description: 'Utility-first styling wired through the official Vite plugin.',
  },
  {
    step: '03',
    label: 'Backend',
    title: 'Express + TypeScript',
    description: 'An independent API with a health check at /api/health.',
  },
] as const;

const apiUrl = import.meta.env.VITE_API_URL;

function App() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100 antialiased">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.18),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(52,211,153,0.12),transparent_40%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:56px_56px]"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-8 sm:px-10 lg:px-12">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-cyan-400 font-mono text-sm font-bold text-slate-950">
              PM
            </span>
            <span className="text-lg font-semibold tracking-tight text-white">
              PixelMarket
            </span>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            Workspace online
          </span>
        </header>

        <main className="flex flex-1 flex-col justify-center py-16">
          <p className="font-mono text-xs font-medium tracking-[0.2em] text-cyan-300 uppercase">
            Stage 1 / Project foundation
          </p>
          <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-white text-balance sm:text-5xl">
            A clean start for PixelMarket.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg">
            The frontend and API are set up as independent apps in one
            workspace. This screen confirms that Vite, React, TypeScript and
            Tailwind CSS are working together.
          </p>

          <ul className="mt-10 grid gap-4 sm:grid-cols-3">
            {stack.map((item) => (
              <li
                key={item.step}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                    {item.label}
                  </span>
                  <span className="font-mono text-xs text-cyan-300">
                    {item.step}
                  </span>
                </div>
                <h2 className="mt-6 text-lg font-semibold text-white">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {item.description}
                </p>
              </li>
            ))}
          </ul>
        </main>

        <footer className="flex flex-col gap-2 border-t border-white/10 pt-6 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Frontend running in{' '}
            <span className="font-medium text-slate-200">
              {import.meta.env.MODE}
            </span>{' '}
            mode
          </p>
          <p>
            API health check:{' '}
            <code className="font-mono text-xs text-cyan-300">
              {apiUrl
                ? `${apiUrl}/api/health`
                : 'Set VITE_API_URL in client/.env'}
            </code>
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;

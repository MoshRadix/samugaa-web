import Link from "next/link";

const stats = [
  ["4", "API routes"],
  ["3", "sync surfaces"],
  ["10s", "Vercel function window"],
];

const notes = [
  { title: "Island launch", body: "Finalize cafe notes, upload images, tag permits." },
  { title: "Kitchen prep", body: "Inventory spices, split supplier list, review cold storage." },
  { title: "Team sync", body: "Send the next device build to Aminath before Friday." },
];

const todos = [
  ["high", "Review Prisma migration"],
  ["medium", "Invite web beta testers"],
  ["low", "Archive completed device logs"],
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f3ea] text-[#17130e]">
      <section className="relative isolate min-h-screen px-6 py-6">
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(120deg,#f7f3ea_0%,#e8d9bf_42%,#d7e3d9_100%)]" />
        <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-7xl flex-col">
          <header className="flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-[#17130e] text-sm font-semibold text-[#f7f3ea]">
                S
              </span>
              <span className="text-lg font-semibold tracking-tight">Samugaa</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm font-medium text-[#51483d]">
              <Link href="/terms" className="hover:text-[#17130e]">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-[#17130e]">
                Privacy
              </Link>
            </nav>
          </header>

          <div className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[0.92fr_1.08fr]">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#446a67]">
                Private sync workspace
              </p>
              <h1 className="mt-5 text-5xl font-semibold leading-[1.02] tracking-tight text-[#17130e] sm:text-6xl lg:text-7xl">
                Notes and todos that travel cleanly between every device.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-[#5f5548]">
                Samugaa now has authenticated APIs, Prisma-backed storage, device
                registration, and a delta-sync endpoint ready for web, mobile,
                and desktop clients.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#workspace"
                  className="inline-flex h-12 items-center justify-center rounded-lg bg-[#17130e] px-5 text-sm font-semibold text-[#f7f3ea] shadow-sm transition hover:bg-[#2b261e]"
                >
                  View workspace
                </a>
                <a
                  href="/api/auth"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-[#c7bba7] px-5 text-sm font-semibold text-[#2c261f] transition hover:border-[#17130e]"
                >
                  API status
                </a>
              </div>
              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-3">
                {stats.map(([value, label]) => (
                  <div key={label} className="border-l border-[#c7bba7] pl-4">
                    <dt className="font-mono text-2xl font-semibold">{value}</dt>
                    <dd className="mt-1 text-sm text-[#665c50]">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div id="workspace" className="relative">
              <div className="absolute -left-6 top-12 h-40 w-24 rounded-[100%] bg-[#edc76d] opacity-40 blur-3xl" />
              <div className="rounded-2xl border border-[#cdbfaaaa] bg-[#fffaf0]/85 p-4 shadow-2xl shadow-[#6d5a3f]/20 backdrop-blur">
                <div className="flex items-center justify-between border-b border-[#e1d5c3] pb-4">
                  <div>
                    <p className="text-sm font-semibold text-[#446a67]">Today</p>
                    <h2 className="text-2xl font-semibold tracking-tight">
                      Device sync board
                    </h2>
                  </div>
                  <div className="rounded-lg bg-[#d7e3d9] px-3 py-2 text-right">
                    <p className="font-mono text-lg font-semibold">98%</p>
                    <p className="text-xs text-[#51645d]">healthy</p>
                  </div>
                </div>

                <div className="grid gap-4 pt-4 md:grid-cols-[1.1fr_0.9fr]">
                  <section className="rounded-xl bg-[#17130e] p-4 text-[#f7f3ea]">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-semibold">Notes</h3>
                      <span className="rounded-md bg-[#2d281f] px-2 py-1 text-xs">
                        live
                      </span>
                    </div>
                    <div className="space-y-3">
                      {notes.map((note) => (
                        <article
                          key={note.title}
                          className="rounded-lg border border-[#3d3529] bg-[#221d17] p-4"
                        >
                          <h4 className="font-semibold">{note.title}</h4>
                          <p className="mt-2 text-sm leading-6 text-[#d8c9b4]">
                            {note.body}
                          </p>
                        </article>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-xl bg-[#e9ddca] p-4">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-semibold">Todos</h3>
                      <span className="font-mono text-xs text-[#6a5f52]">
                        3 pending
                      </span>
                    </div>
                    <div className="space-y-3">
                      {todos.map(([priority, text]) => (
                        <div
                          key={text}
                          className="flex items-center gap-3 rounded-lg bg-[#fffaf0] p-3"
                        >
                          <span className="size-4 rounded border border-[#9f927f]" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{text}</p>
                            <p className="text-xs capitalize text-[#74695d]">
                              {priority} priority
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 rounded-xl bg-[#446a67] p-4 text-[#f7f3ea]">
                      <p className="text-sm font-semibold">Sync endpoint</p>
                      <p className="mt-2 font-mono text-xs text-[#d5e5df]">
                        POST /api/sync with bearer token and X-Device-ID
                      </p>
                    </div>
                  </section>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

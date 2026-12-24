"use client";

import { useState } from "react";

export type PollOption = { label: string; votes: number; percent: number };
export type StudentPoll = {
  question: string;
  category: "School Operations" | "Seasonal Weather" | "Community Weather";
  options: PollOption[];
};

const getPollTotal = (poll: StudentPoll) => poll.options.reduce((total, option) => total + option.votes, 0);

function PollCard({ poll, label, featured = false }: { poll: StudentPoll; label: string; featured?: boolean }) {
  const total = getPollTotal(poll);
  const leadingOption = poll.options.reduce((leader, option) => option.votes > leader.votes ? option : leader);

  return (
    <article className={`rounded-lg bg-white p-5 shadow-panel transition duration-200 hover:-translate-y-1 ${featured ? "border-2 border-bay p-6 sm:p-8 lg:col-span-2 xl:col-span-3" : ""}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-bay">{label} · {poll.category}</p>
          <h2 className={`mt-2 font-bold text-ink ${featured ? "text-2xl sm:text-3xl" : "text-xl"}`}>{poll.question}</h2>
        </div>
        <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-bay">{total.toLocaleString()} votes</span>
      </div>
      <div className={`mt-5 space-y-4 ${featured ? "max-w-3xl" : ""}`}>
        {poll.options.map((option) => (
          <div key={option.label}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-slate-700">{option.label}</span>
              <span className="text-slate-600">{option.votes.toLocaleString()} votes · {option.percent}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-blue-50">
              <div className={option === leadingOption ? "h-full rounded-full bg-bay" : "h-full rounded-full bg-blue-300"} style={{ width: `${option.percent}%` }} />
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

const filters = ["All", "School Operations", "Seasonal Weather", "Community Weather"] as const;

export function PollGrid({ polls }: { polls: StudentPoll[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const ranked = [...polls].sort((a, b) => getPollTotal(b) - getPollTotal(a));
  const visible = ranked.filter((poll) => filter === "All" || poll.category === filter);
  const [top, ...rest] = visible;
  const present = filters.filter((name) => name === "All" || polls.some((poll) => poll.category === name));

  return (
    <section className="page-content pb-8">
      <div role="group" aria-label="Filter polls by topic" className="mb-5 flex flex-wrap gap-2">
        {present.map((name) => (
          <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold ${filter === name ? "bg-bay text-white" : "bg-white text-ink ring-1 ring-slate-300"}`}>
            {name}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">{visible.length} polls shown</p>
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {top && <PollCard poll={top} label={filter === "All" ? "Most votes" : "Top poll"} featured />}
        {rest.map((poll, index) => <PollCard key={poll.question + index} poll={poll} label={`#${index + 2} by votes`} />)}
      </div>
    </section>
  );
}

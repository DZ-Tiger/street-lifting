'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { ExerciseType } from '@/lib/exercise';
import { calculateTrendline } from '@/lib/utils';
import {
  Trophy,
  BarChart3,
  CalendarDays,
  TrendingUp,
  History,
  ArrowUpRight,
  Scale,
  LucideIcon,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, addDays, isAfter, subDays, eachDayOfInterval } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

/* ─────────────────────── Constants ─────────────────────── */

const EXERCISES: ExerciseType[] = ['Muscle-up', 'Pull-up', 'Dips', 'Squat'];
const CHART_PERIODS = [
  { label: '1M', days: 30 },
  { label: '3M', days: 90 },
  { label: 'ALL', days: 9999 },
];

/* ─────────────────────── Components ─────────────────────── */

const SectionHeader = ({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
}) => (
  <div className="flex flex-col gap-1.5 mb-6">
    <div className="flex items-center gap-2.5">
      <div
        className="h-8 w-8 rounded-xl flex items-center justify-center shadow-sm border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <Icon size={16} style={{ color: 'var(--fg)' }} />
      </div>
      <h3
        className="text-[12px] font-medium uppercase tracking-[0.24em]"
        style={{ color: 'var(--muted)' }}
      >
        {title}
      </h3>
    </div>
    {subtitle && (
      <p className="text-[11px] ml-10" style={{ color: 'var(--muted)', opacity: 0.7 }}>
        {subtitle}
      </p>
    )}
  </div>
);

export default function ProgressionView() {
  const { exerciseLogs, completedSessions } = useStore();
  const [activeExercise, setActiveExercise] = useState<ExerciseType>('Muscle-up');
  const [chartPeriod, setChartPeriod] = useState(90);

  /* ─────────────────────── 1. Consistency Score ─────────────────────── */

  const consistency = useMemo(() => {
    const last30Days = eachDayOfInterval({
      start: subDays(new Date(), 29),
      end: new Date(),
    });

    const sessionDates = new Set(
      completedSessions
        .filter((s) => isAfter(new Date(s.date), subDays(new Date(), 31)))
        .map((s) => format(new Date(s.date), 'yyyy-MM-dd'))
    );

    const activeDays = last30Days.filter((d) => sessionDates.has(format(d, 'yyyy-MM-dd'))).length;
    const score = Math.round((activeDays / 12) * 100); // Assuming goal is 3 sessions/week -> 12 sessions/month

    return {
      score: Math.min(score, 100),
      count: activeDays,
    };
  }, [completedSessions]);

  /* ─────────────────────── 2. The Vault (PRs) ─────────────────────── */

  const vault = useMemo(() => {
    return EXERCISES.map((ex) => {
      const logs = exerciseLogs
        .filter((l) => l.exercise_name === ex)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      const pr =
        logs.length > 0
          ? logs.reduce(
              (max, curr) => (curr.calculated_1rm > max.calculated_1rm ? curr : max),
              logs[0]
            )
          : null;

      return {
        name: ex,
        current1RM: pr ? Math.round(pr.calculated_1rm * 10) / 10 : 0,
        lastDate: pr ? pr.date : null,
        history: logs,
      };
    });
  }, [exerciseLogs]);

  /* ─────────────────────── 3. Performance Graph ─────────────────────── */

  const chartData = useMemo(() => {
    const filtered = exerciseLogs
      .filter(
        (l) =>
          l.exercise_name === activeExercise &&
          isAfter(new Date(l.date), subDays(new Date(), chartPeriod))
      )
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    if (filtered.length < 2) return [];

    const result: {
      date: string;
      rawDate?: Date;
      value?: number;
      projection?: number;
      isProjection?: boolean;
    }[] = filtered.map((log) => ({
      date: format(new Date(log.date), 'MMM dd'),
      rawDate: new Date(log.date),
      value: Math.round(log.calculated_1rm * 10) / 10,
    }));

    // Projection calculation (last 5 logs)
    const recent = filtered.slice(-5);
    if (recent.length >= 3) {
      const firstDate = new Date(recent[0].date).getTime();
      const points = recent.map((l) => ({
        x: (new Date(l.date).getTime() - firstDate) / (1000 * 60 * 60 * 24),
        y: l.calculated_1rm,
      }));

      const trend = calculateTrendline(points);
      if (trend) {
        const lastLog = recent[recent.length - 1];
        const lastX = (new Date(lastLog.date).getTime() - firstDate) / (1000 * 60 * 60 * 24);

        // Add 2 weeks projection
        [7, 14].forEach((days) => {
          const projX = lastX + days;
          const projY = trend.slope * projX + trend.intercept;
          result.push({
            date: format(addDays(new Date(lastLog.date), days), 'MMM dd'),
            projection: Math.round(projY * 10) / 10,
            isProjection: true,
          });
        });
      }
    }

    return result;
  }, [exerciseLogs, activeExercise, chartPeriod]);

  /* ─────────────────────── 4. Activity Timeline ─────────────────────── */

  const recentSessions = useMemo(() => {
    return [...completedSessions]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [completedSessions]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="h-full overflow-y-auto flex flex-col gap-12 pt-14 pb-40 scroll-smooth px-5"
    >
      {/* HERO: CONSISTENCY */}
      <section className="pt-4">
        <div className="flex flex-col gap-2 items-center text-center">
          <span
            className="text-[10px] font-medium uppercase tracking-[0.3em]"
            style={{ color: 'var(--muted)' }}
          >
            Consistency Score
          </span>
          <div className="relative">
            <h1
              className="text-[84px] font-mono font-medium leading-none tracking-tighter"
              style={{ color: 'var(--fg)' }}
            >
              {consistency.score}
              <span className="text-[32px] ml-1 opacity-40">%</span>
            </h1>
          </div>
          <p className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
            You completed <span style={{ color: 'var(--fg)' }}>{consistency.count} sessions</span> in
            the last 30 days
          </p>
        </div>
      </section>

      {/* THE VAULT */}
      <section>
        <SectionHeader icon={Trophy} title="The Vault" subtitle="Your absolute records" />
        <div className="grid grid-cols-2 gap-4">
          {vault.map((item) => (
            <Dialog key={item.name}>
              <DialogTrigger
                render={
                  <button
                    className="group rounded-3xl p-5 border flex flex-col gap-4 text-left transition-all active:scale-[0.97] hover:border-fg/20"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-[9px] font-medium uppercase tracking-widest opacity-60">
                        {item.name}
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-mono font-medium">
                          {item.current1RM || '—'}
                        </span>
                        <span
                          className="text-[10px] font-medium uppercase"
                          style={{ color: 'var(--muted)' }}
                        >
                          kg
                        </span>
                      </div>
                      {item.lastDate && (
                        <span className="text-[8px] font-medium uppercase tracking-widest opacity-40">
                          {format(new Date(item.lastDate), 'MMM dd, yyyy')}
                        </span>
                      )}
                    </div>
                  </button>
                }
              />
              <DialogContent
                className="max-w-[90%] w-[400px] h-[80vh] flex flex-col p-0 overflow-hidden"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <DialogHeader
                  className="p-6 border-b"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      className="h-10 w-10 rounded-2xl flex items-center justify-center border"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <History size={18} />
                    </div>
                    <div>
                      <DialogTitle className="text-xl font-medium tracking-tight">
                        {item.name}
                      </DialogTitle>
                      <p className="text-[10px] font-medium uppercase tracking-widest opacity-60">
                        Full Performance History
                      </p>
                    </div>
                  </div>
                </DialogHeader>
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {item.history.length > 0 ? (
                    item.history.map((log, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between py-3 border-b border-dashed"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium uppercase tracking-widest">
                            {format(new Date(log.date), 'MMMM dd, yyyy')}
                          </span>
                          <span className="text-[10px] opacity-60">
                            {log.reps} reps · +{log.added_weight}kg
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-lg font-mono font-medium">
                            {Math.round(log.calculated_1rm * 10) / 10}
                          </span>
                          <span className="text-[9px] ml-1 uppercase opacity-60">kg</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center opacity-40 gap-4">
                      <Scale size={40} strokeWidth={1} />
                      <p className="text-xs uppercase tracking-widest">No logs found</p>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          ))}
        </div>
      </section>

      {/* PERFORMANCE GRAPH */}
      <section>
        <div className="flex items-end justify-between mb-6">
          <SectionHeader icon={BarChart3} title="Performance" />
          <div className="flex gap-1.5 mb-6">
            {CHART_PERIODS.map((p) => (
              <button
                key={p.label}
                onClick={() => setChartPeriod(p.days)}
                className="h-8 px-3 rounded-xl text-[9px] font-medium uppercase tracking-widest border transition-all"
                style={{
                  background: chartPeriod === p.days ? 'var(--fg)' : 'var(--surface)',
                  color: chartPeriod === p.days ? 'var(--bg)' : 'var(--muted)',
                  borderColor: chartPeriod === p.days ? 'var(--fg)' : 'var(--border)',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide -mx-5 px-5">
          {EXERCISES.map((ex) => (
            <button
              key={ex}
              onClick={() => setActiveExercise(ex)}
              className="px-4 h-10 rounded-2xl text-[10px] font-medium uppercase tracking-widest border transition-all whitespace-nowrap"
              style={{
                background: activeExercise === ex ? 'var(--surface-2)' : 'transparent',
                color: activeExercise === ex ? 'var(--fg)' : 'var(--muted)',
                borderColor: activeExercise === ex ? 'var(--border)' : 'transparent',
              }}
            >
              {ex}
            </button>
          ))}
        </div>

        <div
          className="rounded-[2rem] p-6 border h-[340px] relative overflow-hidden mt-2"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 20, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="6 6"
                  vertical={false}
                  stroke="var(--border)"
                  opacity={0.4}
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: 'var(--muted)', fontWeight: 500 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: 'var(--muted)', fontWeight: 500 }}
                  domain={['dataMin - 5', 'dataMax + 5']}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--fg)',
                    border: 'none',
                    borderRadius: '16px',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
                    padding: '12px 16px',
                  }}
                  labelStyle={{
                    color: 'var(--bg)',
                    fontSize: '10px',
                    fontWeight: 600,
                    marginBottom: '6px',
                    textTransform: 'uppercase',
                    opacity: 0.6,
                  }}
                  itemStyle={{ color: 'var(--bg)', fontSize: '13px', fontWeight: 700, padding: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  name="1RM"
                  stroke="var(--fg)"
                  strokeWidth={3}
                  dot={{ r: 4, fill: 'var(--bg)', stroke: 'var(--fg)', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: 'var(--fg)', stroke: 'var(--bg)', strokeWidth: 3 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="projection"
                  name="Forecast"
                  stroke="var(--fg)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  opacity={0.3}
                  dot={false}
                  activeDot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center gap-3 opacity-40">
              <TrendingUp size={40} strokeWidth={1} />
              <p className="text-[11px] font-medium uppercase tracking-widest leading-relaxed">
                Log at least 3 sessions
                <br />
                to unlock performance tracking
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ACTIVITY TIMELINE */}
      <section>
        <SectionHeader icon={CalendarDays} title="Timeline" subtitle="Your recent activity" />
        <div className="flex flex-col gap-4">
          {recentSessions.map((s, i) => (
            <div key={i} className="relative pl-8 pb-4 group">
              {i !== recentSessions.length - 1 && (
                <div
                  className="absolute left-[7px] top-4 bottom-0 w-px border-l border-dashed"
                  style={{ borderColor: 'var(--border)' }}
                />
              )}
              <div
                className="absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2"
                style={{ background: 'var(--bg)', borderColor: 'var(--fg)' }}
              />

              <div className="flex flex-col gap-1">
                <div className="flex justify-between items-baseline">
                  <span className="text-[13px] font-medium tracking-tight">
                    Week {s.week_number} · Day {s.day_number}
                  </span>
                  <span className="text-[9px] font-medium uppercase opacity-40 tracking-wider">
                    {format(new Date(s.date), 'MMM dd')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-medium uppercase tracking-widest"
                    style={{ color: 'var(--muted)' }}
                  >
                    {Math.round(s.total_volume).toLocaleString()}kg moved
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </motion.div>
  );
}

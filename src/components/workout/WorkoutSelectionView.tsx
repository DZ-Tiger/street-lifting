'use client';

import React, { useMemo } from 'react';
import { useStore, getSessionTemplate, progressionMatrix } from '@/store/useStore';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Play, Dumbbell, Check } from 'lucide-react';

export function WorkoutSelectionView() {
  const { profile, completedSessions } = useStore();
  const {
    startWorkout,
    selectedWeek: week,
    selectedDay: day,
    setSelectedWeek: setWeek,
    setSelectedDay: setDay,
  } = useWorkoutStore();

  const isCompleted = useMemo(() => {
    return completedSessions.some(
      (s) =>
        s.week_number === week && s.day_number === day && (s.is_completed || s.total_volume > 0)
    );
  }, [completedSessions, week, day]);

  const oneRMs = useMemo(
    () => ({
      'Muscle-up': profile?.current_1rm_muscleup || 0,
      'Pull-up': profile?.current_1rm_pullup || 0,
      Dips: profile?.current_1rm_dips || 0,
      Squat: profile?.current_1rm_squat || 0,
    }),
    [profile]
  );

  const bodyWeight = profile?.body_weight || 75;
  const template = useMemo(
    () => getSessionTemplate(week, day, oneRMs, bodyWeight),
    [week, day, oneRMs, bodyWeight]
  );

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      <div className="px-5 pt-8 pb-4">
        <h1 className="text-2xl font-medium tracking-tight mb-1">Workouts</h1>
        <p
          className="text-[10px] font-medium uppercase tracking-[0.16em]"
          style={{ color: 'var(--muted)' }}
        >
          Select your session for today
        </p>
      </div>

      <div className="px-5 mb-6">
        <div
          className="rounded-2xl p-4 border"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <span
              className="text-[9px] font-medium uppercase tracking-[0.16em]"
              style={{ color: 'var(--muted)' }}
            >
              9-week cycle
            </span>
            <span className="text-[10px] font-mono font-medium" style={{ color: 'var(--fg)' }}>
              W{week} · D{day}
            </span>
          </div>

          <div className="flex gap-1 mb-5">
            {progressionMatrix.slice(0, 9).map((step) => {
              const weekSessions = completedSessions.filter(
                (s) => s.week_number === step.week && (s.is_completed || s.total_volume > 0)
              );
              const isWeekDone = weekSessions.length >= 4;
              return (
                <button
                  key={step.week}
                  onClick={() => setWeek(step.week)}
                  className="flex-1 h-1.5 rounded-full transition-all border relative overflow-hidden"
                  style={{
                    background: week === step.week ? 'var(--fg)' : 'var(--surface-2)',
                    borderColor: week === step.week ? 'var(--fg)' : 'var(--border)',
                  }}
                >
                  {weekSessions.length > 0 && !isWeekDone && (
                    <div
                      className="absolute inset-y-0 left-0 bg-blue-500/30"
                      style={{ width: `${(weekSessions.length / 4) * 100}%` }}
                    />
                  )}
                  {isWeekDone && <div className="absolute inset-0 bg-emerald-500/40" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-4">
            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-xl"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              onClick={() => setDay(Math.max(1, day - 1))}
            >
              <ChevronLeft size={18} style={{ color: 'var(--fg)' }} />
            </Button>

            <div className="flex-1 text-center">
              <div className="flex items-center justify-center gap-2 mb-0.5">
                <span className="text-[17px] font-medium block leading-tight">
                  {template.title}
                </span>
                {isCompleted && (
                  <div className="h-4 w-4 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                    <Check size={10} className="text-white" strokeWidth={4} />
                  </div>
                )}
              </div>
              <span
                className="block text-[10px] font-medium uppercase tracking-[0.12em]"
                style={{ color: 'var(--muted)' }}
              >
                {template.mainExercise} Focus
                {isCompleted && <span className="ml-1 text-emerald-600 font-bold">· Done</span>}
              </span>
            </div>

            <Button
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-xl"
              style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              onClick={() => setDay(Math.min(4, day + 1))}
            >
              <ChevronRight size={18} style={{ color: 'var(--fg)' }} />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-4">
        <div className="space-y-3">
          {template.exercises.map((ex, i) => (
            <div
              key={i}
              className="rounded-2xl p-4 border flex items-center gap-4"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            >
              <div
                className="h-10 w-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              >
                <Dumbbell size={16} style={{ color: 'var(--muted)' }} />
              </div>
              <div className="flex-1">
                <span className="text-[14px] font-medium block leading-tight">{ex.name}</span>
                <span
                  className="text-[10px] font-mono font-medium block mt-0.5"
                  style={{ color: 'var(--muted)' }}
                >
                  {ex.sets} sets · {ex.reps} reps ·{' '}
                  {typeof ex.weight === 'number' ? `+${ex.weight}kg` : ex.weight}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="px-5 pb-32 pt-4">
        <Button
          className="w-full max-w-sm mx-auto h-14 rounded-2xl font-medium uppercase tracking-[0.2em] text-[11px] active:scale-95 transition-all shadow-xl flex"
          style={{ background: 'var(--fg)', color: 'var(--bg)' }}
          onClick={() => {
            if (profile) startWorkout(template, week, day, bodyWeight, profile.user_id);
          }}
        >
          <Play size={16} className="mr-3 fill-current" />
          Start Session
        </Button>
      </div>
    </div>
  );
}

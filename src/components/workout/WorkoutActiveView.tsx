'use client';

import React from 'react';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { WorkoutHeader } from './WorkoutHeader';
import { ExerciseCard } from './ExerciseCard';
import { RestTimer } from './RestTimer';

export function WorkoutActiveView() {
  const { activeWorkout } = useWorkoutStore();

  if (!activeWorkout) return null;

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      <WorkoutHeader />

      <div className="flex-1 overflow-y-auto px-5 pt-4 pb-48">
        <div className="space-y-4">
          {activeWorkout.exercises.map((ex) => (
            <ExerciseCard key={ex.id} exercise={ex} />
          ))}
        </div>
      </div>

      <RestTimer />
    </div>
  );
}

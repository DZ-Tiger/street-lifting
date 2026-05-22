'use client';

import React from 'react';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { WorkoutSelectionView } from './WorkoutSelectionView';
import { WorkoutActiveView } from './WorkoutActiveView';

export function WorkoutView() {
  const { activeWorkout } = useWorkoutStore();

  if (activeWorkout) {
    return <WorkoutActiveView />;
  }

  return <WorkoutSelectionView />;
}

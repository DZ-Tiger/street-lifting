import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { calculate1RM, ExerciseType, SessionTemplate } from '@/lib/exercise';
import { dbService } from '@/lib/sync/dbService';
import { useStore } from './useStore';

export interface ActiveSet {
  id: string;
  reps: number;
  addedWeight: number;
  bodyWeight: number;
  rpe: number | null;
  isCompleted: boolean;
  timestamp: string;
}

export interface ActiveExercise {
  id: string;
  name: string;
  type: ExerciseType;
  sets: ActiveSet[];
}

export interface ActiveWorkout {
  id: string;
  title: string;
  startTime: string;
  exercises: ActiveExercise[];
  weekNumber: number;
  dayNumber: number;
}

interface WorkoutState {
  activeWorkout: ActiveWorkout | null;
  selectedWeek: number;
  selectedDay: number;
  restTimer: {
    isActive: boolean;
    duration: number;
    startTime: number | null;
  };

  setSelectedWeek: (week: number) => void;
  setSelectedDay: (day: number) => void;
  startWorkout: (
    template: SessionTemplate,
    week: number,
    day: number,
    bodyWeight: number,
    userId: string
  ) => Promise<void>;
  updateSet: (exerciseId: string, setId: string, updates: Partial<ActiveSet>) => void;
  addSet: (exerciseId: string) => void;
  removeSet: (exerciseId: string, setId: string) => void;
  toggleSet: (exerciseId: string, setId: string, userId: string) => Promise<void>;
  finishWorkout: (userId: string) => Promise<void>;
  cancelWorkout: () => void;

  // Timer actions
  startRestTimer: (duration: number) => void;
  stopRestTimer: () => void;
}

export const useWorkoutStore = create<WorkoutState>()(
  persist(
    (set, get) => ({
      activeWorkout: null,
      selectedWeek: 1,
      selectedDay: 1,
      restTimer: {
        isActive: false,
        duration: 90,
        startTime: null,
      },

      setSelectedWeek: (week) => set({ selectedWeek: week }),
      setSelectedDay: (day) => set({ selectedDay: day }),

      startWorkout: async (template, week, day, bodyWeight, userId) => {
        const workoutId = crypto.randomUUID();
        const dateIso = new Date().toISOString();

        // 1. Immediately create session header to satisfy Foreign Key constraints for real-time logs
        await dbService.perform('completed_sessions', 'INSERT', {
          id: workoutId,
          user_id: userId,
          week_number: week,
          day_number: day,
          date: dateIso,
          total_volume: 0,
        });

        const exercises: ActiveExercise[] = template.exercises.map((ex) => {
          const exerciseId = crypto.randomUUID();
          // Pre-fill sets based on template string (e.g., "3-5" -> 3 sets)
          const setMatch = ex.sets.match(/^(\d+)/);
          const numSets = setMatch ? parseInt(setMatch[1], 10) : 3;

          const sets: ActiveSet[] = Array.from({ length: numSets }).map(() => ({
            id: crypto.randomUUID(),
            reps: typeof ex.reps === 'string' ? parseInt(ex.reps, 10) || 5 : ex.reps,
            addedWeight: typeof ex.weight === 'number' ? ex.weight : 0,
            bodyWeight,
            rpe: null,
            isCompleted: false,
            timestamp: new Date().toISOString(),
          }));

          return {
            id: exerciseId,
            name: ex.name,
            type: template.mainExercise, // Simplification: assume main exercise type for categories
            sets,
          };
        });

        set({
          activeWorkout: {
            id: workoutId,
            title: template.title,
            startTime: dateIso,
            exercises,
            weekNumber: week,
            dayNumber: day,
          },
        });
      },

      updateSet: (exerciseId, setId, updates) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== exerciseId) return ex;
                return {
                  ...ex,
                  sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...updates } : s)),
                };
              }),
            },
          };
        });
      },

      addSet: (exerciseId) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== exerciseId) return ex;
                const lastSet = ex.sets[ex.sets.length - 1];
                const newSet: ActiveSet = {
                  id: crypto.randomUUID(),
                  reps: lastSet?.reps ?? 5,
                  addedWeight: lastSet?.addedWeight ?? 0,
                  bodyWeight: lastSet?.bodyWeight ?? 75,
                  rpe: null,
                  isCompleted: false,
                  timestamp: new Date().toISOString(),
                };
                return { ...ex, sets: [...ex.sets, newSet] };
              }),
            },
          };
        });
      },

      removeSet: (exerciseId, setId) => {
        set((state) => {
          if (!state.activeWorkout) return state;
          return {
            activeWorkout: {
              ...state.activeWorkout,
              exercises: state.activeWorkout.exercises.map((ex) => {
                if (ex.id !== exerciseId) return ex;
                return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
              }),
            },
          };
        });
      },

      toggleSet: async (exerciseId, setId, userId) => {
        const state = get();
        if (!state.activeWorkout) return;

        const exercise = state.activeWorkout.exercises.find((e) => e.id === exerciseId);
        const setItem = exercise?.sets.find((s) => s.id === setId);
        if (!exercise || !setItem) return;

        const newStatus = !setItem.isCompleted;

        // Optimistic UI update
        state.updateSet(exerciseId, setId, { isCompleted: newStatus });

        if (newStatus) {
          const totalWeight = setItem.bodyWeight + setItem.addedWeight;
          const calculated1RM = calculate1RM(totalWeight, setItem.reps);

          // If completed, trigger DB insert
          await dbService.perform('exercise_logs', 'INSERT', {
            id: setItem.id, // Keep consistent UUID
            session_id: state.activeWorkout.id,
            user_id: userId,
            exercise_name: exercise.name,
            body_weight_used: setItem.bodyWeight,
            added_weight: setItem.addedWeight,
            total_weight: totalWeight,
            reps: setItem.reps,
            rpe: setItem.rpe,
            calculated_1rm: calculated1RM,
            is_pr: false,
            date: new Date().toISOString(),
          });

          // Start rest timer automatically
          state.startRestTimer(90);
        } else {
          // If uncompleted, trigger DB delete
          await dbService.perform('exercise_logs', 'DELETE', { id: setItem.id });
          state.stopRestTimer();
        }

        // Refresh global store to sync Progression view
        useStore.getState().fetchTrainingLogs();
      },

      finishWorkout: async (userId) => {
        const state = get();
        if (!state.activeWorkout) return;

        const totalVolume = state.activeWorkout.exercises.reduce((acc, ex) => {
          return (
            acc +
            ex.sets.reduce((setAcc, s) => {
              if (!s.isCompleted) return setAcc;
              return setAcc + (s.bodyWeight + s.addedWeight) * s.reps;
            }, 0)
          );
        }, 0);

        // Update the existing session with final volume
        await dbService.perform('completed_sessions', 'UPDATE', {
          id: state.activeWorkout.id,
          user_id: userId,
          total_volume: totalVolume,
        });

        set({ activeWorkout: null });
        get().stopRestTimer();

        // Advance to next session
        const currentWeek = state.activeWorkout.weekNumber;
        const currentDay = state.activeWorkout.dayNumber;
        let nextDay = currentDay + 1;
        let nextWeek = currentWeek;

        if (nextDay > 4) {
          nextDay = 1;
          nextWeek = currentWeek + 1;
        }

        if (nextWeek <= 9) {
          set({ selectedWeek: nextWeek, selectedDay: nextDay });
        }

        // Refresh global store
        useStore.getState().fetchTrainingLogs();
      },

      cancelWorkout: () => {
        set({ activeWorkout: null });
        get().stopRestTimer();
      },

      startRestTimer: (duration) => {
        set({
          restTimer: {
            isActive: true,
            duration,
            startTime: Date.now(),
          },
        });
      },

      stopRestTimer: () => {
        set({
          restTimer: {
            isActive: false,
            duration: 90,
            startTime: null,
          },
        });
      },
    }),
    {
      name: 'street-flow-active-workout',
    }
  )
);

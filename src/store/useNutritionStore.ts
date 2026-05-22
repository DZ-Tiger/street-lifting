import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { caloriesFromMacros } from '@/lib/nutrition';
import { supabase } from '@/lib/supabase';
import { dbService } from '@/lib/sync/dbService';

export type { Gender, GoalType, NutritionTargets, ActivityLevel } from '@/lib/nutrition';
export {
  calculateTargets,
  calculateBMR,
  calculateTDEE,
  GOAL_LABELS,
  ACTIVITY_OPTIONS,
  normalizeGender,
  normalizeGoal,
  caloriesFromMacros,
} from '@/lib/nutrition';

export interface MacroSet {
  protein: number;
  carbs: number;
  fat: number;
}

export interface Micronutrient {
  name: string;
  amount: string;
}

export interface HistoryItem {
  id: string;
  time: string;
  timestamp: number;
  mealName: string;
  calories: number;
  macros: MacroSet;
  micros: Micronutrient[];
  portion: number;
  baseCalories?: number;
  baseMacros?: MacroSet;
  estimatedWeightGrams?: number;
}

interface NutritionState {
  meals: HistoryItem[];
  addMeal: (meal: HistoryItem, userId: string) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  updateMealPortion: (id: string, newPortion: number) => Promise<void>;
  updateMealMacros: (id: string, newMacros: MacroSet) => Promise<void>;
  fetchMeals: (userId: string) => Promise<void>;
}

type DbRow = {
  id: string;
  created_at: string;
  meal_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  micros: Micronutrient[] | null;
};

export const useNutritionStore = create<NutritionState>()(
  persist(
    (set, get) => ({
      meals: [],

      addMeal: async (meal, userId) => {
        // Optimistic UI
        set((state) => ({
          meals: [meal, ...state.meals],
        }));

        await dbService.perform('nutrition_logs', 'INSERT', {
          id: meal.id,
          user_id: userId,
          meal_name: meal.mealName,
          calories: meal.calories,
          protein: meal.macros.protein,
          carbs: meal.macros.carbs,
          fat: meal.macros.fat,
          micros: meal.micros,
          created_at: new Date(meal.timestamp).toISOString(),
        });
      },

      removeMeal: async (id) => {
        set((state) => ({
          meals: state.meals.filter((m) => m.id !== id),
        }));

        await dbService.perform('nutrition_logs', 'DELETE', { id });
      },

      updateMealPortion: async (id, newPortion) => {
        const meal = get().meals.find((m) => m.id === id);
        if (!meal) return;

        const safePortion = meal.portion === 0 ? 1 : meal.portion;
        const baseCalories = meal.baseCalories ?? meal.calories / safePortion;
        const baseProtein = meal.baseMacros?.protein ?? meal.macros.protein / safePortion;
        const baseCarbs = meal.baseMacros?.carbs ?? meal.macros.carbs / safePortion;
        const baseFat = meal.baseMacros?.fat ?? meal.macros.fat / safePortion;

        const updatedCalories = Math.round(baseCalories * newPortion);
        const updatedProtein = Math.round(baseProtein * newPortion);
        const updatedCarbs = Math.round(baseCarbs * newPortion);
        const updatedFat = Math.round(baseFat * newPortion);

        set((state) => ({
          meals: state.meals.map((m) => {
            if (m.id !== id) return m;
            return {
              ...m,
              portion: newPortion,
              calories: updatedCalories,
              macros: { protein: updatedProtein, carbs: updatedCarbs, fat: updatedFat },
              baseCalories,
              baseMacros: { protein: baseProtein, carbs: baseCarbs, fat: baseFat },
            };
          }),
        }));

        await dbService.perform('nutrition_logs', 'UPDATE', {
          id,
          calories: updatedCalories,
          protein: updatedProtein,
          carbs: updatedCarbs,
          fat: updatedFat,
        });
      },

      updateMealMacros: async (id, newMacros) => {
        const meal = get().meals.find((m) => m.id === id);
        if (!meal) return;

        const newBaseCalories = caloriesFromMacros(
          newMacros.protein,
          newMacros.carbs,
          newMacros.fat
        );
        const updatedCalories = Math.round(newBaseCalories * meal.portion);
        const updatedProtein = Math.round(newMacros.protein * meal.portion);
        const updatedCarbs = Math.round(newMacros.carbs * meal.portion);
        const updatedFat = Math.round(newMacros.fat * meal.portion);

        set((state) => ({
          meals: state.meals.map((m) => {
            if (m.id !== id) return m;
            return {
              ...m,
              calories: updatedCalories,
              macros: { protein: updatedProtein, carbs: updatedCarbs, fat: updatedFat },
              baseCalories: newBaseCalories,
              baseMacros: newMacros,
            };
          }),
        }));

        await dbService.perform('nutrition_logs', 'UPDATE', {
          id,
          calories: updatedCalories,
          protein: updatedProtein,
          carbs: updatedCarbs,
          fat: updatedFat,
        });
      },

      fetchMeals: async (userId) => {
        try {
          const { data, error } = await supabase
            .from('nutrition_logs')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

          if (error || !data) return;

          const meals: HistoryItem[] = (data as DbRow[]).map((row) => {
            const createdAt = new Date(row.created_at);
            return {
              id: row.id,
              time: createdAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
              timestamp: createdAt.getTime(),
              mealName: row.meal_name,
              calories: row.calories,
              macros: { protein: row.protein, carbs: row.carbs, fat: row.fat },
              micros: row.micros ?? [],
              portion: 1,
              baseCalories: row.calories,
              baseMacros: { protein: row.protein, carbs: row.carbs, fat: row.fat },
            };
          });

          set({ meals });
        } catch (err: unknown) {
          const error = err as Error;
          if (error.message?.includes('fetch') || !navigator.onLine) {
            console.warn('Offline mode: Could not fetch meals, using persisted state.');
          } else {
            console.error('Error fetching meals:', error);
          }
        }
      },
    }),
    {
      name: 'street-flow-nutrition-storage',
    }
  )
);

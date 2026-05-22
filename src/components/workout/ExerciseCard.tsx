'use client';

import React from 'react';
import { ActiveExercise, useWorkoutStore } from '@/store/useWorkoutStore';
import { useStore } from '@/store/useStore';
import { NumberStepper } from './NumberStepper';
import { Check, Trash2, PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';

interface ExerciseCardProps {
  exercise: ActiveExercise;
}

export function ExerciseCard({ exercise }: ExerciseCardProps) {
  const { profile } = useStore();
  const { updateSet, toggleSet, addSet, removeSet } = useWorkoutStore();

  if (!profile) return null;

  return (
    <div
      className="mb-6 rounded-2xl border overflow-hidden shadow-sm"
      style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
    >
      <div
        className="border-b px-4 py-3 flex flex-row items-center justify-between"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <span
          className="text-[11px] font-medium uppercase tracking-[0.16em]"
          style={{ color: 'var(--fg)' }}
        >
          {exercise.name}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-[10px] font-medium uppercase tracking-widest px-2"
          style={{ color: 'var(--fg)' }}
          onClick={() => addSet(exercise.id)}
        >
          <PlusCircle size={14} className="mr-1.5" />
          Set
        </Button>
      </div>
      <div className="p-0">
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <AnimatePresence initial={false}>
            {exercise.sets.map((set, index) => (
              <motion.div
                key={set.id}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="p-4 relative"
                style={{ background: set.isCompleted ? 'var(--surface-2)' : 'var(--bg)' }}
              >
                <div className="flex items-center justify-between mb-4">
                  <span
                    className="text-[9px] font-medium uppercase tracking-[0.2em]"
                    style={{ color: 'var(--muted)' }}
                  >
                    Set {index + 1}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    style={{ color: 'var(--ink-3)' }}
                    onClick={() => removeSet(exercise.id, set.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-5">
                  <NumberStepper
                    label="Reps"
                    value={set.reps}
                    onChange={(val) => updateSet(exercise.id, set.id, { reps: val })}
                    min={0}
                  />
                  <NumberStepper
                    label="Added weight"
                    value={set.addedWeight}
                    step={2.5}
                    unit="kg"
                    onChange={(val) => updateSet(exercise.id, set.id, { addedWeight: val })}
                    min={0}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <div
                    className="flex-1 rounded-xl px-4 py-2 border border-dashed flex flex-col justify-center"
                    style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                  >
                    <span
                      className="text-[8px] font-medium uppercase tracking-widest block mb-1"
                      style={{ color: 'var(--muted)' }}
                    >
                      Total Load
                    </span>
                    <span
                      className="text-[13px] font-mono font-medium"
                      style={{ color: 'var(--ink-2)' }}
                    >
                      {set.bodyWeight} (BW) + {set.addedWeight} ={' '}
                      <span style={{ color: 'var(--fg)', fontWeight: 700 }}>
                        {set.bodyWeight + set.addedWeight}
                      </span>{' '}
                      kg
                    </span>
                  </div>

                  <Button
                    onClick={() => toggleSet(exercise.id, set.id, profile.user_id)}
                    className="h-12 w-14 rounded-xl transition-all active:scale-95 shadow-lg"
                    style={{
                      background: set.isCompleted ? 'var(--fg)' : 'var(--surface-2)',
                      color: set.isCompleted ? 'var(--bg)' : 'var(--fg)',
                      boxShadow: set.isCompleted ? '0 10px 15px -3px rgba(0,0,0,0.1)' : 'none',
                      border: set.isCompleted ? 'none' : '1px solid var(--border)',
                    }}
                  >
                    <Check size={22} strokeWidth={2.5} />
                  </Button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { Timer, Trophy, XCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';

export function WorkoutHeader() {
  const { activeWorkout, finishWorkout, cancelWorkout } = useWorkoutStore();
  const { profile } = useStore();
  const [elapsed, setElapsed] = useState('00:00');

  useEffect(() => {
    if (!activeWorkout) return;

    const interval = setInterval(() => {
      const start = new Date(activeWorkout.startTime).getTime();
      const now = Date.now();
      const diff = Math.floor((now - start) / 1000);

      const mins = Math.floor(diff / 60);
      const secs = diff % 60;
      setElapsed(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeWorkout]);

  if (!activeWorkout || !profile) return null;

  return (
    <div
      className="sticky top-0 z-40 border-b px-5 pt-3 pb-4 shrink-0"
      style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex flex-col">
          <span
            className="text-[10px] font-medium uppercase tracking-[0.28em] mb-1"
            style={{ color: 'var(--muted)' }}
          >
            Active Session
          </span>
          <h1 className="text-[18px] font-medium tracking-tight leading-none">
            {activeWorkout.title}
          </h1>
        </div>

        <div
          className="rounded-xl px-3 py-1.5 flex items-center gap-2 border shadow-sm"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <Timer size={14} style={{ color: 'var(--fg)' }} />
          <span
            className="text-sm font-mono font-medium leading-none"
            style={{ color: 'var(--fg)' }}
          >
            {elapsed}
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        <Dialog>
          <DialogTrigger
            render={
              <Button
                className="flex-1 h-11 rounded-xl font-medium uppercase tracking-[0.16em] text-[10px] transition-all active:scale-[0.98] shadow-sm"
                style={{ background: 'var(--fg)', color: 'var(--bg)' }}
              >
                <Trophy size={14} className="mr-2" />
                Finish Workout
              </Button>
            }
          />
          <DialogContent
            className="rounded-3xl border"
            style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <DialogHeader>
              <DialogTitle style={{ color: 'var(--fg)' }}>Finish Workout?</DialogTitle>
              <DialogDescription style={{ color: 'var(--muted)' }}>
                Your completed sets will be saved to your progress history.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <DialogClose
                render={
                  <Button
                    variant="outline"
                    className="rounded-xl h-11 text-[11px] font-medium uppercase tracking-widest"
                    style={{
                      borderColor: 'var(--border)',
                      background: 'var(--bg)',
                      color: 'var(--fg)',
                    }}
                  >
                    Keep training
                  </Button>
                }
              />
              <Button
                className="rounded-xl h-11 text-[11px] font-medium uppercase tracking-widest"
                style={{ background: 'var(--fg)', color: 'var(--bg)' }}
                onClick={() => finishWorkout(profile.user_id)}
              >
                Save & Finish
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog>
          <DialogTrigger
            render={
              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11 rounded-xl border transition-all active:scale-95"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--muted)',
                }}
              >
                <XCircle size={18} />
              </Button>
            }
          />
          <DialogContent
            className="rounded-3xl border"
            style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <DialogHeader>
              <DialogTitle style={{ color: 'var(--fg)' }}>Discard session?</DialogTitle>
              <DialogDescription style={{ color: 'var(--muted)' }}>
                Warning: Validated sets will remain in your history, but the session itself
                won&apos;t be marked as complete.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <DialogClose
                render={
                  <Button
                    variant="outline"
                    className="rounded-xl h-11 text-[11px] font-medium uppercase tracking-widest"
                    style={{
                      borderColor: 'var(--border)',
                      background: 'var(--bg)',
                      color: 'var(--fg)',
                    }}
                  >
                    Stay
                  </Button>
                }
              />
              <Button
                className="rounded-xl h-11 text-[11px] font-medium uppercase tracking-widest"
                style={{ background: 'var(--destructive)', color: 'var(--destructive-foreground)' }}
                onClick={cancelWorkout}
              >
                Discard
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

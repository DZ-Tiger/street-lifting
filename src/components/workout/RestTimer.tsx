'use client';

import React, { useEffect, useState } from 'react';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Timer, BellRing, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function RestTimer() {
  const { restTimer, stopRestTimer } = useWorkoutStore();
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (!restTimer.isActive || !restTimer.startTime) return;

    const tick = () => {
      const elapsed = Math.floor((Date.now() - restTimer.startTime!) / 1000);
      const remaining = Math.max(0, restTimer.duration - elapsed);
      setTimeLeft(remaining);

      if (remaining === 0) {
        // Vibrations for mobile if supported
        if (typeof window !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([200, 100, 200]);
        }
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [restTimer]);

  const progress = (timeLeft / restTimer.duration) * 100;

  return (
    <AnimatePresence>
      {restTimer.isActive && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[320px]"
        >
          <div
            className="rounded-[2.5rem] p-5 border shadow-2xl overflow-hidden relative"
            style={{ background: 'var(--fg)', borderColor: 'var(--border)' }}
          >
            {/* Progress Bar Background */}
            <div
              className="absolute bottom-0 left-0 h-1 w-full opacity-20"
              style={{ background: 'var(--bg)' }}
            />
            <motion.div
              className="absolute bottom-0 left-0 h-1"
              style={{ background: 'var(--bg)' }}
              initial={{ width: '100%' }}
              animate={{ width: `${progress}%` }}
              transition={{ ease: 'linear' }}
            />

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`p-2.5 rounded-2xl transition-colors ${timeLeft === 0 ? 'bg-red-500 animate-pulse' : ''}`}
                  style={{ background: timeLeft === 0 ? undefined : 'rgba(255,255,255,0.1)' }}
                >
                  {timeLeft === 0 ? (
                    <BellRing size={20} className="text-white" />
                  ) : (
                    <Timer size={20} style={{ color: 'var(--bg)' }} />
                  )}
                </div>
                <div className="flex flex-col">
                  <span
                    className="text-[9px] font-medium uppercase tracking-[0.2em]"
                    style={{ color: 'rgba(255,255,255,0.5)' }}
                  >
                    Rest
                  </span>
                  <span
                    className={`text-2xl font-mono font-medium leading-none ${timeLeft === 0 ? 'text-red-400' : ''}`}
                    style={{ color: timeLeft === 0 ? undefined : 'var(--bg)' }}
                  >
                    {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                  </span>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={stopRestTimer}
                className="rounded-full h-10 w-10 transition-colors"
                style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)' }}
              >
                <X size={18} />
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

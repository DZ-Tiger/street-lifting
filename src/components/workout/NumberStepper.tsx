import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NumberStepperProps {
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  label?: string;
  unit?: string;
}

export function NumberStepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  label,
  unit,
}: NumberStepperProps) {
  const handleDecrement = () => {
    onChange(Math.max(min, Math.round((value - step) * 100) / 100));
  };

  const handleIncrement = () => {
    onChange(Math.min(max, Math.round((value + step) * 100) / 100));
  };

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <span
          className="text-[9px] uppercase tracking-widest font-medium ml-1"
          style={{ color: 'var(--muted)' }}
        >
          {label}
        </span>
      )}
      <div
        className="flex items-center gap-1 rounded-2xl p-1 border shadow-sm"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-xl active:scale-90 transition-transform border"
          style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--fg)' }}
          onClick={handleDecrement}
        >
          <Minus size={16} />
        </Button>

        <div className="flex-1 flex items-baseline justify-center gap-1 min-w-[50px] px-1">
          <span
            className="text-lg font-mono font-medium leading-none"
            style={{ color: 'var(--fg)' }}
          >
            {value}
          </span>
          {unit && (
            <span className="text-[9px] font-medium uppercase" style={{ color: 'var(--muted)' }}>
              {unit}
            </span>
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 rounded-xl active:scale-90 transition-transform border"
          style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--fg)' }}
          onClick={handleIncrement}
        >
          <Plus size={16} />
        </Button>
      </div>
    </div>
  );
}

'use client';

import React, { useState, useMemo, useEffect, ReactNode } from 'react';
import Image from 'next/image';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import { useStore, getSessionTemplate, ExerciseType, UserProfile } from '@/store/useStore';
import { useNutritionStore } from '@/store/useNutritionStore';
import { calculateTargets, NutritionTargets } from '@/lib/nutrition';
import { calculateAge, useIsHydrated } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { OnboardingWizard } from '@/components/OnboardingWizard';
import { ProfileSettingsDialog } from '@/components/ProfileSettingsDialog';
import { NutritionScreen } from '@/app/nutrition/scanner/page';
import { WorkoutView } from '@/components/workout/WorkoutView';
import ProgressionView from '@/components/ProgressionView';
import { SKINS, SkinKey, SKIN_STORAGE_KEY, applySkin } from '@/lib/useSkin';
import {
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Home,
  Loader2,
  Play,
  Settings2 as SettingsIcon,
  TrendingUp,
  User,
  Utensils,
  LucideIcon,
} from 'lucide-react';

/* ─────────────────────── Micro-components ─────────────────────── */

const NL = ({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) => (
  <span
    className={`text-[10px] font-medium uppercase tracking-[0.16em] ${className}`}
    style={{ color: 'var(--muted)', ...style }}
  >
    {children}
  </span>
);

const NN = ({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) => (
  <span
    className={`font-mono tabular-nums ${className}`}
    style={{
      fontFamily: 'var(--font-geist-mono, ui-monospace, monospace)',
      fontFeatureSettings: '"tnum" 1, "ss01" 1',
      ...style,
    }}
  >
    {children}
  </span>
);

const SHeader = ({ title, right }: { title: string; right?: ReactNode }) => (
  <div
    className="flex items-center justify-between px-5 pt-3 pb-4 shrink-0"
    style={{ background: 'var(--bg)' }}
  >
    <div
      className="text-[11px] font-medium uppercase tracking-[0.28em]"
      style={{ color: 'var(--fg)' }}
    >
      {title}
    </div>
    {right ?? <div className="h-11 w-11" />}
  </div>
);

/* ─────────────────────── SmallRing ─────────────────────── */

const SmallRing = ({ pct }: { pct: number }) => {
  const r = 24;
  const s = 2.5;
  const C = 2 * Math.PI * r;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--border)" strokeWidth={s} />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="var(--fg)"
        strokeWidth={s}
        strokeLinecap="round"
        strokeDasharray={C}
        strokeDashoffset={C - Math.min(pct, 1) * C}
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
};

/* ─────────────────────── Bottom Nav ─────────────────────── */

type AppView = 'home' | 'workout' | 'nutrition' | 'progress' | 'profile';

const NAV_ITEMS: { k: AppView; l: string; i: LucideIcon }[] = [
  { k: 'home', l: 'Home', i: Home },
  { k: 'workout', l: 'Work', i: Dumbbell },
  { k: 'nutrition', l: 'Eat', i: Utensils },
  { k: 'progress', l: 'Stat', i: TrendingUp },
  { k: 'profile', l: 'User', i: User },
];

// Geometry of the bar — buttons are h-12/w-12 (48px) laid out with gap-1 (4px)
// inside a p-1 (4px) container, so the selector advances NAV_STEP per tab.
const NAV_TAB = 48;
const NAV_GAP = 4;
const NAV_PAD = 4;
const NAV_STEP = NAV_TAB + NAV_GAP; // 52px between adjacent tab origins

const clampIndex = (i: number, max: number) => Math.max(0, Math.min(max, i));

// Light haptic tick. Absent on iOS Safari, so guard it — there it's a silent no-op.
const navHaptic = (ms: number) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(ms);
  }
};

const BottomNav = ({ active, onNav }: { active: AppView; onNav: (v: AppView) => void }) => {
  const items = NAV_ITEMS;
  const lastIndex = items.length - 1;
  const activeIndex = Math.max(
    0,
    items.findIndex((it) => it.k === active)
  );

  const x = useMotionValue(activeIndex * NAV_STEP);
  const [dragging, setDragging] = useState(false);
  const [hoverIndex, setHoverIndex] = useState(activeIndex);

  // Spring the selector to the active tab whenever the view changes via a tap
  // (or once a drag commits). Skipped while a finger is actively dragging so the
  // pill stays glued to the touch point.
  useEffect(() => {
    if (dragging) return;
    const controls = animate(x, activeIndex * NAV_STEP, {
      type: 'spring',
      bounce: 0.2,
      duration: 0.6,
    });
    return () => controls.stop();
  }, [activeIndex, dragging, x]);

  const litIndex = dragging ? hoverIndex : activeIndex;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pointer-events-none"
      style={{ paddingBottom: 'calc(var(--safe-bottom) + 1.25rem)' }}
    >
      <nav
        className="relative flex items-center gap-1 p-1 rounded-[2rem] border shadow-2xl pointer-events-auto"
        style={{
          background: 'rgba(var(--bg-rgb, 255,255,255), 0.65)',
          borderColor: 'var(--border)',
          // Both prefixes — iOS Safari only honours -webkit-backdrop-filter.
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
      >
        {/* Specular top edge — simulates light catching thick glass. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-4 top-px h-px"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)',
          }}
        />

        {/* Draggable selector — sits behind the icons (z-0). */}
        <motion.div
          aria-hidden
          drag="x"
          dragConstraints={{ left: 0, right: lastIndex * NAV_STEP }}
          dragElastic={0.04}
          dragMomentum={false}
          onDragStart={() => {
            setHoverIndex(activeIndex);
            setDragging(true);
            navHaptic(10);
          }}
          onDrag={() => {
            const idx = clampIndex(Math.round(x.get() / NAV_STEP), lastIndex);
            if (idx !== hoverIndex) {
              setHoverIndex(idx);
              navHaptic(6);
            }
          }}
          onDragEnd={() => {
            const idx = clampIndex(Math.round(x.get() / NAV_STEP), lastIndex);
            setDragging(false);
            onNav(items[idx].k);
          }}
          animate={{ scale: dragging ? 1.12 : 1 }}
          transition={{ type: 'spring', bounce: 0.3, duration: 0.3 }}
          className="absolute z-0 rounded-full border shadow-sm"
          style={{
            x,
            left: NAV_PAD,
            top: NAV_PAD,
            width: NAV_TAB,
            height: NAV_TAB,
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: dragging ? '0 8px 20px rgba(0,0,0,0.18)' : undefined,
            touchAction: 'none',
          }}
        />

        {items.map((item, i) => {
          const isLit = litIndex === i;
          const isActiveTab = activeIndex === i;
          return (
            <button
              key={item.k}
              onClick={() => onNav(item.k)}
              className="relative z-10 flex items-center justify-center h-12 w-12 rounded-full transition-transform active:scale-90"
              style={{
                color: isLit ? 'var(--fg)' : 'var(--muted)',
                // The active tab overlaps the pill; make it transparent to pointer
                // events so a press there lands on the pill and starts a drag.
                pointerEvents: isActiveTab ? 'none' : 'auto',
              }}
              aria-label={item.l}
              aria-current={isActiveTab ? 'page' : undefined}
            >
              <item.i size={20} strokeWidth={isLit ? 2.5 : 2} className="relative z-10" />
            </button>
          );
        })}
      </nav>
    </div>
  );
};

/* ─────────────────────── Home Screen ─────────────────────── */

interface HomeProps {
  profile: UserProfile | null;
  onNav: (v: AppView) => void;
  completedSessionDates: string[];
  template: ReturnType<typeof getSessionTemplate>;
  nutritionTotals: { calories: number; protein: number; carbs: number; fat: number };
  nutritionTargets: NutritionTargets;
  currentWeek: number;
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const HomeScreen = ({
  profile,
  onNav,
  completedSessionDates,
  template,
  nutritionTotals,
  nutritionTargets,
  currentWeek,
}: HomeProps) => {
  const today = new Date();
  const greetingName =
    profile?.display_name || (profile?.gender === 'female' ? 'Athlete' : 'Champion');
  const remaining = Math.max(0, nutritionTargets.targetCalories - nutritionTotals.calories);

  const last7 = Array.from({ length: 7 }).map((_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - 6 + i);
    const dateStr = date.toISOString().split('T')[0];
    const done = completedSessionDates.some((d) => d.startsWith(dateStr));
    return { day: DAY_LETTERS[date.getDay()], done };
  });

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      <SHeader
        title="Dashboard"
        right={
          <div
            className="flex items-center gap-2 px-2.5 py-1 rounded-full border"
            style={{ borderColor: 'var(--border)' }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full animate-pulse"
              style={{ background: 'var(--fg)' }}
            />
            <NL className="text-[8px] tracking-[0.22em]">LIVE</NL>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto pb-32 pt-2">
        <div className="px-5 mb-8">
          <NL className="block mb-2">Welcome back</NL>
          <h2 className="text-[28px] font-medium leading-none tracking-tight">{greetingName}</h2>
        </div>

        <div
          className="mx-5 mb-8 border rounded-2xl p-4"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <div className="flex items-center justify-between mb-3">
            <NL>7-day activity</NL>
            <NN className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {last7.filter((d) => d.done).length} / 7
            </NN>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {last7.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <div
                  className="h-9 rounded-md w-full border"
                  style={
                    d.done
                      ? { background: 'var(--fg)', borderColor: 'var(--fg)' }
                      : { borderColor: 'var(--border)' }
                  }
                />
                <NL className="text-[8px]">{d.day}</NL>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNav('workout')}
          className="block w-full text-left px-5 mb-8"
        >
          <div className="mb-2 flex items-center justify-between">
            <NL>Today&apos;s session</NL>
            <NN className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {template.exercises.length} exercises
            </NN>
          </div>
          <div
            className="border rounded-3xl p-6 transition hover:opacity-80 relative overflow-hidden"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <div className="flex items-center justify-between relative z-10">
              <div>
                <div className="text-[22px] font-medium leading-tight">{template.title}</div>
                <NN className="block mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                  {template.mainExercise} · {template.exercises.length} lifts
                </NN>
              </div>
              <div
                className="h-12 w-12 rounded-full flex items-center justify-center shrink-0"
                style={{ background: 'var(--fg)', color: 'var(--bg)' }}
              >
                <Play size={18} strokeWidth={1.75} />
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNav('nutrition')}
          className="block w-full text-left px-5 mb-8"
        >
          <div className="mb-2 flex items-center justify-between">
            <NL>Nutrition</NL>
            <ChevronRight size={14} style={{ color: 'var(--muted)' }} />
          </div>
          <div
            className="border rounded-3xl p-6 flex items-center gap-6"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <SmallRing
              pct={
                nutritionTargets.targetCalories > 0
                  ? nutritionTotals.calories / nutritionTargets.targetCalories
                  : 0
              }
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-1.5">
                <NN className="text-[24px] font-medium leading-none" style={{ color: 'var(--fg)' }}>
                  {nutritionTotals.calories.toLocaleString('en-US')}
                </NN>
                <NN className="text-[10px]" style={{ color: 'var(--muted)' }}>
                  / {nutritionTargets.targetCalories.toLocaleString('en-US')} kcal
                </NN>
              </div>
              <NN className="block mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                {remaining} remaining
              </NN>
              <div className="mt-3 flex gap-2">
                {[
                  {
                    l: 'P',
                    v: nutritionTotals.protein,
                    t: nutritionTargets.targetProtein,
                    shade: 'var(--fg)',
                  },
                  {
                    l: 'C',
                    v: nutritionTotals.carbs,
                    t: nutritionTargets.targetCarbs,
                    shade: 'var(--ink-2)',
                  },
                  {
                    l: 'F',
                    v: nutritionTotals.fat,
                    t: nutritionTargets.targetFat,
                    shade: 'var(--ink-3)',
                  },
                ].map((m) => {
                  const pct = m.t > 0 ? (m.v / m.t) * 100 : 0;
                  return (
                    <div key={m.l} className="flex-1">
                      <div
                        className="h-[3px] rounded-full overflow-hidden"
                        style={{ background: 'var(--surface-2)' }}
                      >
                        <div
                          className="h-full transition-all duration-700"
                          style={{ width: `${Math.min(pct, 100)}%`, background: m.shade }}
                        />
                      </div>
                      <NN className="block mt-1.5 text-[9px]" style={{ color: 'var(--muted)' }}>
                        {m.l} {m.v}g
                      </NN>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </button>

        <div className="px-5 mb-8">
          <div
            className="rounded-[2rem] p-6 border shadow-sm relative overflow-hidden"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex justify-between items-start mb-10">
              <div className="flex flex-col gap-1">
                <NL>Cycle Progression</NL>
                <div className="text-[20px] font-medium">Week {currentWeek} · Phase 1</div>
              </div>
              <div
                className="h-10 w-10 rounded-2xl border flex items-center justify-center"
                style={{ borderColor: 'var(--border)' }}
              >
                <Clock size={18} style={{ color: 'var(--muted)' }} />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <NL className="text-[9px]">Program coverage</NL>
                <NN className="text-[11px] font-medium">{Math.round((currentWeek / 9) * 100)}%</NN>
              </div>
              <div className="flex gap-1">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex-1 h-7 rounded-md border"
                    style={
                      i < currentWeek - 1
                        ? { background: 'var(--fg)', borderColor: 'var(--fg)' }
                        : i === currentWeek - 1
                          ? { borderColor: 'var(--fg)' }
                          : { borderColor: 'var(--border)' }
                    }
                  />
                ))}
              </div>
              <div className="mt-3 flex justify-between">
                <NN className="text-[9px]" style={{ color: 'var(--muted)' }}>
                  Week 1
                </NN>
                <NN className="text-[9px]" style={{ color: 'var(--muted)' }}>
                  Peak week 7
                </NN>
                <NN className="text-[9px]" style={{ color: 'var(--muted)' }}>
                  Test week 9
                </NN>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────── ProfileScreen ─────────────────────── */

const SKINS_META = [
  { k: 'mono' as SkinKey, l: 'Mono', sw: ['#ffffff', '#0f0f0e', '#8a8884'] },
  { k: 'carbon' as SkinKey, l: 'Carbon', sw: ['#0f0f0e', '#f7f6f3', '#7c7a76'] },
  { k: 'sand' as SkinKey, l: 'Sand', sw: ['#f6f3ec', '#191813', '#8a8472'] },
];

interface ProfileScreenProps {
  profile: UserProfile | null;
  bodyWeight: number;
  oneRMs: Record<ExerciseType, number>;
  skin: SkinKey;
  onSkin: (s: SkinKey) => void;
  onLogout: () => void;
  onOpenSettings: () => void;
  avatarUrl?: string | null;
}

const ONE_RM_ROWS: { label: string; key: ExerciseType }[] = [
  { label: 'Weighted Pull-up', key: 'Pull-up' },
  { label: 'Weighted Dips', key: 'Dips' },
  { label: 'Squat', key: 'Squat' },
  { label: 'Muscle-up', key: 'Muscle-up' },
];

const ProfileScreen = ({
  profile,
  bodyWeight,
  oneRMs,
  skin,
  onSkin,
  onLogout,
  onOpenSettings,
  avatarUrl,
}: ProfileScreenProps) => {
  const fallbackInitial = profile?.gender === 'female' ? 'F' : 'A';
  const initial = (profile?.display_name?.[0] || fallbackInitial).toUpperCase();
  const age = calculateAge(profile?.birth_date || '');

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      <SHeader
        title="Profile"
        right={
          <div className="flex items-center gap-1 -mr-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-11 w-11 flex items-center justify-center rounded-full transition hover:opacity-70"
              style={{ color: 'var(--fg)' }}
              aria-label="Settings"
            >
              <SettingsIcon size={18} strokeWidth={1.75} />
            </button>
          </div>
        }
      />
      <div className="flex-1 overflow-y-auto pb-32">
        <div className="px-5 mb-5 flex items-center gap-4">
          <div
            className="h-16 w-16 rounded-2xl border flex items-center justify-center shrink-0 relative overflow-hidden"
            style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
          >
            {avatarUrl ? (
              <Image src={avatarUrl} alt="Avatar" fill className="object-cover" unoptimized />
            ) : (
              <NN className="text-[22px] font-medium" style={{ color: 'var(--fg)' }}>
                {initial}
              </NN>
            )}
          </div>
          <div>
            <div className="text-[20px] font-medium leading-tight">
              {profile?.display_name || (profile?.gender === 'female' ? 'Athlete' : 'Champion')}
            </div>
            <NN className="block mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              {profile?.onboarding_completed ? 'profile complete' : 'in progress'} · {bodyWeight} kg
            </NN>
          </div>
        </div>

        <div className="px-5 mb-2">
          <NL>Measurements</NL>
        </div>
        <div
          className="mx-5 mb-5 border rounded-2xl overflow-hidden"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {[
            { label: 'Weight', value: String(bodyWeight), unit: 'kg' },
            { label: 'Height', value: String(profile?.height || '—'), unit: 'cm' },
            { label: 'Age', value: age > 0 ? String(age) : '—', unit: 'yrs' },
            {
              label: 'Sex',
              value:
                profile?.gender === 'female' ? 'Female' : profile?.gender === 'male' ? 'Male' : '—',
              unit: undefined,
            },
          ].map(({ label, value, unit }, i) => (
            <div
              key={label}
              className="flex items-center justify-between px-4 py-3.5"
              style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}
            >
              <NL>{label}</NL>
              <div className="flex items-baseline gap-1">
                <NN className="text-[14px] font-medium" style={{ color: 'var(--fg)' }}>
                  {value}
                </NN>
                {unit && <NL className="text-[9px]">{unit}</NL>}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 mb-2">
          <NL>1RM baselines</NL>
        </div>
        <div
          className="mx-5 mb-5 border rounded-2xl overflow-hidden"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {ONE_RM_ROWS.map(({ label, key }, i) => (
            <div
              key={key}
              className="flex items-center justify-between px-4 py-3.5"
              style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}
            >
              <NL>{label}</NL>
              <div className="flex items-baseline gap-1">
                <NN className="text-[14px] font-medium" style={{ color: 'var(--fg)' }}>
                  {oneRMs[key]}
                </NN>
                <NL className="text-[9px]">kg</NL>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 mb-2 flex items-center justify-between">
          <NL>Theme</NL>
          <NN className="text-[10px]" style={{ color: 'var(--muted)' }}>
            global
          </NN>
        </div>
        <div className="mx-5 mb-5 grid grid-cols-3 gap-2">
          {SKINS_META.map((s) => {
            const active = skin === s.k;
            return (
              <button
                key={s.k}
                type="button"
                onClick={() => onSkin(s.k)}
                className="p-3 rounded-2xl border transition text-left"
                style={{ borderColor: active ? 'var(--fg)' : 'var(--border)' }}
              >
                <div className="flex gap-1.5 mb-2">
                  {s.sw.map((color, i) => (
                    <div
                      key={i}
                      className="h-6 flex-1 rounded-md border"
                      style={{ background: color, borderColor: 'var(--border)' }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <NN className="text-[11px] font-medium" style={{ color: 'var(--fg)' }}>
                    {s.l}
                  </NN>
                  {active && <Check size={12} strokeWidth={2.5} style={{ color: 'var(--fg)' }} />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 mt-8">
          <button
            type="button"
            onClick={onLogout}
            className="w-full h-14 rounded-2xl border flex items-center justify-center gap-2 active:scale-95 transition"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            <span className="text-[11px] font-medium uppercase tracking-[0.2em]">Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────── Main App ─────────────────────── */

export default function App() {
  const router = useRouter();

  const {
    profile,
    completedSessions,
    loading,
    avatarUrl,
    fetchProfile,
    fetchTrainingLogs,
    signOut,
  } = useStore();

  const { meals } = useNutritionStore();

  const isHydrated = useIsHydrated();
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [currentWeek] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nutritionView, setNutritionView] = useState('dashboard');

  const [skin, setSkin] = useState<SkinKey | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = localStorage.getItem(SKIN_STORAGE_KEY) as SkinKey;
    return saved && SKINS[saved] ? saved : 'mono';
  });

  useEffect(() => {
    if (skin) {
      applySkin(skin);
    }
  }, [skin]);

  const setSkinState = (s: SkinKey) => {
    setSkin(s);
    applySkin(s);
    localStorage.setItem(SKIN_STORAGE_KEY, s);
  };

  useEffect(() => {
    fetchProfile();
    fetchTrainingLogs();
  }, [fetchProfile, fetchTrainingLogs]);

  const handleLogout = async () => {
    await signOut();
    router.push('/login');
  };

  const handleNav = (v: AppView) => {
    setCurrentView(v);
  };

  const bodyWeight = profile?.body_weight || 75;

  const oneRMs = useMemo(
    () => ({
      'Muscle-up': profile?.current_1rm_muscleup || 0,
      'Pull-up': profile?.current_1rm_pullup || 0,
      Dips: profile?.current_1rm_dips || 0,
      Squat: profile?.current_1rm_squat || 0,
    }),
    [profile]
  );

  const template = useMemo(
    () => getSessionTemplate(currentWeek, 1, oneRMs, bodyWeight),
    [currentWeek, oneRMs, bodyWeight]
  );

  const nutritionTargets = useMemo(
    () =>
      calculateTargets(
        profile?.height ?? 180,
        calculateAge(profile?.birth_date ?? ''),
        profile?.gender ?? 'male',
        profile?.activity_level ?? 1.55,
        profile?.goal_program ?? 'maintain',
        bodyWeight
      ),
    [profile, bodyWeight]
  );

  const nutritionTotals = useMemo(() => {
    const today = new Date().toDateString();
    return meals
      .filter((m) => new Date(m.timestamp).toDateString() === today)
      .reduce(
        (acc, m) => ({
          calories: acc.calories + m.calories,
          protein: acc.protein + m.macros.protein,
          carbs: acc.carbs + m.macros.carbs,
          fat: acc.fat + m.macros.fat,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      );
  }, [meals]);

  if (!isHydrated || loading || skin === null) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-white">
        <Loader2 className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (profile && !profile.onboarding_completed) {
    return <OnboardingWizard />;
  }

  const completedSessionDates = completedSessions.map((s) => s.date);

  const renderView = () => {
    switch (currentView) {
      case 'home':
        return (
          <HomeScreen
            profile={profile}
            onNav={handleNav}
            completedSessionDates={completedSessionDates}
            template={template}
            nutritionTotals={nutritionTotals}
            nutritionTargets={nutritionTargets}
            currentWeek={currentWeek}
          />
        );
      case 'workout':
        return <WorkoutView />;
      case 'nutrition':
        return (
          <NutritionScreen
            hideBackButton
            bottomInset={nutritionView === 'dashboard' ? BOTTOM_NAV_INSET_PX : 0}
            onBack={() => setCurrentView('home')}
            onViewChange={setNutritionView}
          />
        );
      case 'progress':
        return <ProgressionView />;
      case 'profile':
        return (
          <ProfileScreen
            key={profile?.user_id || 'guest'}
            profile={profile}
            bodyWeight={bodyWeight}
            oneRMs={oneRMs}
            skin={skin}
            onSkin={setSkinState}
            onLogout={handleLogout}
            onOpenSettings={() => setSettingsOpen(true)}
            avatarUrl={avatarUrl}
          />
        );
    }
  };

  return (
    <div
      className="min-h-screen"
      style={{
        background: 'var(--bg)',
        fontFamily: 'var(--font-geist, ui-sans-serif, system-ui, sans-serif)',
      }}
    >
      <div className="relative w-full max-w-md mx-auto" style={{ height: '100svh' }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentView}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {renderView()}
          </motion.div>
        </AnimatePresence>

        {(currentView !== 'nutrition' || nutritionView === 'dashboard') && (
          <BottomNav active={currentView} onNav={handleNav} />
        )}
      </div>

      <ProfileSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}

const BOTTOM_NAV_INSET_PX = 88;

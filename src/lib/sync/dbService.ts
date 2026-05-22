import { supabase } from '@/lib/supabase';
import { syncQueue } from './syncQueue';
import { toast } from 'sonner';

export const dbService = {
  perform: async (
    table: 'completed_sessions' | 'exercise_logs' | 'nutrition_logs' | 'profiles',
    action: 'INSERT' | 'UPDATE' | 'DELETE',
    data: Record<string, unknown>
  ) => {
    // Generate UUID if missing for INSERT (except for profiles which use user_id)
    if (action === 'INSERT' && !data.id && table !== 'profiles') {
      data.id = crypto.randomUUID();
    }

    const isOnline = typeof window !== 'undefined' && navigator.onLine;
    const pkColumn = table === 'profiles' ? 'user_id' : 'id';

    // For profiles, we use user_id. We also remove 'id' from data if it exists
    // because profiles table doesn't have an 'id' column (it uses user_id).
    const pkValue = table === 'profiles' ? data.user_id || data.id : data.id;
    const cleanData = { ...data };
    if (table === 'profiles' && 'id' in cleanData) {
      delete cleanData.id;
    }

    if (isOnline) {
      let query;
      if (action === 'INSERT') {
        query = supabase.from(table).insert(cleanData);
      } else if (action === 'UPDATE') {
        query = supabase.from(table).update(cleanData).eq(pkColumn, pkValue);
      } else if (action === 'DELETE') {
        query = supabase.from(table).delete().eq(pkColumn, pkValue);
      } else {
        throw new Error('Unknown action');
      }

      try {
        const { data: result, error } = await query.select().single();

        if (error) {
          console.error(`DB Error (${table} ${action}):`, error);
          // Fallback to queue if it's a network-related error (PGRST116 is often 'not found' but here could be offline)
          if (
            error.code === 'PGRST116' ||
            error.message.includes('fetch') ||
            ('status' in error && error.status === 0)
          ) {
            syncQueue.enqueue({ table, action, data: cleanData });
            return { data: cleanData, error: null, queued: true };
          }
          return { data: null, error };
        }

        return { data: result, error: null, queued: false };
      } catch (err: unknown) {
        const error = err as Error;
        if (error.message?.includes('fetch') || !navigator.onLine) {
          syncQueue.enqueue({ table, action, data: cleanData });
          return { data: cleanData, error: null, queued: true };
        }
        throw error;
      }
    } else {
      // Offline: Enqueue
      syncQueue.enqueue({ table, action, data });
      if (typeof window !== 'undefined') {
        toast.info('Mode hors-ligne - Action sauvegardée localement 📶');
      }
      return { data, error: null, queued: true };
    }
  },
};

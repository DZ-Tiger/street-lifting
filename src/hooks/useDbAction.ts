import { useNetworkStatus } from './useNetworkStatus';
import { supabase } from '@/lib/supabase';
import { syncQueue } from '@/lib/sync/syncQueue';
import { toast } from 'sonner';

export function useDbAction() {
  const isOnline = useNetworkStatus();

  const performAction = async (
    table: 'completed_sessions' | 'exercise_logs' | 'nutrition_logs' | 'profiles',
    action: 'INSERT' | 'UPDATE' | 'DELETE',
    data: Record<string, unknown>
  ) => {
    // Ensure ID exists for INSERT if not provided, to maintain relationships offline
    if (action === 'INSERT' && !data.id) {
      data.id = crypto.randomUUID();
    }

    if (isOnline) {
      let query;
      if (action === 'INSERT') {
        query = supabase.from(table).insert(data);
      } else if (action === 'UPDATE') {
        query = supabase.from(table).update(data).eq('id', data.id);
      } else if (action === 'DELETE') {
        query = supabase.from(table).delete().eq('id', data.id);
      } else {
        return { error: 'Unknown action' };
      }

      const { data: result, error } = await query.select().single();

      if (error) {
        // If online request fails, we might want to queue it anyway if it's a network error
        // but for now let's just return the error.
        console.error(`Error performing ${action} on ${table}:`, error);
        return { data: null, error };
      }

      return { data: result, error: null };
    } else {
      // Offline: Enqueue for later sync
      syncQueue.enqueue({ table, action, data });
      toast.info('Mode hors-ligne - Votre action sera synchronisée plus tard 📶');

      // Return the data as if it was successful for Optimistic UI
      return { data, error: null };
    }
  };

  return { performAction, isOnline };
}

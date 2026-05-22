import { supabase } from '@/lib/supabase';
import { syncQueue, SyncItem } from './syncQueue';

let isSyncing = false;

export async function processSyncQueue() {
  if (isSyncing || typeof window === 'undefined') return;
  if (!navigator.onLine) return;

  const queue = syncQueue.getQueue();
  if (queue.length === 0) return;

  isSyncing = true;
  console.warn(`[SyncEngine] Starting sync of ${queue.length} items...`);

  for (const item of queue) {
    try {
      const success = await syncItem(item);
      if (success) {
        syncQueue.remove(item.id);
        console.warn(`[SyncEngine] Successfully synced ${item.table} ${item.action}`);
      } else {
        console.error(`[SyncEngine] Failed to sync ${item.table}. Stopping queue.`);
        break; // Stop sequential processing on error
      }
    } catch (error) {
      console.error(`[SyncEngine] Error during sync:`, error);
      break; // Stop on unexpected error
    }
  }

  isSyncing = false;

  // Re-check if more items were added during sync
  if (!syncQueue.isEmpty()) {
    processSyncQueue();
  }
}

async function syncItem(item: SyncItem): Promise<boolean> {
  const { table, action, data } = item;
  const pkColumn = table === 'profiles' ? 'user_id' : 'id';
  const pkValue = table === 'profiles' ? data.user_id || data.id : data.id;

  let query;
  if (action === 'INSERT') {
    query = supabase.from(table).insert(data);
  } else if (action === 'UPDATE') {
    if (!pkValue) {
      console.error('Update action missing primary key');
      return false;
    }
    query = supabase.from(table).update(data).eq(pkColumn, pkValue);
  } else if (action === 'DELETE') {
    query = supabase.from(table).delete().eq(pkColumn, pkValue);
  } else {
    return false;
  }

  const { error } = await query;

  if (error) {
    console.error(`Supabase error during sync:`, error);
    return false;
  }

  return true;
}

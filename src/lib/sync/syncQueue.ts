export interface SyncItem {
  id: string;
  table: 'completed_sessions' | 'exercise_logs' | 'nutrition_logs' | 'profiles';
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  data: Record<string, unknown>;
  timestamp: number;
}

const STORAGE_KEY = 'street-flow-sync-queue';

export const syncQueue = {
  getQueue: (): SyncItem[] => {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  enqueue: (item: Omit<SyncItem, 'id' | 'timestamp'>) => {
    const queue = syncQueue.getQueue();
    const newItem: SyncItem = {
      ...item,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
    };
    queue.push(newItem);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    return newItem;
  },

  dequeue: () => {
    const queue = syncQueue.getQueue();
    const item = queue.shift();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    return item;
  },

  remove: (id: string) => {
    const queue = syncQueue.getQueue();
    const filtered = queue.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  },

  isEmpty: () => {
    return syncQueue.getQueue().length === 0;
  },
};

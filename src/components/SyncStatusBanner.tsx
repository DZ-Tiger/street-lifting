'use client';

import React, { useEffect, useState } from 'react';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { processSyncQueue } from '@/lib/sync/syncEngine';
import { syncQueue } from '@/lib/sync/syncQueue';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';

export function SyncStatusBanner() {
  const isOnline = useNetworkStatus();
  const [isSyncing, setIsSyncing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSync = React.useCallback(async () => {
    setIsSyncing(true);
    try {
      await processSyncQueue();
    } finally {
      setIsSyncing(false);

      if (syncQueue.isEmpty()) {
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      }
    }
  }, []);

  useEffect(() => {
    if (isOnline && !syncQueue.isEmpty()) {
      const timer = setTimeout(() => {
        handleSync();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOnline, handleSync]);

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="bg-slate-800 text-white text-xs py-1.5 px-4 flex items-center justify-center gap-2 w-full z-50 overflow-hidden"
        >
          <WifiOff size={14} className="text-yellow-400" />
          <span>Mode hors-ligne - Données sauvegardées localement 📶</span>
        </motion.div>
      )}

      {isSyncing && isOnline && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="bg-blue-600 text-white text-xs py-1.5 px-4 flex items-center justify-center gap-2 w-full z-50 overflow-hidden"
        >
          <RefreshCw size={14} className="animate-spin" />
          <span>Synchronisation de vos données en cours... 🔄</span>
        </motion.div>
      )}

      {showSuccess && isOnline && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="bg-green-600 text-white text-xs py-1.5 px-4 flex items-center justify-center gap-2 w-full z-50 overflow-hidden"
        >
          <CheckCircle2 size={14} />
          <span>Données synchronisées ! 🎉</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

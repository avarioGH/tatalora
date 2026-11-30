"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { preloadCommonData } from "@/lib/data-cache";

interface AppLoadingScreenProps {
  onComplete?: () => void;
  minDurationMs?: number;
}

export function AppLoadingScreen({ onComplete, minDurationMs = 1200 }: AppLoadingScreenProps) {
  const [progress, setProgress] = useState(15);
  const [statusText, setStatusText] = useState("Memuat sistem ERP...");
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    let currentProgress = 15;
    const startTime = Date.now();

    // Progress tick simulator while requests resolve
    const timer = setInterval(() => {
      currentProgress = Math.min(currentProgress + Math.floor(Math.random() * 12) + 5, 88);
      setProgress(currentProgress);
      if (currentProgress > 40 && currentProgress < 70) {
        setStatusText("Sinkronisasi data modul & perizinan...");
      } else if (currentProgress >= 70) {
        setStatusText("Menyiapkan fitur & cache lokal...");
      }
    }, 180);

    // Preload critical backend modules
    preloadCommonData().finally(() => {
      clearInterval(timer);
      setProgress(100);
      setStatusText("Semua fitur siap!");

      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, minDurationMs - elapsed);

      setTimeout(() => {
        setIsDone(true);
        if (onComplete) onComplete();
      }, remaining);
    });

    return () => clearInterval(timer);
  }, [minDurationMs, onComplete]);

  return (
    <AnimatePresence>
      {!isDone && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#090D16] text-white selection:bg-purple-500 selection:text-white"
        >
          {/* Background Ambient Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-tr from-purple-600/20 via-cyan-500/15 to-transparent rounded-full blur-[100px] pointer-events-none" />

          {/* Central Logo & Pulse Animation */}
          <div className="relative z-10 flex flex-col items-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="relative mb-6"
            >
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#1E293B] to-[#0F172A] p-[2px] shadow-2xl border border-white/10 flex items-center justify-center">
                <img
                  src="/logo.png"
                  alt="TATALORA"
                  className="w-14 h-14 object-contain rounded-xl drop-shadow-md"
                />
              </div>
              {/* Outer Pulsing Ring */}
              <motion.div
                animate={{ scale: [1, 1.25, 1], opacity: [0.3, 0, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-0 rounded-2xl border-2 border-cyan-400/50"
              />
            </motion.div>

            {/* Brand Title */}
            <motion.h1
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1, duration: 0.4 }}
              className="text-2xl font-bold tracking-wider uppercase bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent mb-1"
            >
              TATALORA
            </motion.h1>

            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.4 }}
              className="text-xs text-slate-400 tracking-widest uppercase mb-8"
            >
              Enterprise Cloud Platform
            </motion.p>

            {/* Modern Progress Bar */}
            <div className="w-64 max-w-[80vw] h-1.5 bg-slate-800/80 rounded-full overflow-hidden border border-white/5 p-[1px] relative shadow-inner">
              <motion.div
                className="h-full bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 rounded-full"
                style={{ width: `${progress}%` }}
                transition={{ ease: "easeOut", duration: 0.2 }}
              />
            </div>

            {/* Dynamic Status Text */}
            <div className="mt-4 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              <p className="text-xs text-slate-400 font-medium">
                {statusText}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import React, { useState } from 'react';
import { PhotoDetectionStage } from './components/PhotoDetectionStage';

export default function App() {
  const [activeTab, setActiveTab] = useState<'detector'>('detector');

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0B0F17]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5 pr-12 sm:pr-14">
          <span className="text-left text-sm sm:text-base font-bold tracking-tight text-white">
            S.T.R.I.D.E: Smart Traffic Response &amp; Incident Detection Engine
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 pr-12 sm:pr-14">
        <PhotoDetectionStage />
      </main>
    </div>
  );
}

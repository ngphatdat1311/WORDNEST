'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Sparkles } from 'lucide-react';

const QuickTrialModal = dynamic(
  () => import('@/components/auth/QuickTrialModal').then((m) => ({ default: m.QuickTrialModal })),
  { ssr: false }
);

export function LandingTrialButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-testid="landing-quick-trial-btn"
        onClick={() => setOpen(true)}
        className="px-5 py-3.5 rounded-xl text-sm font-semibold border inline-flex items-center gap-2 transition-colors hover:opacity-90 cursor-pointer"
        style={{
          backgroundColor: 'var(--accent-soft)',
          borderColor: 'var(--accent)',
          color: 'var(--accent-text)',
        }}
      >
        <Sparkles className="w-4 h-4" />
        <span>Thử 5 câu miễn phí</span>
      </button>

      {open && (
        <QuickTrialModal
          open={open}
          onClose={() => setOpen(false)}
          onProceedToSignup={() => {
            setOpen(false);
            router.push('/?app=1');
          }}
        />
      )}
    </>
  );
}

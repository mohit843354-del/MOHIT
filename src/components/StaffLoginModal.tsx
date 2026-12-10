import { useState } from 'react';
import { X } from 'lucide-react';
import type { StaffRole } from '../types';

interface StaffLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, role: StaffRole) => void;
}

export function StaffLoginModal({ open, onClose, onSuccess }: StaffLoginModalProps) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function submitPin(pinValue: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinValue }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid PIN.');
      setPin('');
      onSuccess(data.token as string, data.role as StaffRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white border border-[#e8dfd3] p-7 space-y-5"
        role="dialog"
        aria-label="Ajay Jewellers Staff Login"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/IMG-20261209-WA0000_7293e612.jpg"
              alt="Ajay Jewellers logo"
              referrerPolicy="no-referrer"
              className="w-10 h-10 object-cover border border-[#e8dfd3] shrink-0"
            />
            <div>
              <h2 className="font-display text-xl text-[#2b1d1d]">Staff Portal Sign In</h2>
              <p className="text-xs text-[#6d5c5a]">Manager or Product Uploader access</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#6d5c5a] hover:text-[#2b1d1d]"
            aria-label="Close staff sign in"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitPin(pin);
          }}
          className="space-y-4"
        >
          <label className="block text-xs text-[#6d5c5a] space-y-1.5">
            <span>Enter Staff PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter 4-digit PIN"
              className="w-full px-3.5 py-3 bg-[#faf6f0] border border-[#e8dfd3] text-base tracking-widest text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
            />
          </label>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="w-full py-3 bg-[#832729] hover:bg-[#5d1a1c] disabled:opacity-50 text-white text-xs uppercase tracking-widest transition-colors cursor-pointer"
          >
            {loading ? 'Verifying...' : 'Open Staff Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}

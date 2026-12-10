import { useEffect, useMemo, useState } from 'react';
import { Calculator, Lock, RotateCcw, Unlock } from 'lucide-react';
import type { GoldRates } from '../types';
import { formatINR } from '../utils/format';

interface GoldRateCalculatorProps {
  rates: GoldRates;
}

type KaratPreset = '24K' | '22K' | '18K' | 'custom';
type MakingMode = 'percent' | 'per_gram' | 'flat';

export function GoldRateCalculator({ rates }: GoldRateCalculatorProps) {
  const [preset, setPreset] = useState<KaratPreset>('22K');
  const [weight, setWeight] = useState('10');
  const [ratePerGram, setRatePerGram] = useState(String(rates.k22));
  const [rateLocked, setRateLocked] = useState(false);
  const [makingMode, setMakingMode] = useState<MakingMode>('percent');
  const [makingValue, setMakingValue] = useState('12');
  const [gstPercent, setGstPercent] = useState('3');

  // Keep preset rate synced when live rates update unless rate is locked or custom
  useEffect(() => {
    if (rateLocked) return;
    if (preset === '24K') setRatePerGram(String(rates.k24));
    else if (preset === '22K') setRatePerGram(String(rates.k22));
    else if (preset === '18K') setRatePerGram(String(rates.k18));
  }, [rates, preset, rateLocked]);

  function handlePresetSelect(next: KaratPreset) {
    setPreset(next);
    if (next === 'custom') {
      setRateLocked(true);
      return;
    }
    setRateLocked(false);
    if (next === '24K') setRatePerGram(String(rates.k24));
    else if (next === '22K') setRatePerGram(String(rates.k22));
    else if (next === '18K') setRatePerGram(String(rates.k18));
  }

  function handleToggleLock() {
    if (rateLocked) {
      setRateLocked(false);
      if (preset === '24K') setRatePerGram(String(rates.k24));
      else if (preset === '22K') setRatePerGram(String(rates.k22));
      else if (preset === '18K') setRatePerGram(String(rates.k18));
    } else {
      setRateLocked(true);
    }
  }

  function handleReset() {
    setPreset('22K');
    setWeight('10');
    setRateLocked(false);
    setRatePerGram(String(rates.k22));
    setMakingMode('percent');
    setMakingValue('12');
    setGstPercent('3');
  }

  const calculation = useMemo(() => {
    const w = Math.max(0, Number(weight) || 0);
    const r = Math.max(0, Number(ratePerGram) || 0);
    const m = Math.max(0, Number(makingValue) || 0);
    const g = Math.max(0, Number(gstPercent) || 0);

    const goldValue = w * r;
    const makingAmount =
      makingMode === 'percent'
        ? goldValue * (m / 100)
        : makingMode === 'per_gram'
          ? w * m
          : m;
    const subtotal = goldValue + makingAmount;
    const gstAmount = subtotal * (g / 100);
    const total = subtotal + gstAmount;
    const effectivePerGram = w > 0 ? total / w : 0;

    return {
      weight: w,
      rate: r,
      makingInput: m,
      gstPercent: g,
      total,
      effectivePerGram,
    };
  }, [weight, ratePerGram, makingMode, makingValue, gstPercent]);

  const makingOptionSummary =
    calculation.makingInput <= 0
      ? 'Waived'
      : makingMode === 'percent'
        ? `Included (${calculation.makingInput}%)`
        : makingMode === 'per_gram'
          ? `Included (₹${calculation.makingInput}/g)`
          : `Included (Flat ₹${calculation.makingInput})`;

  return (
    <div className="bg-[#faf6f0] border-b border-[#e8dfd3] py-12 px-6">
      <div className="max-w-5xl mx-auto bg-white border border-[#e8dfd3] p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e8dfd3] pb-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#832729] text-[#eed7a1] flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl text-[#2b1d1d]">
                Gold Rate &amp; Price Calculator
              </h3>
              <p className="text-xs text-[#6d5c5a] mt-0.5">
                Enter weight, gold rate, making charges, and GST — rate locks automatically while
                calculating
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleToggleLock}
              className={`px-3.5 py-2 border text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                rateLocked
                  ? 'bg-[#832729] border-[#832729] text-[#eed7a1] font-medium'
                  : 'bg-white border-[#e8dfd3] hover:border-[#b88635] text-[#2b1d1d]'
              }`}
            >
              {rateLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{rateLocked ? 'Price Locked' : 'Lock Rate'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 border border-[#e8dfd3] hover:border-[#b88635] text-xs text-[#2b1d1d] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-6 grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Calculator Inputs (including Making & GST options) */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <span className="block text-xs text-[#6d5c5a] mb-2">
                Select Today&apos;s Purity Rate or Enter Custom Rate
              </span>
              <div className="grid grid-cols-4 gap-2">
                {(['24K', '22K', '18K', 'custom'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handlePresetSelect(k)}
                    className={`py-2 px-3 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      preset === k
                        ? 'bg-[#832729] text-white border-[#832729]'
                        : 'bg-[#faf6f0] text-[#2b1d1d] border-[#e8dfd3] hover:border-[#b88635]'
                    }`}
                  >
                    {k === 'custom' ? 'Custom' : `${k} Live`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-xs text-[#6d5c5a] space-y-1.5">
                <span>Gold Weight (grams)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={weight}
                  onChange={(e) => {
                    setRateLocked(true);
                    setWeight(e.target.value);
                  }}
                  placeholder="e.g. 10"
                  className="w-full px-3.5 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#6d5c5a]">
                  <label htmlFor="calc-gold-rate">Gold Rate (₹ per gram)</label>
                  <button
                    type="button"
                    onClick={handleToggleLock}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                      rateLocked ? 'text-[#832729]' : 'text-[#6d5c5a] hover:text-[#832729]'
                    }`}
                  >
                    {rateLocked ? (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>Locked</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3 h-3" />
                        <span>Live</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="calc-gold-rate"
                  type="number"
                  min="0"
                  step="1"
                  value={ratePerGram}
                  onFocus={() => setRateLocked(true)}
                  onChange={(e) => {
                    setRateLocked(true);
                    setPreset('custom');
                    setRatePerGram(e.target.value);
                  }}
                  placeholder="e.g. 11800"
                  className={`w-full px-3.5 py-2.5 border text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635] ${
                    rateLocked
                      ? 'bg-[#f7efe2] border-[#dcc7a1]'
                      : 'bg-[#faf6f0] border-[#e8dfd3]'
                  }`}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#6d5c5a]">
                  <span>Making Charges</span>
                  <div className="inline-flex border border-[#e8dfd3] bg-[#faf6f0]">
                    {(
                      [
                        { id: 'percent', label: '%' },
                        { id: 'per_gram', label: '₹/g' },
                        { id: 'flat', label: 'Flat ₹' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setRateLocked(true);
                          setMakingMode(opt.id);
                        }}
                        className={`px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          makingMode === opt.id
                            ? 'bg-[#832729] text-white'
                            : 'text-[#6d5c5a] hover:text-[#2b1d1d]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={makingValue}
                  onChange={(e) => {
                    setRateLocked(true);
                    setMakingValue(e.target.value);
                  }}
                  placeholder={makingMode === 'percent' ? 'e.g. 12' : 'e.g. 500'}
                  aria-label="Making Charges"
                  className="w-full px-3.5 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
              </div>

              <label className="block text-xs text-[#6d5c5a] space-y-1.5">
                <span>GST (%)</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={gstPercent}
                  onChange={(e) => {
                    setRateLocked(true);
                    setGstPercent(e.target.value);
                  }}
                  placeholder="3"
                  className="w-full px-3.5 py-2.5 bg-[#faf6f0] border border-[#e8dfd3] text-sm tabular-nums text-[#2b1d1d] focus:outline-none focus:border-[#b88635]"
                />
              </label>
            </div>
          </div>

          {/* Right: Total Price Only (without showing Making or GST rupee amounts) */}
          <div className="lg:col-span-5 bg-[#faf6f0] border border-[#e8dfd3] p-6 space-y-4">
            <div className="border-b border-[#e8dfd3] pb-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[#6d5c5a]">
                  Estimated Final Price
                </p>
                {rateLocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#832729]">
                    <Lock className="w-3 h-3" />
                    <span>Rate Locked</span>
                  </span>
                )}
              </div>
              <p className="font-display text-3xl md:text-4xl text-[#832729] tabular-nums mt-1">
                {formatINR(calculation.total)}
              </p>
              {calculation.weight > 0 && (
                <p className="text-xs text-[#6d5c5a] tabular-nums mt-1">
                  Effective rate: {formatINR(calculation.effectivePerGram)} / gram
                </p>
              )}
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#6d5c5a]">Gold Weight</dt>
                <dd className="tabular-nums font-medium text-[#2b1d1d]">{calculation.weight}g</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#6d5c5a]">Gold Rate</dt>
                <dd className="tabular-nums font-medium text-[#2b1d1d] text-right">
                  {formatINR(calculation.rate)} / g
                  <span className="block text-[11px] text-[#6d5c5a]">
                    {formatINR(calculation.rate * 10)} / 10g
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-[#e8dfd3]/70">
                <dt className="text-[#6d5c5a]">Making Charges</dt>
                <dd className="font-medium text-[#2b1d1d]">{makingOptionSummary}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#6d5c5a]">GST</dt>
                <dd className="font-medium text-[#2b1d1d]">
                  {calculation.gstPercent > 0 ? `Included (${calculation.gstPercent}%)` : 'Exempt'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

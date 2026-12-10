import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Compass,
  Gem,
  MapPin,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  AssistantCustomerContext,
  AssistantMessage,
  CustomerLocationInfo,
  CustomerProfile,
  GoldRates,
  LiveGoldRates,
  Product,
  ShopSettings,
} from '../types';
import { formatINR } from '../utils/format';
import { JewelleryMedia } from './JewelleryMedia';

interface JewelleryAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: ShopSettings;
  rates: GoldRates;
  liveRates: LiveGoldRates | null;
  allProducts: Product[];
  bagQuantities: Record<string, number>;
  customerProfile: CustomerProfile | null;
  customerLocation: CustomerLocationInfo | null;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (product: Product) => void;
  onNavigateSection: (sectionId: string) => void;
}

const STARTER_PROMPTS = [
  'What is today’s live 22K & 24K gold rate per 10g?',
  'Suggest bridal & gold gifts under ₹1,50,000',
  'Tell me about the 11-month gold savings plan',
  'Showroom address, hours & directions in Araria',
];

function formatBoldSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#2b1d1d]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAssistantBody({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-[#2b1d1d] break-words">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-1 h-1 bg-[#b88635] shrink-0" />
              <span className="flex-1">{formatBoldSegments(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{formatBoldSegments(line)}</p>;
      })}
    </div>
  );
}

export function JewelleryAssistantDrawer({
  open,
  onClose,
  settings,
  rates,
  liveRates,
  allProducts,
  bagQuantities,
  customerProfile,
  customerLocation,
  onSelectProduct,
  onAddToBag,
  onNavigateSection,
}: JewelleryAssistantDrawerProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const skuLookup = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of allProducts) {
      if (p.sku) {
        map.set(p.sku.toUpperCase(), p);
      }
    }
    return map;
  }, [allProducts]);

  const k24_10g = liveRates?.k24_10g ?? rates.k24 * 10;
  const k22_10g = liveRates?.k22_10g ?? rates.k22 * 10;
  const k18_10g = liveRates?.k18_10g ?? rates.k18 * 10;

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const extractMatchedProducts = (text: string): Product[] => {
    const matches = text.match(/\bAJ-[A-Z]{2,4}-\d+[A-Z0-9-]*\b/gi);
    if (!matches || matches.length === 0) return [];
    const seen = new Set<string>();
    const found: Product[] = [];
    for (const code of matches) {
      const product = skuLookup.get(code.toUpperCase());
      if (product && !seen.has(product.id)) {
        seen.add(product.id);
        found.push(product);
      }
      if (found.length >= 3) break;
    }
    return found;
  };

  const detectQuickAction = (text: string) => {
    const lower = text.toLowerCase();
    const actions: Array<{ id: string; label: string; icon: React.ReactNode }> = [];
    if (
      lower.includes('map') ||
      lower.includes('direction') ||
      lower.includes('araria') ||
      lower.includes('khariya') ||
      lower.includes('showroom')
    ) {
      actions.push({
        id: 'location',
        label: 'View Shop Map',
        icon: <MapPin className="w-3.5 h-3.5" />,
      });
    }
    if (lower.includes('saving') || lower.includes('plan') || lower.includes('11-month')) {
      actions.push({
        id: 'schemes',
        label: 'View Savings Plans',
        icon: <Compass className="w-3.5 h-3.5" />,
      });
    }
    if (lower.includes('calculator') || lower.includes('22k') || lower.includes('24k') || lower.includes('rate')) {
      actions.push({
        id: 'gold-rate',
        label: 'Live Gold Calculator',
        icon: <Calculator className="w-3.5 h-3.5" />,
      });
    }
    return actions.slice(0, 2);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    setLastFailedPrompt(null);
    setInput('');

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    const assistantMsgId = `asst-${Date.now() + 1}`;
    const placeholderAssistant: AssistantMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    const historyForApi = [...messages.filter((m) => !m.error && m.content.trim()), userMsg].map(
      (m) => ({
        role: m.role,
        content: m.content,
      })
    );

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const customerContext: AssistantCustomerContext | undefined =
      customerProfile || customerLocation
        ? {
            name: customerProfile?.name,
            area: customerLocation?.areaLabel,
            distanceKm: customerLocation?.distanceKm,
          }
        : undefined;

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          customerContext,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorMessage = 'Unable to reach AI Jewellery Concierge right now.';
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errorMessage = payload.error;
        } catch {
          // keep fallback message
        }
        setLastFailedPrompt(trimmed);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, content: errorMessage, error: true } : m
          )
        );
        return;
      }

      if (!response.body) {
        throw new Error('Streaming response body unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const lines = evt.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;
            try {
              const parsed = JSON.parse(rawJson) as {
                type?: string;
                text?: string;
                error?: string;
              };
              if (parsed.type === 'delta' && typeof parsed.text === 'string') {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: m.content + parsed.text } : m
                  )
                );
              } else if (parsed.type === 'error') {
                const errMsg = parsed.error || 'Unable to generate response.';
                setLastFailedPrompt(trimmed);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: errMsg, error: true } : m
                  )
                );
              }
            } catch {
              // ignore partial SSE line
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId && !m.content.trim()
              ? { ...m, content: 'Response stopped.', error: false }
              : m
          )
        );
      } else {
        setLastFailedPrompt(trimmed);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: 'Connection interrupted. Please check your internet and try again.',
                  error: true,
                }
              : m
          )
        );
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${settings.shopName} AI Jewellery Concierge`}
    >
      <div
        className="w-full max-w-md bg-[#faf6f0] h-full flex flex-col shadow-2xl border-l border-[#dcc7a1]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#832729] text-white border-b border-[#9b3a3c] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-[#5d1a1c] border border-[#eed7a1]/50 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#eed7a1]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold leading-tight truncate">
                Jewellery Concierge
              </h3>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#eed7a1] truncate">
                {settings.shopName} · Live Guide
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  handleStop();
                  setMessages([]);
                  setLastFailedPrompt(null);
                }}
                className="p-1.5 text-[#eed7a1] hover:text-white hover:bg-[#5d1a1c] transition-colors cursor-pointer"
                title="Start new conversation"
                aria-label="Clear chat"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-white/85 hover:text-white hover:bg-[#5d1a1c] transition-colors cursor-pointer"
              aria-label="Close AI Concierge"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Bullion Strip */}
        <div className="px-5 py-2.5 bg-[#5d1a1c] text-[#f7efe2] border-b border-[#7a2b2d] flex items-center justify-between gap-2 text-[11px] tabular-nums">
          <span className="uppercase tracking-[0.12em] text-[#eed7a1] shrink-0">Live 10g</span>
          <div className="flex items-center gap-2.5 truncate">
            <span>
              24K <strong className="text-white">{formatINR(k24_10g)}</strong>
            </span>
            <span className="text-[#eed7a1]/45">·</span>
            <span>
              22K <strong className="text-white">{formatINR(k22_10g)}</strong>
            </span>
            <span className="hidden sm:inline text-[#eed7a1]/45">·</span>
            <span className="hidden sm:inline">
              18K <strong className="text-white">{formatINR(k18_10g)}</strong>
            </span>
          </div>
        </div>

        {/* Conversation Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-5">
              <div className="bg-white border border-[#e8dfd3] p-4 space-y-2">
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#956a25] font-medium">
                  Namaste{customerProfile?.name ? `, ${customerProfile.name}` : ''}
                </p>
                <p className="text-sm text-[#2b1d1d] leading-relaxed">
                  Ask me about live gold and bullion rates, bridal necklaces, rings under your
                  budget, BIS hallmarking, 11-month gold savings plans, or directions to our Araria
                  showroom. You can chat in English, Hindi, or Hinglish.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#6d5c5a]">
                  Popular Questions
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendPrompt(prompt)}
                      className="text-left px-3.5 py-2.5 bg-white border border-[#e8dfd3] hover:border-[#b88635] hover:bg-[#fffaf0] text-xs text-[#2b1d1d] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span>{prompt}</span>
                      <Gem className="w-3.5 h-3.5 text-[#b88635] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLast = idx === messages.length - 1;
              const matchedProducts = !isUser && !msg.error ? extractMatchedProducts(msg.content) : [];
              const quickActions = !isUser && !msg.error && (!isLast || !streaming)
                ? detectQuickAction(msg.content)
                : [];

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-2`}
                >
                  <div
                    className={`max-w-[90%] px-4 py-3 border ${
                      isUser
                        ? 'bg-[#832729] text-white border-[#832729]'
                        : msg.error
                          ? 'bg-rose-50 text-rose-900 border-rose-200'
                          : 'bg-white text-[#2b1d1d] border-[#e8dfd3]'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[13px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : msg.content ? (
                      <FormattedAssistantBody content={msg.content} />
                    ) : (
                      <span className="text-xs text-[#6d5c5a]">Checking showroom catalog &amp; live rates...</span>
                    )}

                    {msg.error && lastFailedPrompt && isLast && (
                      <button
                        type="button"
                        onClick={() => void sendPrompt(lastFailedPrompt)}
                        className="mt-2.5 px-3 py-1.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        Retry Question
                      </button>
                    )}
                  </div>

                  {/* Interactive Matched Jewellery Cards */}
                  {matchedProducts.length > 0 && (
                    <div className="w-full max-w-[92%] space-y-2">
                      {matchedProducts.map((item) => {
                        const qty = bagQuantities[item.id] ?? 0;
                        return (
                          <div
                            key={item.id}
                            className="bg-white border border-[#dcc7a1] p-2.5 flex items-center gap-3"
                          >
                            <div className="w-14 h-14 shrink-0 border border-[#e8dfd3] overflow-hidden">
                              <JewelleryMedia
                                src={item.imageUrl}
                                alt={item.name}
                                category={item.category}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] font-mono uppercase tracking-wider text-[#956a25]">
                                {item.sku} · {item.purity} · {item.weightGrams}g
                              </p>
                              <h4 className="font-display text-sm font-semibold text-[#2b1d1d] truncate">
                                {item.name}
                              </h4>
                              <p className="text-xs font-semibold text-[#832729] tabular-nums">
                                {formatINR(item.price)}
                              </p>
                            </div>
                            <div className="flex flex-col gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectProduct(item);
                                  onClose();
                                }}
                                className="px-2.5 py-1 border border-[#e8dfd3] hover:border-[#832729] text-[10px] uppercase tracking-wider text-[#2b1d1d] cursor-pointer"
                              >
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => onAddToBag(item)}
                                disabled={item.stock <= 0}
                                className="px-2.5 py-1 bg-[#832729] hover:bg-[#5d1a1c] disabled:bg-[#dcc7a1] text-white text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <ShoppingBag className="w-2.5 h-2.5" />
                                <span>{qty > 0 ? `Bag (${qty})` : 'Add'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Contextual Quick Navigation */}
                  {quickActions.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {quickActions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateSection(act.id);
                          }}
                          className="px-3 py-1.5 bg-[#fffaf0] border border-[#dcc7a1] hover:border-[#832729] text-[11px] uppercase tracking-wider text-[#832729] flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {act.icon}
                          <span>{act.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 bg-white border-t border-[#e8dfd3] space-y-2"
        >
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendPrompt(input);
                }
              }}
              placeholder="Ask about gold rates, rings, bridal sets, or showroom hours..."
              className="flex-1 resize-none border border-[#e8dfd3] focus:border-[#832729] focus:outline-none px-3 py-2 text-sm text-[#2b1d1d] bg-[#faf6f0]"
              maxLength={1200}
              aria-label="Ask the Ajay Jewellers AI Concierge"
            />
            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="h-[58px] px-4 bg-[#2b1d1d] hover:bg-[#431214] text-white text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                aria-label="Stop response"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="h-[58px] px-4 bg-[#832729] hover:bg-[#5d1a1c] disabled:bg-[#dcc7a1] text-white text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                aria-label="Send question"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Ask</span>
              </button>
            )}
          </div>
          <p className="text-[10px] text-[#6d5c5a] flex items-center justify-between">
            <span>Grounded with live {settings.shopName} stock &amp; bullion rates</span>
            <span>3% GST applies at checkout</span>
          </p>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { JewelleryCategory } from '../types';

export interface HindiCampaignFilm {
  id: string;
  actressNameHi: string;
  actressRole: string;
  titleHi: string;
  titleEn: string;
  videoUrl: string;
  posterUrl: string;
  posterAlt: string;
  category: JewelleryCategory;
  ctaLabel: string;
  beats: {
    startSec: number;
    endSec: number;
    hindi: string;
  }[];
}

const HINDI_FILMS: HindiCampaignFilm[] = [
  {
    id: 'film-bridal-ananya',
    actressNameHi: 'अनन्या देशमुख',
    actressRole: 'ब्राइडल कैम्पेन म्यूज़ · AI Star Film',
    titleHi: 'दुल्हन का शाही श्रृंगार',
    titleEn: 'Rivaah Bridal Gold Edit',
    videoUrl: '/src/assets/videos/hindi_film_bridal_ajay.mp4',
    posterUrl: '/src/assets/images/hero_tanishq_bridal_burgundy_1796812210587.jpg',
    posterAlt: 'अनन्या देशमुख — अजय ज्वेलर्स 22K ब्राइडल गोल्ड कलेक्शन',
    category: 'bridal',
    ctaLabel: 'Explore Bridal',
    beats: [
      {
        startSec: 0,
        endSec: 4,
        hindi: 'नमस्ते! हर दुल्हन का सपना होता है कि उसकी शादी का गहना सबसे अनमोल और खास हो।',
      },
      {
        startSec: 4,
        endSec: 8,
        hindi: 'अजय ज्वेलर्स की 22 कैरेट हॉलमार्क ब्राइडल कलेक्शन में शुद्धता और राजसी कारीगरी दोनों की मिसाल है।',
      },
      {
        startSec: 8,
        endSec: 12.5,
        hindi: 'आज ही काली मंदिर चौक, अररिया स्थित अजय ज्वेलर्स शोरूम पधारें।',
      },
    ],
  },
  {
    id: 'film-diamond-meera',
    actressNameHi: 'मीरा कपूर',
    actressRole: 'डायमंड हेरिटेज म्यूज़ · AI Star Film',
    titleHi: 'हीरों की चमक और विश्वास',
    titleEn: 'Certified Solitaire Diamonds',
    videoUrl: '/src/assets/videos/hindi_film_diamond_ajay.mp4',
    posterUrl: '/src/assets/images/model_lady_diamond_elegance_1796810968771.jpg',
    posterAlt: 'मीरा कपूर — अजय ज्वेलर्स IGI सर्टिफाइड डायमंड कलेक्शन',
    category: 'diamond',
    ctaLabel: 'Explore Diamonds',
    beats: [
      {
        startSec: 0,
        endSec: 4,
        hindi: 'सच्चा सौंदर्य वही है जो हर शाम जगमगाए, बिल्कुल अजय ज्वेलर्स के सर्टिफाइड हीरों की तरह।',
      },
      {
        startSec: 4,
        endSec: 8,
        hindi: 'यहाँ हर सॉलिटेयर IGI सर्टिफाइड शुद्धता और 100% एक्सचेंज गारंटी के साथ मिलता है।',
      },
      {
        startSec: 8,
        endSec: 12.5,
        hindi: 'अपनी ज़िंदगी के यादगार पलों के लिए चुनें सिर्फ अजय ज्वेलर्स।',
      },
    ],
  },
  {
    id: 'film-gold-kavya',
    actressNameHi: 'काव्या राठौर',
    actressRole: 'स्वर्ण व कॉइन अम्बेसडर · AI Star Film',
    titleHi: 'शुद्ध सोने और कॉइन्स की पहचान',
    titleEn: '22K Gold & 24K Coins',
    videoUrl: '/src/assets/videos/hindi_film_gold_ajay.mp4',
    posterUrl: '/src/assets/images/model_lady_festive_bangles_1796810970485.jpg',
    posterAlt: 'काव्या राठौर — अजय ज्वेलर्स 22K गोल्ड और 24K कॉइन्स',
    category: 'gold',
    ctaLabel: 'Explore 22K Gold',
    beats: [
      {
        startSec: 0,
        endSec: 4,
        hindi: 'त्योहार हो या शुभ निवेश, पूरे परिवार के भरोसे का एक ही नाम है — अजय ज्वेलर्स।',
      },
      {
        startSec: 4,
        endSec: 8,
        hindi: 'यहाँ लाइव मार्केट रेट पर 22 कैरेट गहने और AJ लोगो वाले 24 कैरेट गोल्ड कॉइन्स मिलते हैं।',
      },
      {
        startSec: 8,
        endSec: 12.5,
        hindi: 'शुद्धता, पारदर्शिता और परंपरा — 1998 से अजय ज्वेलर्स।',
      },
    ],
  },
];

function pickHindiFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const hindiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
  if (hindiVoices.length === 0) return null;
  const preferred = hindiVoices.find((v) =>
    /google|swara|lekha|kalpana|heera|female|woman|हिन्दी/i.test(v.name)
  );
  return preferred ?? hindiVoices[0];
}

function speakHindiScript(film: HindiCampaignFilm, startFromBeat = 0) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const hiVoice = pickHindiFemaleVoice(voices);
    const beatsToSpeak = film.beats.slice(startFromBeat);
    for (const beat of beatsToSpeak) {
      const utter = new SpeechSynthesisUtterance(beat.hindi);
      utter.lang = 'hi-IN';
      if (hiVoice) utter.voice = hiVoice;
      utter.rate = 0.96;
      utter.pitch = 1.06;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // ignore speech synthesis restrictions on unsupported browsers
  }
}

function stopHindiSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

interface HindiBrandFilmsProps {
  shopName: string;
  onSelectCategory: (category: JewelleryCategory) => void;
}

export function HindiBrandFilms({ shopName, onSelectCategory }: HindiBrandFilmsProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [currentTimes, setCurrentTimes] = useState<Record<string, number>>({});
  const [theatreFilm, setTheatreFilm] = useState<HindiCampaignFilm | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const theatreVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    // Warm up voice list on supported browsers
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      stopHindiSpeech();
    };
  }, []);

  function pauseAllInlineExcept(keepId?: string) {
    for (const [id, el] of Object.entries(videoRefs.current)) {
      if (el && id !== keepId && !el.paused) {
        el.pause();
      }
    }
  }

  function handleTogglePlay(film: HindiCampaignFilm) {
    const videoEl = videoRefs.current[film.id];
    if (!videoEl) return;

    if (playingId === film.id && !videoEl.paused) {
      videoEl.pause();
      stopHindiSpeech();
      setPlayingId(null);
      return;
    }

    pauseAllInlineExcept(film.id);
    if (theatreVideoRef.current && !theatreVideoRef.current.paused) {
      theatreVideoRef.current.pause();
    }

    if (videoEl.currentTime >= 11.7) {
      videoEl.currentTime = 0;
    }
    videoEl.volume = 0.35;
    videoEl.muted = muted;
    void videoEl.play().catch(() => {});
    setPlayingId(film.id);

    if (!muted) {
      const currentBeatIdx = Math.max(
        0,
        film.beats.findIndex(
          (b) => videoEl.currentTime >= b.startSec && videoEl.currentTime < b.endSec
        )
      );
      speakHindiScript(film, currentBeatIdx);
    }
  }

  function handleToggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    for (const el of Object.values(videoRefs.current)) {
      if (el) el.muted = nextMuted;
    }
    if (theatreVideoRef.current) {
      theatreVideoRef.current.muted = nextMuted;
    }
    if (nextMuted) {
      stopHindiSpeech();
    } else if (theatreFilm && theatreVideoRef.current && !theatreVideoRef.current.paused) {
      const idx = Math.max(
        0,
        theatreFilm.beats.findIndex(
          (b) =>
            theatreVideoRef.current!.currentTime >= b.startSec &&
            theatreVideoRef.current!.currentTime < b.endSec
        )
      );
      speakHindiScript(theatreFilm, idx);
    } else if (playingId) {
      const activeFilm = HINDI_FILMS.find((f) => f.id === playingId);
      const el = videoRefs.current[playingId];
      if (activeFilm && el && !el.paused) {
        const idx = Math.max(
          0,
          activeFilm.beats.findIndex((b) => el.currentTime >= b.startSec && el.currentTime < b.endSec)
        );
        speakHindiScript(activeFilm, idx);
      }
    }
  }

  function openTheatre(film: HindiCampaignFilm) {
    pauseAllInlineExcept();
    setPlayingId(null);
    stopHindiSpeech();
    setTheatreFilm(film);
  }

  function closeTheatre() {
    if (theatreVideoRef.current) {
      theatreVideoRef.current.pause();
    }
    stopHindiSpeech();
    setTheatreFilm(null);
  }

  return (
    <section id="films" className="bg-white border-t border-b border-[#e8dfd3]">
      <div className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs uppercase tracking-[0.24em] text-[#956a25]">
            हिन्दी ब्रांड फिल्म्स · {shopName}
          </p>
          <h2
            className="font-display text-3xl md:text-4xl font-semibold text-[#2b1d1d] mt-2"
            style={{ textWrap: 'balance' }}
          >
            Hindi Brand Films &amp; Star Stories
          </h2>
          <p className="text-sm text-[#6d5c5a] mt-2">
            AI celebrity-inspired film ambassadors speaking in Hindi about {shopName}&apos;s 22K
            hallmarked gold, certified diamonds, and 24K bullion heritage.
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-3 gap-7">
          {HINDI_FILMS.map((film) => {
            const isPlaying = playingId === film.id;
            const t = currentTimes[film.id] ?? 0;
            const activeBeat =
              film.beats.find((b) => t >= b.startSec && t < b.endSec) ?? film.beats[0];

            return (
              <div
                key={film.id}
                className="group relative aspect-[3/4] overflow-hidden bg-[#431214] border border-[#e8dfd3]"
              >
                <video
                  ref={(el) => {
                    videoRefs.current[film.id] = el;
                  }}
                  src={film.videoUrl}
                  poster={film.posterUrl}
                  playsInline
                  preload="metadata"
                  muted={muted}
                  aria-label={`${film.actressNameHi} — ${film.titleHi}`}
                  onTimeUpdate={(e) => {
                    const sec = e.currentTarget.currentTime;
                    setCurrentTimes((prev) => ({ ...prev, [film.id]: sec }));
                  }}
                  onEnded={() => {
                    setPlayingId((prev) => (prev === film.id ? null : prev));
                    setCurrentTimes((prev) => ({ ...prev, [film.id]: 0 }));
                  }}
                  className="w-full h-full object-cover object-top"
                />

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#431214]/95 via-[#431214]/25 to-[#431214]/35" />

                {/* Top Film Bar */}
                <div className="absolute inset-x-0 top-0 p-4 flex items-center justify-between gap-2 z-10">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-[#eed7a1] bg-[#431214]/75 px-2.5 py-1 border border-[#eed7a1]/35">
                    हिन्दी · Hindi Film
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={muted ? 'Unmute Hindi voice' : 'Mute Hindi voice'}
                      className="w-8 h-8 bg-[#431214]/80 hover:bg-[#832729] border border-[#eed7a1]/40 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openTheatre(film)}
                      aria-label={`Watch ${film.titleHi} in full view`}
                      className="w-8 h-8 bg-[#431214]/80 hover:bg-[#832729] border border-[#eed7a1]/40 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Center Play/Pause Trigger */}
                <button
                  type="button"
                  onClick={() => handleTogglePlay(film)}
                  aria-label={
                    isPlaying
                      ? `Pause ${film.titleHi}`
                      : `Play Hindi video by ${film.actressNameHi}`
                  }
                  className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-14 h-14 rounded-full bg-[#832729]/90 hover:bg-[#b88635] border border-[#eed7a1] text-white flex items-center justify-center transition-all cursor-pointer ${
                    isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
                  }`}
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>

                {/* Lower Third: Live Hindi Dialogue + Actress Attribution */}
                <div className="absolute inset-x-0 bottom-0 p-5 text-white space-y-2 z-10">
                  {isPlaying && activeBeat && (
                    <div className="bg-[#431214]/90 border border-[#eed7a1]/45 px-3 py-2 text-xs leading-relaxed text-[#f7efe2] backdrop-blur-sm">
                      &ldquo;{activeBeat.hindi}&rdquo;
                    </div>
                  )}

                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#eed7a1]">
                    {film.actressNameHi} · {film.titleEn}
                  </p>
                  <h3 className="font-display text-2xl font-semibold leading-tight">
                    {film.titleHi}
                  </h3>
                  {!isPlaying && (
                    <p className="text-xs text-[#f7efe2]/90 leading-relaxed line-clamp-2">
                      &ldquo;{film.beats[0].hindi}&rdquo;
                    </p>
                  )}

                  <div className="pt-1 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleTogglePlay(film)}
                      className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#eed7a1] hover:text-white cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>रोकें / Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>सुनें (हिन्दी) · Play</span>
                        </>
                      )}
                    </button>
                    <a
                      href="#collections"
                      onClick={() => onSelectCategory(film.category)}
                      className="text-xs uppercase tracking-widest text-[#f7efe2] underline underline-offset-4 hover:text-[#eed7a1]"
                    >
                      {film.ctaLabel}
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Wedding Atelier Split Showcase */}
      <div className="max-w-7xl mx-auto grid lg:grid-cols-2 items-stretch border-t border-[#e8dfd3]">
        <div className="min-h-[340px] lg:min-h-[460px] overflow-hidden bg-[#431214]">
          <img
            src="/src/assets/images/model_lady_showroom_campaign_1796810970920.jpg"
            alt="Model wearing Ajay Jewellers 22K temple gold necklace inside the Kali Mandir Chowk luxury showroom"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="p-8 md:p-14 lg:p-16 flex flex-col justify-center bg-[#faf6f0]">
          <p className="text-xs uppercase tracking-[0.22em] text-[#956a25]">
            Wedding Atelier · {shopName}
          </p>
          <h2
            className="font-display text-3xl md:text-4xl font-semibold text-[#2b1d1d] mt-2"
            style={{ textWrap: 'balance' }}
          >
            Experience Our Showroom in Person
          </h2>
          <p className="text-sm md:text-base text-[#6d5c5a] leading-relaxed mt-4 max-w-lg">
            Try heirloom 22K hallmarked bridal sets, uncut polki chokers, and certified diamond
            jewellery with personalized styling at our Kali Mandir Chowk, Near SBI Main Branch
            showroom in Araria.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#collections"
              onClick={() => onSelectCategory('bridal')}
              className="inline-block px-7 py-3.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-[0.16em] transition-colors"
            >
              Explore Bridal Sets
            </a>
            <a
              href="#schemes"
              className="inline-block px-7 py-3.5 border border-[#832729] text-[#832729] hover:bg-[#832729] hover:text-white text-xs uppercase tracking-[0.16em] transition-colors"
            >
              Join Gold Savings
            </a>
          </div>
        </div>
      </div>

      {/* Theatre View Modal for Any Hindi Film */}
      {theatreFilm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
          role="dialog"
          aria-label={`${theatreFilm.actressNameHi} — ${theatreFilm.titleHi}`}
        >
          <div className="w-full max-w-3xl bg-[#faf6f0] border border-[#e8dfd3] grid md:grid-cols-2 overflow-hidden max-h-[90vh]">
            <div className="aspect-[3/4] bg-[#431214] relative">
              <video
                ref={theatreVideoRef}
                src={theatreFilm.videoUrl}
                poster={theatreFilm.posterUrl}
                controls
                autoPlay
                playsInline
                muted={muted}
                onPlay={() => {
                  if (!muted && theatreFilm) {
                    speakHindiScript(theatreFilm, 0);
                  }
                }}
                onPause={() => stopHindiSpeech()}
                onEnded={() => stopHindiSpeech()}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 md:p-8 bg-white flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#956a25]">
                    {theatreFilm.actressRole}
                  </p>
                  <button
                    type="button"
                    onClick={closeTheatre}
                    aria-label="Close Hindi film player"
                    className="p-1.5 text-[#6d5c5a] hover:text-[#2b1d1d] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#2b1d1d] mt-1">
                  {theatreFilm.actressNameHi}
                </h3>
                <p className="text-sm font-medium text-[#832729] mt-0.5">{theatreFilm.titleHi}</p>

                <div className="mt-5 space-y-3 border-t border-[#e8dfd3] pt-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#6d5c5a]">
                    हिन्दी संवाद · Hindi Script
                  </p>
                  {theatreFilm.beats.map((beat, index) => (
                    <p
                      key={index}
                      className="text-sm text-[#2b1d1d] leading-relaxed bg-[#faf6f0] border border-[#e8dfd3] px-3.5 py-2.5"
                    >
                      {beat.hindi}
                    </p>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="px-4 py-2.5 border border-[#e8dfd3] hover:border-[#b88635] text-xs uppercase tracking-widest text-[#832729] flex items-center gap-2 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{muted ? 'Unmute Hindi' : 'Mute Voice'}</span>
                </button>
                <a
                  href="#collections"
                  onClick={() => {
                    onSelectCategory(theatreFilm.category);
                    closeTheatre();
                  }}
                  className="flex-1 text-center px-5 py-2.5 bg-[#832729] hover:bg-[#5d1a1c] text-white text-xs uppercase tracking-widest transition-colors"
                >
                  {theatreFilm.ctaLabel}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

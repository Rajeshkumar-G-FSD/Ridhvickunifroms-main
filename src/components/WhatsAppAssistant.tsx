import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X, Send, CheckCheck, RotateCcw, CalendarClock, ArrowRight, Check } from 'lucide-react';
import WhatsAppIcon from './icons/WhatsAppIcon';
import { createEnquiry, OPEN_ASSISTANT_EVENT, PHONE_PATTERN } from '../lib/enquiryService';
import { WHATSAPP_LINK } from '../lib/contact';

// Guided, WhatsApp-style assistant: pick products → name → 10-digit WhatsApp
// number → convenient meeting day & time → review → saved to Firestore
// (`enquiries`), visible to the admin under Admin → Enquiries.

const OPTIONS = [
  'School Uniforms',
  'Kindergarten Uniforms',
  'Sports Wear & T-Shirts',
  'House T-Shirts',
  'Blazers',
  'Winter Wear & Hoodies',
  'Accessories (Ties, Belts, Socks)',
  'Branded Uniforms',
  'Corporate Uniforms',
  'Industrial Uniforms & Workwear',
  'Branded Uniform Fabrics',
  'Event & Club T-Shirts',
  'Dealer / Wholesale',
  'Other',
];

const SLOTS = [
  { label: '10:00 AM – 12:00 PM', startHour: 10 },
  { label: '12:00 PM – 2:00 PM', startHour: 12 },
  { label: '2:00 PM – 4:00 PM', startHour: 14 },
  { label: '4:00 PM – 6:00 PM', startHour: 16 },
  { label: '6:00 PM – 8:00 PM', startHour: 18 },
];

type Step = 'requirements' | 'name' | 'phone' | 'date' | 'slot' | 'review' | 'submitting' | 'done' | 'error';

interface Message {
  id: number;
  from: 'bot' | 'user';
  text: string;
  time: string;
}

const clock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Next 6 working days (Mon–Sat); today only while a slot is still ahead. */
function upcomingDays() {
  const days: { iso: string; label: string; sub: string; isToday: boolean }[] = [];
  const now = new Date();
  const lastSlotStart = SLOTS[SLOTS.length - 1].startHour;
  for (let offset = 0; days.length < 6 && offset < 14; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    if (d.getDay() === 0) continue; // Sunday
    if (offset === 0 && now.getHours() >= lastSlotStart - 1) continue;
    const weekday = d.toLocaleDateString([], { weekday: 'short' });
    const dayMonth = d.toLocaleDateString([], { day: 'numeric', month: 'short' });
    days.push({
      iso: isoDate(d),
      label: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : weekday,
      sub: dayMonth,
      isToday: offset === 0,
    });
  }
  return days;
}

/** WhatsApp-style *bold* formatting. */
function formatText(text: string): ReactNode {
  return text.split(/(\*[^*]+\*)/g).map((part, i) =>
    part.startsWith('*') && part.endsWith('*') ? <strong key={i}>{part.slice(1, -1)}</strong> : <span key={i}>{part}</span>
  );
}

export default function WhatsAppAssistant() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [step, setStep] = useState<Step>('requirements');
  const [showTip, setShowTip] = useState(false);

  const [requirements, setRequirements] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [day, setDay] = useState<{ iso: string; label: string; sub: string; isToday: boolean } | null>(null);
  const [slot, setSlot] = useState('');
  const [reference, setReference] = useState('');

  const idRef = useRef(0);
  const timers = useRef<number[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const days = useMemo(() => (open ? upcomingDays() : []), [open, step]);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  /** Bot replies appear one by one after a short "typing…" pause. */
  const botSay = useCallback((texts: string[], then?: () => void) => {
    setTyping(true);
    let delay = 650;
    texts.forEach((text, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setMessages((m) => [...m, { id: ++idRef.current, from: 'bot', text, time: clock() }]);
          if (i === texts.length - 1) {
            setTyping(false);
            then?.();
          }
        }, delay)
      );
      delay += Math.min(1200, 450 + text.length * 8);
    });
  }, []);

  const userSay = (text: string) => setMessages((m) => [...m, { id: ++idRef.current, from: 'user', text, time: clock() }]);

  const start = useCallback(() => {
    clearTimers();
    setMessages([]);
    setRequirements([]);
    setName('');
    setPhone('');
    setPhoneTouched(false);
    setDay(null);
    setSlot('');
    setReference('');
    setStep('requirements');
    botSay([
      'Hi there 👋 Welcome to *Ridhvick Uniforms*!',
      "I'll take a few quick details and book a call with our team — it takes less than a minute.",
      'What are you looking for? You can pick *one or more* 👇',
    ]);
  }, [botSay]);

  // Open on first visit of the panel; allow other buttons to open it.
  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener(OPEN_ASSISTANT_EVENT, handler);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, handler);
  }, []);

  useEffect(() => {
    if (open && !started) {
      setStarted(true);
      start();
    }
    if (open) setShowTip(false);
  }, [open, started, start]);

  // A gentle nudge bubble once per visit
  useEffect(() => {
    if (started) return undefined;
    const t = window.setTimeout(() => setShowTip(true), 4000);
    return () => window.clearTimeout(t);
  }, [started]);

  useEffect(() => () => clearTimers(), []);

  // Keep the latest message in view and focus the active input
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing, step]);
  useEffect(() => {
    if (open && !typing && (step === 'name' || step === 'phone')) inputRef.current?.focus();
  }, [open, typing, step]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // ---- step handlers ----
  const confirmRequirements = () => {
    if (!requirements.length) return;
    userSay(requirements.join(', '));
    setStep('name');
    botSay(['Great choice! 🙌', 'May I know your *name*?']);
  };

  const submitName = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) return;
    setName(clean);
    userSay(clean);
    setStep('phone');
    botSay([`Nice to meet you, *${clean.split(' ')[0]}*! 😊`, 'Please share your *WhatsApp number* (10 digits) so our team can reach you.']);
  };

  const submitPhone = (e: FormEvent) => {
    e.preventDefault();
    setPhoneTouched(true);
    if (!PHONE_PATTERN.test(phone)) return;
    userSay(`+91 ${phone.slice(0, 5)} ${phone.slice(5)}`);
    setStep('date');
    botSay(['Thanks! 📞', 'When would you like to *discuss your requirement* with our team? Pick a convenient day 📅']);
  };

  const pickDay = (d: (typeof days)[number]) => {
    setDay(d);
    userSay(`${d.label}, ${d.sub}`);
    setStep('slot');
    botSay(['And what *time* suits you best? ⏰']);
  };

  const pickSlot = (label: string) => {
    setSlot(label);
    userSay(label);
    setStep('review');
    botSay(['Perfect! Here’s a quick summary — please confirm 👇']);
  };

  const submit = async () => {
    if (!day) return;
    setStep('submitting');
    userSay('Confirm ✅');
    setTyping(true);
    try {
      const id = await createEnquiry({
        name,
        phone,
        requirements,
        meetingDate: day.iso,
        // A real date for the admin (not "Today"/"Tomorrow", which go stale)
        meetingDateLabel: new Date(`${day.iso}T00:00:00`).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        meetingSlot: slot,
        page: pathname,
      });
      setTyping(false);
      const ref = id.slice(0, 6).toUpperCase();
      setReference(ref);
      setStep('done');
      botSay([
        `All set, *${name.split(' ')[0]}*! 🎉 Your enquiry is booked.`,
        `Our team will call you on *+91 ${phone}* on *${day.label} (${day.sub})*, *${slot}*.`,
        `Reference: *#${ref}*`,
      ]);
    } catch {
      setTyping(false);
      setStep('error');
      botSay(["Sorry, we couldn't save your enquiry just now 😕", 'Please try again, or message us directly on WhatsApp.']);
    }
  };

  const whatsappSummary = `${WHATSAPP_LINK}?text=${encodeURIComponent(
    [
      'Hi Ridhvick Uniforms, I just submitted an enquiry on your website.',
      reference ? `Reference: #${reference}` : '',
      `Name: ${name}`,
      `WhatsApp: +91 ${phone}`,
      `Looking for: ${requirements.join(', ')}`,
      day ? `Preferred call: ${day.label} (${day.sub}), ${slot}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  )}`;

  if (pathname.startsWith('/admin')) return null;

  const phoneValid = PHONE_PATTERN.test(phone);
  const nowHour = new Date().getHours();

  return (
    <>
      {/* Launcher */}
      <div className="fixed right-4 bottom-4 sm:right-6 sm:bottom-6 z-[55] flex items-end gap-3">
        <AnimatePresence>
          {showTip && !open && (
            <motion.button
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              onClick={() => setOpen(true)}
              className="hidden sm:block mb-2 max-w-[220px] rounded-2xl rounded-br-sm bg-white px-4 py-3 text-left text-[13px] text-[#111b21] shadow-[0_10px_30px_rgba(0,0,0,0.15)] cursor-pointer"
            >
              <span className="font-semibold">Need uniforms?</span> Chat with us on WhatsApp — get a quote in a minute.
            </motion.button>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {!open && (
            <motion.button
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              onClick={() => setOpen(true)}
              aria-label="Chat with Ridhvick Uniforms on WhatsApp"
              className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_rgba(37,211,102,0.45)] flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
            >
              <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-30" />
              <WhatsAppIcon className="relative w-7 h-7 sm:w-8 sm:h-8" />
              {!started && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full bg-red-500 text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                  1
                </span>
              )}
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Chat window */}
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="WhatsApp chat with Ridhvick Uniforms"
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="fixed z-[65] inset-0 sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[390px] sm:h-[min(640px,calc(100vh-48px))] flex flex-col overflow-hidden sm:rounded-2xl bg-[#efeae2] shadow-[0_24px_60px_rgba(0,0,0,0.3)]"
          >
            {/* Header */}
            <div className="flex items-center gap-3 bg-[#008069] text-white px-3 sm:px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <span className="relative w-10 h-10 rounded-full overflow-hidden bg-black shrink-0 ring-2 ring-white/30">
                <img src="/images/ridhvick_logo.jpeg" alt="" className="w-full h-full object-cover" />
              </span>
              <div className="flex-grow min-w-0">
                <p className="text-[15px] font-semibold leading-tight truncate">Ridhvick Uniforms</p>
                <p className="text-xs text-white/80">{typing ? 'typing…' : 'online · replies instantly'}</p>
              </div>
              <button
                onClick={start}
                aria-label="Start a new enquiry"
                title="Start over"
                className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="w-[18px] h-[18px]" />
              </button>
              <button onClick={() => setOpen(false)} aria-label="Close chat" className="p-2 rounded-full hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-grow overflow-y-auto px-3 sm:px-4 py-4 space-y-2"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(0,0,0,0.035) 1px, transparent 1px), radial-gradient(rgba(0,0,0,0.025) 1px, transparent 1px)',
                backgroundSize: '22px 22px, 22px 22px',
                backgroundPosition: '0 0, 11px 11px',
              }}
            >
              <div className="flex justify-center mb-2">
                <span className="rounded-md bg-[#fff5c4] px-3 py-1.5 text-[11px] text-[#54656f] text-center shadow-sm max-w-[90%]">
                  🔒 Your details are shared only with the Ridhvick Uniforms team.
                </span>
              </div>

              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`relative max-w-[82%] rounded-lg px-3 pt-2 pb-1.5 text-[14px] leading-snug text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] ${
                      m.from === 'user' ? 'bg-[#d9fdd3] rounded-tr-none' : 'bg-white rounded-tl-none'
                    }`}
                  >
                    <span className="whitespace-pre-wrap break-words">{formatText(m.text)}</span>
                    <span className="float-right ml-3 mt-1.5 flex items-center gap-1 text-[10.5px] text-[#667781] leading-none">
                      {m.time}
                      {m.from === 'user' && <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />}
                    </span>
                  </div>
                </motion.div>
              ))}

              {/* Summary card */}
              {!typing && (step === 'review' || step === 'submitting') && day && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start">
                  <div className="max-w-[88%] w-full rounded-lg rounded-tl-none bg-white p-3 text-[13px] text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
                    <p className="font-semibold text-[#008069] flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4" /> Enquiry summary
                    </p>
                    <dl className="mt-2 space-y-1.5">
                      {[
                        ['Name', name],
                        ['WhatsApp', `+91 ${phone}`],
                        ['Looking for', requirements.join(', ')],
                        ['Call on', `${day.label}, ${day.sub}`],
                        ['Time', slot],
                      ].map(([k, v]) => (
                        <div key={k} className="flex gap-2">
                          <dt className="w-[78px] shrink-0 text-[#667781]">{k}</dt>
                          <dd className="font-medium">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </motion.div>
              )}

              {typing && (
                <div className="flex justify-start">
                  <div className="rounded-lg rounded-tl-none bg-white px-4 py-3 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="w-2 h-2 rounded-full bg-[#8696a0]"
                        animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                        transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reply area — changes with each step */}
            <div className="bg-[#f0f2f5] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-black/5">
              {typing ? (
                <p className="text-center text-xs text-[#667781] py-2">Ridhvick Uniforms is typing…</p>
              ) : step === 'requirements' ? (
                <div>
                  <div className="max-h-[190px] overflow-y-auto flex flex-wrap gap-1.5 pr-1">
                    {OPTIONS.map((o) => {
                      const on = requirements.includes(o);
                      return (
                        <button
                          key={o}
                          onClick={() => setRequirements((r) => (on ? r.filter((x) => x !== o) : [...r, o]))}
                          aria-pressed={on}
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                            on ? 'bg-[#008069] border-[#008069] text-white' : 'bg-white border-[#d1d7db] text-[#008069] hover:border-[#008069]'
                          }`}
                        >
                          {on && <Check className="w-3.5 h-3.5" />} {o}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={confirmRequirements}
                    disabled={!requirements.length}
                    className="mt-2.5 w-full h-11 rounded-full bg-[#008069] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:bg-[#017561] transition-colors"
                  >
                    {requirements.length ? `Continue with ${requirements.length} selected` : 'Select at least one'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : step === 'name' ? (
                <form onSubmit={submitName} className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 60))}
                    placeholder="Type your name"
                    aria-label="Your name"
                    autoComplete="name"
                    className="flex-grow h-11 rounded-full bg-white px-4 text-[15px] text-[#111b21] outline-none placeholder:text-[#8696a0]"
                  />
                  <button
                    type="submit"
                    disabled={name.trim().length < 2}
                    aria-label="Send name"
                    className="w-11 h-11 shrink-0 rounded-full bg-[#008069] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </form>
              ) : step === 'phone' ? (
                <form onSubmit={submitPhone}>
                  <div className="flex items-center gap-2">
                    <div className={`flex-grow flex items-center h-11 rounded-full bg-white px-4 ring-1 ${phoneTouched && !phoneValid ? 'ring-red-400' : 'ring-transparent'}`}>
                      <span className="text-[15px] text-[#54656f] font-medium pr-2 border-r border-[#d1d7db] mr-2">+91</span>
                      <input
                        ref={inputRef}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        onBlur={() => phone && setPhoneTouched(true)}
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        placeholder="10-digit WhatsApp number"
                        aria-label="WhatsApp number, 10 digits"
                        aria-invalid={phoneTouched && !phoneValid}
                        className="flex-grow min-w-0 bg-transparent text-[15px] tracking-wide text-[#111b21] outline-none placeholder:text-[#8696a0] placeholder:tracking-normal"
                      />
                      <span className={`text-[11px] tabular-nums ${phoneValid ? 'text-[#008069]' : 'text-[#8696a0]'}`}>{phone.length}/10</span>
                    </div>
                    <button
                      type="submit"
                      disabled={!phoneValid}
                      aria-label="Send number"
                      className="w-11 h-11 shrink-0 rounded-full bg-[#008069] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                  {phoneTouched && !phoneValid && (
                    <p className="mt-1.5 px-3 text-[12px] text-red-500">Please enter exactly 10 digits.</p>
                  )}
                </form>
              ) : step === 'date' ? (
                <div className="grid grid-cols-3 gap-2">
                  {days.map((d) => (
                    <button
                      key={d.iso}
                      onClick={() => pickDay(d)}
                      className="rounded-xl bg-white border border-[#d1d7db] hover:border-[#008069] px-2 py-2 text-center cursor-pointer transition-colors"
                    >
                      <span className="block text-[13px] font-semibold text-[#008069]">{d.label}</span>
                      <span className="block text-[11px] text-[#667781]">{d.sub}</span>
                    </button>
                  ))}
                </div>
              ) : step === 'slot' ? (
                <div className="grid grid-cols-2 gap-2">
                  {SLOTS.map((s) => {
                    const past = !!day?.isToday && s.startHour <= nowHour;
                    return (
                      <button
                        key={s.label}
                        onClick={() => pickSlot(s.label)}
                        disabled={past}
                        className="rounded-xl bg-white border border-[#d1d7db] hover:border-[#008069] px-2 py-2.5 text-[12.5px] font-semibold text-[#008069] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        {s.label}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => pickSlot('Any time is fine')}
                    className="rounded-xl bg-white border border-[#d1d7db] hover:border-[#008069] px-2 py-2.5 text-[12.5px] font-semibold text-[#008069] cursor-pointer transition-colors"
                  >
                    Any time is fine
                  </button>
                </div>
              ) : step === 'review' || step === 'submitting' ? (
                <div className="flex gap-2">
                  <button
                    onClick={start}
                    disabled={step === 'submitting'}
                    className="h-11 px-4 rounded-full bg-white border border-[#d1d7db] text-[13px] font-semibold text-[#54656f] cursor-pointer disabled:opacity-40"
                  >
                    Edit
                  </button>
                  <button
                    onClick={submit}
                    disabled={step === 'submitting'}
                    className="flex-grow h-11 rounded-full bg-[#008069] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {step === 'submitting' ? 'Saving…' : 'Confirm & Book Call'} <Check className="w-4 h-4" />
                  </button>
                </div>
              ) : step === 'done' ? (
                <div className="flex flex-col gap-2">
                  <a
                    href={whatsappSummary}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 rounded-full bg-[#25D366] text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <WhatsAppIcon className="w-4 h-4" /> Continue on WhatsApp
                  </a>
                  <button onClick={start} className="h-10 rounded-full bg-white border border-[#d1d7db] text-[13px] font-semibold text-[#54656f] cursor-pointer">
                    Start a new enquiry
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button onClick={submit} className="flex-grow h-11 rounded-full bg-[#008069] text-white text-sm font-semibold cursor-pointer">
                    Try again
                  </button>
                  <a
                    href={whatsappSummary}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-grow h-11 rounded-full bg-[#25D366] text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <WhatsAppIcon className="w-4 h-4" /> WhatsApp us
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

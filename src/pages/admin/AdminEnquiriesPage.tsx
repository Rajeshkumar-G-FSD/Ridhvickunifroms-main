import { useEffect, useMemo, useState } from 'react';
import { Search, Trash2, Phone, CalendarClock, Inbox, X } from 'lucide-react';
import WhatsAppIcon from '../../components/icons/WhatsAppIcon';
import {
  Enquiry,
  EnquiryStatus,
  ENQUIRY_STATUSES,
  subscribeToEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
} from '../../lib/enquiryService';
import { formatRelativeTime } from '../../lib/adminUi';

const STATUS_STYLE: Record<EnquiryStatus, string> = {
  new: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminEnquiriesPage() {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<EnquiryStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeToEnquiries(
        (next) => {
          setItems(next);
          setIsLoading(false);
          setError('');
        },
        (err) => {
          setIsLoading(false);
          setError(err.message);
        }
      ),
    []
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items.length };
    ENQUIRY_STATUSES.forEach((s) => (c[s.value] = items.filter((i) => i.status === s.value).length));
    return c;
  }, [items]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (i) =>
        (filter === 'all' || i.status === filter) &&
        (!q ||
          i.name.toLowerCase().includes(q) ||
          i.phone.includes(q) ||
          i.requirements.some((r) => r.toLowerCase().includes(q)))
    );
  }, [items, filter, search]);

  const waLink = (e: Enquiry) =>
    `https://wa.me/91${e.phone}?text=${encodeURIComponent(
      `Hi ${e.name.split(' ')[0]}, this is Ridhvick Uniforms regarding your enquiry for ${e.requirements.join(', ')}.`
    )}`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-headline font-black text-brand-blue">Enquiries</h1>
        <p className="text-xs text-brand-muted font-sans mt-1">
          Leads from the website’s WhatsApp assistant — updates live as visitors submit.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[{ value: 'all' as const, label: 'All' }, ...ENQUIRY_STATUSES].map((s) => (
          <button
            key={s.value}
            onClick={() => setFilter(s.value)}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
              filter === s.value ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-border/20 bg-white hover:border-brand-blue/40'
            }`}
          >
            <span className={`block text-2xl font-headline font-black ${filter === s.value ? '' : 'text-brand-blue'}`}>
              {counts[s.value] ?? 0}
            </span>
            <span className={`block text-xs font-headline font-semibold ${filter === s.value ? 'text-white/80' : 'text-brand-muted'}`}>
              {s.label}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 bg-white rounded-xl border border-brand-border/20 px-3 h-11">
        <Search className="w-4 h-4 text-brand-muted" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, phone or product"
          className="flex-grow outline-none text-sm font-sans text-brand-blue bg-transparent"
        />
        {search && (
          <button onClick={() => setSearch('')} aria-label="Clear search" className="text-brand-muted hover:text-brand-blue cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p className="font-headline font-bold">Couldn’t load enquiries.</p>
          <p className="mt-1 text-xs">
            {error} — make sure the Firestore rules from <code>firestore.rules</code> are published in the Firebase Console.
          </p>
        </div>
      ) : isLoading ? (
        <p className="text-sm text-brand-muted font-sans">Loading enquiries…</p>
      ) : visible.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-brand-border/30 rounded-xl bg-white">
          <Inbox className="w-8 h-8 text-brand-muted mx-auto" />
          <p className="mt-3 text-sm text-brand-muted font-sans">
            {items.length === 0 ? 'No enquiries yet. They will appear here as soon as a visitor submits.' : 'No enquiries match this filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visible.map((e) => (
            <article key={e.id} className="bg-white rounded-xl border border-brand-border/20 shadow-sm p-5 flex flex-col gap-4">
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-headline font-black text-brand-blue truncate">{e.name}</h2>
                  <p className="text-xs text-brand-muted font-sans mt-0.5">
                    #{e.id.slice(0, 6).toUpperCase()} · {formatRelativeTime(e.createdAt)}
                  </p>
                </div>
                <select
                  value={e.status}
                  onChange={(ev) => updateEnquiryStatus(e.id, ev.target.value as EnquiryStatus)}
                  aria-label={`Status for ${e.name}`}
                  className={`h-8 px-2.5 rounded-full border text-xs font-headline font-bold outline-none cursor-pointer ${STATUS_STYLE[e.status]}`}
                >
                  {ENQUIRY_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </header>

              <dl className="grid grid-cols-1 gap-2.5 text-sm font-sans">
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-brand-muted shrink-0" />
                  <a href={`tel:+91${e.phone}`} className="font-semibold text-brand-blue hover:underline">
                    +91 {e.phone.slice(0, 5)} {e.phone.slice(5)}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <CalendarClock className="w-4 h-4 text-brand-muted shrink-0" />
                  <span className="text-brand-dark">
                    {e.meetingDateLabel || e.meetingDate} · <span className="font-semibold">{e.meetingSlot}</span>
                  </span>
                </div>
              </dl>

              <div className="flex flex-wrap gap-1.5">
                {e.requirements.map((r) => (
                  <span key={r} className="rounded-full bg-brand-light border border-brand-border/30 px-2.5 py-1 text-[11px] font-headline font-semibold text-brand-blue">
                    {r}
                  </span>
                ))}
              </div>

              <footer className="flex items-center gap-2 pt-3 border-t border-brand-border/10">
                <a
                  href={waLink(e)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#25D366] text-white text-xs font-headline font-bold hover:brightness-95"
                >
                  <WhatsAppIcon className="w-4 h-4" /> WhatsApp
                </a>
                <a
                  href={`tel:+91${e.phone}`}
                  className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-brand-border/30 text-brand-blue text-xs font-headline font-bold hover:bg-brand-light"
                >
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
                <span className="ml-auto text-[11px] text-brand-muted font-sans truncate max-w-[30%]" title={`Submitted from ${e.page}`}>
                  {e.page}
                </span>
                {confirmDelete === e.id ? (
                  <span className="flex items-center gap-1.5">
                    <button
                      onClick={() => deleteEnquiry(e.id).then(() => setConfirmDelete(null))}
                      className="h-9 px-3 rounded-lg bg-red-600 text-white text-xs font-headline font-bold cursor-pointer"
                    >
                      Delete
                    </button>
                    <button onClick={() => setConfirmDelete(null)} className="h-9 px-3 rounded-lg border border-brand-border/30 text-xs font-headline font-bold text-brand-muted cursor-pointer">
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => setConfirmDelete(e.id)}
                    aria-label={`Delete enquiry from ${e.name}`}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-brand-muted hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

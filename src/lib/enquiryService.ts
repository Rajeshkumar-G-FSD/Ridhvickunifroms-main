import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';

// Leads captured by the WhatsApp assistant. Anyone may create one (validated
// by firestore.rules); only a signed-in admin can read, update or delete.
const ENQUIRIES = 'enquiries';

export type EnquiryStatus = 'new' | 'contacted' | 'scheduled' | 'closed';

export const ENQUIRY_STATUSES: { value: EnquiryStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'scheduled', label: 'Meeting Fixed' },
  { value: 'closed', label: 'Closed' },
];

export interface EnquiryInput {
  name: string;
  /** Exactly 10 digits, no country code. */
  phone: string;
  requirements: string[];
  /** YYYY-MM-DD */
  meetingDate: string;
  meetingDateLabel: string;
  meetingSlot: string;
  page: string;
}

export interface Enquiry extends EnquiryInput {
  id: string;
  countryCode: string;
  status: EnquiryStatus;
  source: string;
  createdAt: number;
}

export const PHONE_PATTERN = /^[0-9]{10}$/;

export async function createEnquiry(input: EnquiryInput) {
  const ref = await addDoc(collection(db, ENQUIRIES), {
    name: input.name.trim(),
    phone: input.phone,
    countryCode: '+91',
    requirements: input.requirements,
    meetingDate: input.meetingDate,
    meetingDateLabel: input.meetingDateLabel,
    meetingSlot: input.meetingSlot,
    page: input.page.slice(0, 200),
    source: 'whatsapp-assistant',
    status: 'new',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export function subscribeToEnquiries(onChange: (items: Enquiry[]) => void, onError?: (error: Error) => void) {
  const q = query(collection(db, ENQUIRIES), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) =>
      onChange(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name ?? '',
            phone: data.phone ?? '',
            countryCode: data.countryCode ?? '+91',
            requirements: data.requirements ?? [],
            meetingDate: data.meetingDate ?? '',
            meetingDateLabel: data.meetingDateLabel ?? '',
            meetingSlot: data.meetingSlot ?? '',
            page: data.page ?? '',
            source: data.source ?? '',
            status: (data.status as EnquiryStatus) ?? 'new',
            createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          } satisfies Enquiry;
        })
      ),
    (error) => onError?.(error)
  );
}

export function updateEnquiryStatus(id: string, status: EnquiryStatus) {
  return updateDoc(doc(db, ENQUIRIES, id), { status });
}

export function deleteEnquiry(id: string) {
  return deleteDoc(doc(db, ENQUIRIES, id));
}

/** Opens the WhatsApp assistant from anywhere on the site (e.g. a CTA button). */
export const OPEN_ASSISTANT_EVENT = 'ridhvick:open-assistant';
export const openAssistant = () => window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT));

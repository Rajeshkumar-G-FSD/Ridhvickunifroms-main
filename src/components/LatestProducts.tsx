import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import WhatsAppIcon from './icons/WhatsAppIcon';
import { AnimatedHeading, AnimatedSubtitle } from './AnimatedText';
import { subscribeToCatalogItems } from '../lib/catalogService';
import { categoryLabel } from '../data/productCategories';
import { slideIn } from '../lib/motion';
import { WHATSAPP_LINK } from '../lib/contact';
import { CatalogItem } from '../types';

// Products added in Admin → Products, shown live on the customer pages for
// their categories. Renders nothing until at least one product exists.

interface LatestProductsProps {
  categories: string[];
  title?: string;
  intro?: string;
  id?: string;
  tone?: 'white' | 'tint';
}

const enquireLink = (item: CatalogItem) =>
  `${WHATSAPP_LINK}?text=${encodeURIComponent(
    `Hi Ridhvick Uniforms, I'm interested in "${item.title || item.name}" (${categoryLabel(item.category)}). Please share pricing and availability.\n\nQuantity:\nCity:`
  )}`;

export function ProductCard({ item, index }: { item: CatalogItem; index: number; key?: string }) {
  const [active, setActive] = useState(0);
  const images = item.images.length ? item.images : ['/images/ridhvick_logo.jpeg'];
  const title = item.title || item.name;

  return (
    <motion.article
      {...slideIn(index)}
      className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-brand-border/40 shadow-[0_6px_20px_rgba(0,52,111,0.06)] hover:shadow-[0_14px_32px_rgba(0,52,111,0.14)] transition-shadow"
    >
      <div className="relative aspect-[3/4] bg-gradient-to-b from-[#eef3fa] to-white">
        <img src={images[active]} alt={title} loading="lazy" className="w-full h-full object-contain" />
        <span className="absolute top-3 left-3 rounded-full bg-white/90 backdrop-blur px-2.5 py-1 text-[11px] font-headline font-bold text-brand-blue shadow-sm">
          {categoryLabel(item.category)}
        </span>
      </div>
      {images.length > 1 && (
        <div className="flex gap-1.5 px-3 pt-3">
          {images.slice(0, 5).map((src, i) => (
            <button
              key={src}
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1} of ${title}`}
              className={`w-10 h-10 rounded-md overflow-hidden border-2 bg-brand-light cursor-pointer ${
                i === active ? 'border-brand-green' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              <img src={src} alt="" className="w-full h-full object-contain" />
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col flex-grow p-4 sm:p-5">
        <h3 className="text-base sm:text-lg font-headline font-extrabold text-brand-blue leading-snug">{title}</h3>
        {item.title && item.name && item.title !== item.name && (
          <p className="mt-0.5 text-xs text-brand-muted font-headline font-semibold">{item.name}</p>
        )}
        {item.description && (
          <p className="mt-2 text-[13px] sm:text-sm text-brand-muted leading-relaxed line-clamp-3">{item.description}</p>
        )}
        <a
          href={enquireLink(item)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 pt-1 inline-flex items-center gap-2 self-start h-10 px-4 rounded-full bg-[#25D366] text-white text-[13px] font-headline font-bold hover:brightness-95 transition"
        >
          <WhatsAppIcon className="w-4 h-4" /> Enquire on WhatsApp <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </motion.article>
  );
}

export default function LatestProducts({
  categories,
  title = 'Latest Products',
  intro = 'Newly added to our collection — enquire on WhatsApp for pricing and availability.',
  id,
  tone = 'white',
}: LatestProductsProps) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const key = categories.join('|');

  useEffect(() => subscribeToCatalogItems(setItems), []);

  const visible = useMemo(() => items.filter((i) => categories.includes(i.category)), [items, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible.length) return null;

  return (
    <section id={id} className={`${tone === 'tint' ? 'bg-[#f5f8fc]' : 'bg-white'} py-14 sm:py-20 scroll-mt-16 sm:scroll-mt-[72px] xl:scroll-mt-[120px]`}>
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="text-center">
          <span className="block h-1 w-12 rounded-full bg-brand-green mb-4 mx-auto" />
          <AnimatedHeading
            text={title}
            align="center"
            className="text-2xl sm:text-3xl md:text-[38px] font-headline font-black text-brand-blue uppercase tracking-tight"
          />
          <AnimatedSubtitle text={intro} align="center" className="mt-4 text-[15px] sm:text-lg text-brand-muted leading-relaxed max-w-3xl mx-auto" />
        </div>
        <div className="mt-10 sm:mt-12 grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {visible.map((item, i) => (
            <ProductCard key={item.id} item={item} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

import { CATEGORY_PAGES } from './categoryPages';

// Every category an admin can file a product under, grouped as on the site.
// `shows` lists the customer pages where products in that category appear.

export type ProductGroup = 'School Uniforms' | 'Sports Wear & T-Shirts' | 'Corporate & Branded' | 'Fabrics';

export interface ProductCategory {
  slug: string;
  label: string;
  group: ProductGroup;
  shows: { label: string; to: string }[];
}

const GROUP_PAGES: Record<ProductGroup, { label: string; to: string }[]> = {
  'School Uniforms': [
    { label: 'School Uniforms page', to: '/school-uniforms' },
    { label: 'Digital Catalog › School Uniforms', to: '/digital-catalog/school-uniforms' },
  ],
  'Sports Wear & T-Shirts': [
    { label: 'Sports Wear & T-Shirts page', to: '/sports-wear-t-shirts' },
    { label: 'Digital Catalog › Sports Wear & T-Shirts', to: '/digital-catalog/sports-wear-t-shirts' },
  ],
  'Corporate & Branded': [
    { label: 'Branded Uniforms page', to: '/branded-uniforms' },
    { label: 'Corporate & Industrial Uniforms page', to: '/corporate-industrial-uniforms' },
    { label: 'Digital Catalog › Corporate & Industrial', to: '/digital-catalog/corporate-industrial-uniforms' },
  ],
  Fabrics: [
    { label: 'Branded Uniform Fabrics page', to: '/branded-uniform-fabrics' },
    { label: 'Digital Catalog › Branded Uniform Fabrics', to: '/digital-catalog/branded-uniform-fabrics' },
  ],
};

const fromCatalog = (slug: string, group: ProductGroup): ProductCategory => {
  const page = CATEGORY_PAGES.find((c) => c.slug === slug);
  const label = page?.label ?? slug;
  return { slug, label, group, shows: [{ label: `${label} catalog page`, to: `/catalog/${slug}` }, ...GROUP_PAGES[group]] };
};

const own = (slug: string, label: string, group: ProductGroup): ProductCategory => ({
  slug,
  label,
  group,
  shows: GROUP_PAGES[group],
});

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  fromCatalog('uniform-kindergarten', 'School Uniforms'),
  fromCatalog('uniform-primary-daily', 'School Uniforms'),
  fromCatalog('uniform-secondary-daily', 'School Uniforms'),
  fromCatalog('blazers', 'School Uniforms'),
  fromCatalog('hoodies', 'School Uniforms'),
  fromCatalog('camendo', 'School Uniforms'),
  fromCatalog('accessories', 'School Uniforms'),
  fromCatalog('uniform-primary-sports', 'Sports Wear & T-Shirts'),
  fromCatalog('uniform-secondary-sports', 'Sports Wear & T-Shirts'),
  fromCatalog('occasions', 'Sports Wear & T-Shirts'),
  own('branded-uniforms', 'Branded Uniforms', 'Corporate & Branded'),
  own('corporate-uniforms', 'Corporate Uniforms', 'Corporate & Branded'),
  own('industrial-uniforms', 'Industrial Uniforms', 'Corporate & Branded'),
  own('branded-uniform-fabrics', 'Branded Uniform Fabrics', 'Fabrics'),
];

export const PRODUCT_GROUPS: ProductGroup[] = ['School Uniforms', 'Sports Wear & T-Shirts', 'Corporate & Branded', 'Fabrics'];

export const getProductCategory = (slug: string) => PRODUCT_CATEGORIES.find((c) => c.slug === slug);

export const categoryLabel = (slug: string) => getProductCategory(slug)?.label ?? slug;

/** All category slugs in a group (used by the section pages' product grids). */
export const categoriesInGroup = (group: ProductGroup) =>
  PRODUCT_CATEGORIES.filter((c) => c.group === group).map((c) => c.slug);

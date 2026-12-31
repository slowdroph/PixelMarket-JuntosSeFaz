import { ProductModel, type Product } from './product.model.js';

type SeedProduct = Pick<
  Product,
  | 'name'
  | 'slug'
  | 'description'
  | 'price'
  | 'currency'
  | 'imageUrl'
  | 'category'
  | 'isActive'
>;

export const INITIAL_PRODUCTS: readonly SeedProduct[] = [
  {
    name: 'Creator UI Kit',
    slug: 'creator-ui-kit',
    description:
      'A complete Figma library with 120 ready-to-use components, design tokens and page templates for launching a polished creator brand.',
    price: 4900,
    currency: 'USD',
    imageUrl: 'https://picsum.photos/seed/pixelmarket-creator-ui-kit/1200/800',
    category: 'UI Kits & Templates',
    isActive: true,
  },
  {
    name: 'Notion Finance Tracker',
    slug: 'notion-finance-tracker',
    description:
      'A personal budgeting dashboard for Notion with monthly cash-flow views, savings goals and automatic category rollups.',
    price: 1900,
    currency: 'USD',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-notion-finance-tracker/1200/800',
    category: 'Notion Templates',
    isActive: true,
  },
  {
    name: 'Lightroom Preset Collection',
    slug: 'lightroom-preset-collection',
    description:
      'Twenty-four reusable color presets for desktop and mobile Lightroom, crafted for portraits, travel and product photography.',
    price: 2900,
    currency: 'USD',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-lightroom-preset-collection/1200/800',
    category: 'Photography',
    isActive: true,
  },
  {
    name: 'Focus Soundscape Pack',
    slug: 'focus-soundscape-pack',
    description:
      'High-quality looping ambient tracks and noise textures designed to help remote teams and students stay in deep work.',
    price: 1500,
    currency: 'USD',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-focus-soundscape-pack/1200/800',
    category: 'Audio',
    isActive: true,
  },
  {
    name: 'Launch Checklist for Solo Founders',
    slug: 'launch-checklist-for-solo-founders',
    description:
      'A practical 60-point launch checklist covering positioning, pricing, analytics and pre-launch validation for independent makers.',
    price: 900,
    currency: 'USD',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-launch-checklist/1200/800',
    category: 'Business Toolkit',
    isActive: true,
  },
  {
    name: 'Pixel Icon Set',
    slug: 'pixel-icon-set',
    description:
      'A crisp set of 240 interface icons in SVG and PNG formats, delivered in outline and solid styles for product teams.',
    price: 3900,
    currency: 'USD',
    imageUrl: 'https://picsum.photos/seed/pixelmarket-pixel-icon-set/1200/800',
    category: 'Design Assets',
    isActive: true,
  },
];

export interface SeedProductsResult {
  inserted: number;
  skipped: number;
  total: number;
}

export async function seedProducts(): Promise<SeedProductsResult> {
  let inserted = 0;

  for (const product of INITIAL_PRODUCTS) {
    const result = await ProductModel.updateOne(
      { slug: product.slug },
      { $setOnInsert: product },
      { upsert: true, setDefaultsOnInsert: true },
    ).exec();

    if (result.upsertedCount === 1) {
      inserted += 1;
    }
  }

  return {
    inserted,
    skipped: INITIAL_PRODUCTS.length - inserted,
    total: INITIAL_PRODUCTS.length,
  };
}

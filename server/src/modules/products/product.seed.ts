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
    name: 'Kit de UI para Criadores',
    slug: 'creator-ui-kit',
    description:
      'Uma biblioteca completa para Figma com 120 componentes prontos para uso, tokens de design e templates de página para lançar uma marca de criador com acabamento profissional.',
    price: 4900,
    currency: 'BRL',
    imageUrl: 'https://picsum.photos/seed/pixelmarket-creator-ui-kit/1200/800',
    category: 'Kits de UI e Templates',
    isActive: true,
  },
  {
    name: 'Controle Financeiro no Notion',
    slug: 'notion-finance-tracker',
    description:
      'Um painel pessoal de orçamento para o Notion com visões mensais de fluxo de caixa, metas de economia e agrupamento automático por categoria.',
    price: 1900,
    currency: 'BRL',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-notion-finance-tracker/1200/800',
    category: 'Templates para Notion',
    isActive: true,
  },
  {
    name: 'Coleção de Presets para Lightroom',
    slug: 'lightroom-preset-collection',
    description:
      'Vinte e quatro presets de cor reutilizáveis para o Lightroom em desktop e celular, criados para retratos, viagens e fotografia de produtos.',
    price: 2900,
    currency: 'BRL',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-lightroom-preset-collection/1200/800',
    category: 'Fotografia',
    isActive: true,
  },
  {
    name: 'Pacote de Paisagens Sonoras para Foco',
    slug: 'focus-soundscape-pack',
    description:
      'Faixas ambientes em loop de alta qualidade e texturas de ruído criadas para ajudar equipes remotas e estudantes a manter o foco no trabalho profundo.',
    price: 1500,
    currency: 'BRL',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-focus-soundscape-pack/1200/800',
    category: 'Áudio',
    isActive: true,
  },
  {
    name: 'Checklist de Lançamento para Fundadores Solo',
    slug: 'launch-checklist-for-solo-founders',
    description:
      'Um checklist prático de 60 pontos para lançamento, cobrindo posicionamento, precificação, análises e validação pré-lançamento para criadores independentes.',
    price: 900,
    currency: 'BRL',
    imageUrl:
      'https://picsum.photos/seed/pixelmarket-launch-checklist/1200/800',
    category: 'Kit de Ferramentas para Negócios',
    isActive: true,
  },
  {
    name: 'Conjunto de ícones Pixel',
    slug: 'pixel-icon-set',
    description:
      'Um conjunto nítido de 240 ícones de interface em SVG e PNG, entregues nos estilos contorno e preenchido para equipes de produto.',
    price: 3900,
    currency: 'BRL',
    imageUrl: 'https://picsum.photos/seed/pixelmarket-pixel-icon-set/1200/800',
    category: 'Recursos de Design',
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

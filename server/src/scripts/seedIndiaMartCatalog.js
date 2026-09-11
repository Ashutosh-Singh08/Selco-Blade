import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Application } from '../models/Application.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';
import { createProduct, updateProduct } from '../services/product.service.js';
import { slugify } from '../utils/slugify.js';

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) {
  console.error('[catalog] Database connection is required.');
  process.exit(1);
}

const categorySeeds = [
  {
    name: 'Bandknife Blades',
    slug: 'bandknife-blades',
    description: 'Continuous bandknife blades for tissue, leather, EVA, foam and other industrial cutting applications.',
    sortOrder: 10
  },
  {
    name: 'Paper Cutting Blades',
    slug: 'paper-cutting-blades',
    description: 'Round and industrial blades used for paper and tissue converting operations.',
    sortOrder: 20
  },
  {
    name: 'Industrial Cutters',
    slug: 'industrial-cutters',
    description: 'General industrial cutting tools and circular cutters.',
    sortOrder: 30
  }
];

const applicationSeeds = [
  { name: 'Foam & Cushioning', shortDescription: 'Cutting solutions for foam and cushioning materials.', sortOrder: 10 },
  { name: 'Textile & Fabric', shortDescription: 'Cutting solutions for textile and fabric production.', sortOrder: 20 },
  { name: 'Leather & Synthetics', shortDescription: 'Splitting and cutting for leather and synthetic sheet materials.', sortOrder: 30 },
  { name: 'Rubber, EVA & Cork', shortDescription: 'Cutting and splitting for EVA, rubber and cork materials.', sortOrder: 40 },
  { name: 'Tissue & Conversion', shortDescription: 'Paper, tissue and converting-line cutting applications.', sortOrder: 50 },
  { name: 'Food Processing', shortDescription: 'Application-specific industrial slicing solutions.', sortOrder: 60 },
  { name: 'Industrial & Metal Cutting', shortDescription: 'General industrial and metal-oriented cutting applications.', sortOrder: 70 }
];

const commonDefinitionSeeds = [
  { name: 'Material', key: 'material', valueType: 'TEXT', sortOrder: 10 },
  { name: 'Brand', key: 'brand', valueType: 'TEXT', sortOrder: 30 },
  { name: 'Country of Origin', key: 'country_of_origin', valueType: 'TEXT', sortOrder: 50 },
  { name: 'Usage', key: 'usage', valueType: 'TEXT', sortOrder: 60 },
  { name: 'Shape', key: 'shape', valueType: 'TEXT', sortOrder: 70 },
  { name: 'Color', key: 'color', valueType: 'TEXT', sortOrder: 80 },
  { name: 'Surface Treatment', key: 'surface_treatment', valueType: 'TEXT', sortOrder: 90 },
  { name: 'Product Type', key: 'product_type', valueType: 'TEXT', sortOrder: 100 },
  { name: 'Rust Proof', key: 'rust_proof', valueType: 'BOOLEAN', sortOrder: 110 },
  { name: 'Diameter', key: 'diameter', valueType: 'TEXT', sortOrder: 120 }
];


const bandknifeDefinitionSeeds = [
  { name: 'Length', key: 'length', valueType: 'MEASUREMENT', unit: 'mm', sortOrder: 10 },
  { name: 'Width', key: 'width', valueType: 'MEASUREMENT', unit: 'mm', sortOrder: 20 },
  { name: 'Thickness', key: 'thickness', valueType: 'MEASUREMENT', unit: 'mm', sortOrder: 30 },
  { name: 'Edge Type', key: 'edge_type', valueType: 'TEXT', unit: null, sortOrder: 60 }
];

const products = [
  {
    sku: 'SEL-IM-001',
    name: 'Tissue Paper Cutting Band Knives (5 Meter)',
    category: 'bandknife-blades',
    applications: ['tissue-conversion'],
    oldPrice: 1000,
    price: 1200,
    moq: 5,
    sellingMode: 'BOTH',
    image: 'tissue-paper-band-knives-5m.webp',
    shortDescription: '5 metre band knife for tissue paper splitting with carbon-steel construction.',
    specs: {
      material: 'Carbon Steel',
      width: { amount: 40, unit: 'mm' },
      thickness: { amount: 0.6, unit: 'mm' },
      length: { amount: 5000, unit: 'mm' },
      rust_proof: true,
      usage: 'Tissue Paper Splitting'
    }
  },
  {
    sku: 'SEL-IM-002',
    name: 'Band Knife Blades For Splitting Leather',
    category: 'bandknife-blades',
    applications: ['leather-synthetics'],
    oldPrice: 2000,
    price: 2200,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'band-knife-blades-splitting-leather.webp',
    shortDescription: 'HSS band knife blade listed for industrial splitting applications.',
    specs: {
      material: 'HSS',
      usage: 'Industrial',
      brand: 'Selco',
      product_type: 'Cutting Blade',
      country_of_origin: 'Made in India'
    }
  },
  {
    sku: 'SEL-IM-003',
    name: 'Tissue Paper Cutting Knives',
    category: 'bandknife-blades',
    applications: ['tissue-conversion'],
    oldPrice: 900,
    price: 1100,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'tissue-paper-cutting-knives.webp',
    shortDescription: 'HSS cutting blade listed for industrial tissue-paper cutting use.',
    specs: {
      material: 'HSS',
      usage: 'Industrial',
      brand: 'Selco',
      product_type: 'Cutting Blade',
      country_of_origin: 'Made in India'
    }
  },
  {
    sku: 'SEL-IM-004',
    name: 'EVA Foam Cutting Saw Blade Tool',
    category: 'bandknife-blades',
    applications: ['foam-cushioning', 'rubber-eva-cork', 'industrial-metal-cutting'],
    oldPrice: 2000,
    price: 2200,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'eva-foam-cutting-saw-blade-tool.webp',
    shortDescription: 'Circular band-style cutting blade listed for EVA foam and industrial cutting use.',
    specs: {
      material: 'Mild Steel',
      brand: 'Stanley',
      usage: 'Metal Cutting',
      shape: 'Circular',
      color: 'Silver'
    }
  },
  {
    sku: 'SEL-IM-005',
    name: '15inch Round Paper Cutting Blade',
    category: 'paper-cutting-blades',
    applications: ['tissue-conversion'],
    oldPrice: 5000,
    price: 5200,
    moq: 5,
    sellingMode: 'STANDARD',
    image: '15inch-round-paper-cutting-blade.webp',
    shortDescription: '15 inch round high-speed-steel blade for industrial paper cutting.',
    specs: {
      material: 'High Speed Steel',
      diameter: '15 inch',
      shape: 'Round',
      usage: 'Industrial Paper Cutting',
      surface_treatment: 'Hot Rolled'
    }
  },
  {
    sku: 'SEL-IM-006',
    name: '14inch Round Paper Cutting Blade',
    category: 'paper-cutting-blades',
    applications: ['tissue-conversion'],
    oldPrice: 4800,
    price: 5000,
    moq: 5,
    sellingMode: 'STANDARD',
    image: '14inch-round-paper-cutting-blade.webp',
    shortDescription: '14 inch round high-speed-steel paper cutting blade.',
    specs: {
      material: 'High Speed Steel',
      diameter: '14 inch',
      shape: 'Round',
      surface_treatment: 'Hot Rolled'
    }
  },
  {
    sku: 'SEL-IM-007',
    name: '10inch Round Paper Cutting Blade',
    category: 'paper-cutting-blades',
    applications: ['tissue-conversion'],
    oldPrice: 4200,
    price: 4400,
    moq: 5,
    sellingMode: 'STANDARD',
    image: '10inch-round-paper-cutting-blade.webp',
    shortDescription: '10 inch round high-speed-steel paper cutting blade.',
    specs: {
      material: 'High Speed Steel',
      diameter: '10 inch',
      shape: 'Round',
      surface_treatment: 'Hot Rolled'
    }
  },
  {
    sku: 'SEL-IM-008',
    name: 'Eva Sheet Splitting Machine Blade',
    category: 'bandknife-blades',
    applications: ['rubber-eva-cork', 'foam-cushioning'],
    oldPrice: 2600,
    price: 2800,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'eva-sheet-splitting-machine-blade.webp',
    shortDescription: 'Stainless-steel blade listed for EVA sheet splitting-machine use.',
    specs: {
      material: 'Stainless Steel',
      diameter: '8 meter'
    }
  },
  {
    sku: 'SEL-IM-009',
    name: 'Band Knife Blade for Tissue',
    category: 'bandknife-blades',
    applications: ['tissue-conversion'],
    oldPrice: 1200,
    price: 1400,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'band-knife-blade-for-tissue.webp',
    shortDescription: 'HSS band knife blade listed for industrial tissue cutting.',
    specs: {
      material: 'HSS',
      usage: 'Industrial',
      brand: 'Selco',
      product_type: 'Cutting Blade',
      country_of_origin: 'Made in India'
    }
  },
  {
    sku: 'SEL-IM-010',
    name: 'Toothed Edge Band Knife Blade, for Industrial',
    category: 'bandknife-blades',
    applications: ['industrial-metal-cutting'],
    oldPrice: 1000,
    price: 1200,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'toothed-edge-band-knife-blade-industrial.webp',
    shortDescription: 'Toothed-edge band knife blade listed for industrial cutting requirements.',
    specs: {
      edge_type: 'Toothed Edge',
      usage: 'Industrial'
    }
  },
  {
    sku: 'SEL-IM-011',
    name: 'Eva Sheet Band Knives',
    category: 'bandknife-blades',
    applications: ['rubber-eva-cork', 'foam-cushioning'],
    oldPrice: 2000,
    price: 2200,
    moq: 1,
    sellingMode: 'BOTH',
    image: 'eva-sheet-band-knives.webp',
    shortDescription: 'Band knives listed for EVA sheet cutting and splitting use.',
    specs: {}
  },
  {
    sku: 'SEL-IM-012',
    name: 'Round Circle Cutter',
    category: 'industrial-cutters',
    applications: ['industrial-metal-cutting'],
    oldPrice: 6000,
    price: 6200,
    moq: 1,
    sellingMode: 'STANDARD',
    image: 'round-circle-cutter.webp',
    shortDescription: 'Round mild-steel circle cutter with silver finish.',
    specs: {
      material: 'Mild Steel',
      brand: 'Stanley',
      color: 'Silver',
      shape: 'Round',
      country_of_origin: 'Made in India'
    }
  }
];

async function ensureCategory(seed) {
  return Category.findOneAndUpdate(
    { slug: seed.slug },
    {
      $set: {
        name: seed.name,
        description: seed.description,
        sortOrder: seed.sortOrder,
        status: 'ACTIVE'
      },
      $setOnInsert: { slug: seed.slug }
    },
    { upsert: true, new: true }
  );
}

async function ensureApplication(seed) {
  const slug = slugify(seed.name);
  return Application.findOneAndUpdate(
    { slug },
    {
      $set: {
        name: seed.name,
        shortDescription: seed.shortDescription,
        sortOrder: seed.sortOrder,
        status: 'ACTIVE'
      },
      $setOnInsert: { slug }
    },
    { upsert: true, new: true }
  );
}

async function ensureCommonDefinition(seed) {
  return SpecificationDefinition.findOneAndUpdate(
    { scope: 'COMMON', category: null, key: seed.key },
    {
      $set: {
        name: seed.name,
        valueType: seed.valueType,
        sortOrder: seed.sortOrder,
        required: false,
        allowedValues: [],
        validation: {},
        status: 'ACTIVE',
        unit: null
      },
      $setOnInsert: { scope: 'COMMON', category: null, key: seed.key }
    },
    { upsert: true, new: true }
  );
}


async function ensureCategoryDefinition(category, seed) {
  return SpecificationDefinition.findOneAndUpdate(
    { scope: 'CATEGORY', category: category._id, key: seed.key },
    {
      $set: {
        name: seed.name,
        valueType: seed.valueType,
        unit: seed.unit ?? null,
        sortOrder: seed.sortOrder,
        required: false,
        allowedValues: [],
        validation: {},
        status: 'ACTIVE'
      },
      $setOnInsert: { scope: 'CATEGORY', category: category._id, key: seed.key }
    },
    { upsert: true, new: true }
  );
}

function buildSpecifications(definitions, specs = {}) {
  const map = new Map(definitions.map((definition) => [definition.key, definition]));
  return Object.entries(specs).flatMap(([key, value]) => {
    const definition = map.get(key);
    if (!definition || value === undefined || value === null || value === '') return [];
    return [{ definitionId: definition._id, value }];
  });
}

try {
  const categories = new Map();
  for (const seed of categorySeeds) {
    const category = await ensureCategory(seed);
    categories.set(category.slug, category);
  }

  const applications = new Map();
  for (const seed of applicationSeeds) {
    const application = await ensureApplication(seed);
    applications.set(application.slug, application);
  }

  for (const seed of commonDefinitionSeeds) await ensureCommonDefinition(seed);
  const bandknifeCategory = categories.get('bandknife-blades');
  for (const seed of bandknifeDefinitionSeeds) await ensureCategoryDefinition(bandknifeCategory, seed);

  // Remove only the explicit development demo catalogue records so the storefront
  // does not mix demo products with the client's real catalogue.
  const demoProducts = await Product.find({ sku: /^DEMO-/ }).select('_id').lean();
  if (demoProducts.length) {
    const ids = demoProducts.map((item) => item._id);
    await ProductSpecificationValue.deleteMany({ product: { $in: ids } });
    await Product.deleteMany({ _id: { $in: ids } });
    console.log(`[catalog] Removed ${demoProducts.length} demo product(s).`);
  }

  let created = 0;
  let updated = 0;
  for (const item of products) {
    const category = categories.get(item.category);
    if (!category) throw new Error(`Missing category ${item.category}`);

    const definitions = await SpecificationDefinition.find({
      status: 'ACTIVE',
      $or: [
        { scope: 'COMMON', category: null },
        { scope: 'CATEGORY', category: category._id }
      ]
    });

    const applicationIds = item.applications.map((slug) => {
      const application = applications.get(slug);
      if (!application) throw new Error(`Missing application ${slug}`);
      return application._id;
    });

    const payload = {
      name: item.name,
      sku: item.sku,
      categoryId: category._id,
      applicationIds,
      shortDescription: item.shortDescription,
      description: item.shortDescription,
      sellingMode: item.sellingMode,
      listedPrice: { amount: item.price, currency: 'INR' },
      moq: item.moq,
      bulkPricing: { quantityThresholds: [], orderValueThresholds: [] },
      largeOrderVerification: {},
      images: [{
        url: `/catalog/indiamart/${item.image}`,
        publicId: `catalog:${item.sku.toLowerCase()}`,
        alt: item.name,
        isPrimary: true,
        sortOrder: 0
      }],
      status: 'ACTIVE',
      specifications: buildSpecifications(definitions, item.specs)
    };

    const existing = await Product.findOne({ $or: [{ sku: item.sku }, { name: item.name }] });
    if (existing) {
      await updateProduct(existing._id, payload);
      updated += 1;
    } else {
      await createProduct(payload);
      created += 1;
    }
    console.log(`[catalog] ${existing ? 'Updated' : 'Created'} ${item.sku} — ${item.name} — ₹${item.price}`);
  }

  console.log(`[catalog] Complete: ${created} created, ${updated} updated.`);
  console.log('[catalog] Prices are set to the screenshot price + ₹200 exactly; rerunning is idempotent and does not add another ₹200.');
  console.log('[catalog] 12 products were imported from the screenshots whose names/prices/specifications were readable with confidence.');
} catch (error) {
  console.error(`[catalog] ${error.stack || error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

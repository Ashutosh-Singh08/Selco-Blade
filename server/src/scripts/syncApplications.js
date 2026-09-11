import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Application } from '../models/Application.js';
import { Product } from '../models/Product.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';
import { slugify } from '../utils/slugify.js';

const defaults = [
  { name: 'Foam & Cushioning', shortDescription: 'Clean, repeatable cutting for flexible and rigid foam applications.', sortOrder: 10 },
  { name: 'Textile & Fabric', shortDescription: 'Blade configurations for continuous fabric and layered cutting workflows.', sortOrder: 20 },
  { name: 'Leather & Synthetics', shortDescription: 'Controlled splitting and cutting across leather and synthetic sheet materials.', sortOrder: 30 },
  { name: 'Rubber, EVA & Cork', shortDescription: 'Industrial cutting setups for dense, resilient and composite materials.', sortOrder: 40 },
  { name: 'Tissue & Conversion', shortDescription: 'Consistent cutting for roll, converting and production-line applications.', sortOrder: 50 },
  { name: 'Food Processing', shortDescription: 'Application-specific blade configurations for industrial slicing processes.', sortOrder: 60 }
];

function matchApplication(value = '') {
  const text = String(value).toLowerCase();
  if (/foam|cushion/.test(text)) return 'foam-cushioning';
  if (/textile|fabric/.test(text)) return 'textile-fabric';
  if (/leather|synthetic/.test(text)) return 'leather-synthetics';
  if (/rubber|\beva\b|cork/.test(text)) return 'rubber-eva-cork';
  if (/tissue|convert|paper/.test(text)) return 'tissue-conversion';
  if (/food|meat|slicing/.test(text)) return 'food-processing';
  return null;
}

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);

try {
  const bySlug = new Map();
  for (const item of defaults) {
    const slug = slugify(item.name);
    const application = await Application.findOneAndUpdate(
      { slug },
      { $setOnInsert: { name: item.name, slug, shortDescription: item.shortDescription, sortOrder: item.sortOrder, status: 'ACTIVE' } },
      { upsert: true, new: true }
    );
    bySlug.set(slug, application);
  }

  const definition = await SpecificationDefinition.findOne({ key: 'application' });
  let migrated = 0;
  if (definition) {
    const oldValues = await ProductSpecificationValue.find({ definition: definition._id, textValue: { $nin: [null, ''] } }).lean();
    for (const record of oldValues) {
      const slug = matchApplication(record.textValue);
      const application = slug ? bySlug.get(slug) : null;
      if (!application) continue;
      const result = await Product.updateOne({ _id: record.product }, { $addToSet: { applications: application._id } });
      if (result.modifiedCount) migrated += 1;
    }
  }

  console.log(`[applications] ensured ${defaults.length} application groups.`);
  console.log(`[applications] migrated ${migrated} recognizable legacy product application value(s).`);
  console.log('[applications] legacy Application specification is intentionally retained for quote/custom-requirement forms but is hidden from product admin/public specification rendering.');
} catch (error) {
  console.error(`[applications] ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

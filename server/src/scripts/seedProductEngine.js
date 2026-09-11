import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Category } from '../models/Category.js';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) {
  console.error('[seed] Database connection is required.');
  process.exit(1);
}

try {
  const category = await Category.findOneAndUpdate(
    { slug: 'bandknife-blades' },
    {
      $setOnInsert: {
        name: 'Bandknife Blades',
        slug: 'bandknife-blades',
        description: 'Bandknife blade category foundation from the approved Selco specification.',
        status: 'ACTIVE',
        sortOrder: 0
      }
    },
    { upsert: true, new: true }
  );

  const definitions = [
    { name: 'Material', key: 'material', scope: 'COMMON', valueType: 'TEXT', sortOrder: 10 },
    { name: 'Quality / Grade', key: 'quality_grade', scope: 'COMMON', valueType: 'TEXT', sortOrder: 20 },
    { name: 'Brand', key: 'brand', scope: 'COMMON', valueType: 'TEXT', sortOrder: 30 },
    { name: 'Application', key: 'application', scope: 'COMMON', valueType: 'TEXT', sortOrder: 40 },
    { name: 'Length', key: 'length', scope: 'CATEGORY', valueType: 'MEASUREMENT', unit: 'mm', sortOrder: 10 },
    { name: 'Width', key: 'width', scope: 'CATEGORY', valueType: 'MEASUREMENT', unit: 'mm', sortOrder: 20 },
    { name: 'Thickness', key: 'thickness', scope: 'CATEGORY', valueType: 'MEASUREMENT', unit: 'mm', sortOrder: 30 },
    { name: 'TPI', key: 'tpi', scope: 'CATEGORY', valueType: 'NUMBER', sortOrder: 40 },
    { name: 'Joint Type', key: 'joint_type', scope: 'CATEGORY', valueType: 'TEXT', sortOrder: 50 },
    { name: 'Edge Type', key: 'edge_type', scope: 'CATEGORY', valueType: 'TEXT', sortOrder: 60 }
  ];

  for (const item of definitions) {
    const categoryId = item.scope === 'CATEGORY' ? category._id : null;
    await SpecificationDefinition.findOneAndUpdate(
      { scope: item.scope, category: categoryId, key: item.key },
      {
        $setOnInsert: {
          ...item,
          category: categoryId,
          required: false,
          allowedValues: [],
          validation: {},
          status: 'ACTIVE'
        }
      },
      { upsert: true, new: true }
    );
  }

  console.log('[seed] Product Engine foundation seeded.');
  console.log('[seed] Created/kept category: Bandknife Blades');
  console.log('[seed] Created/kept common + Bandknife specification definitions.');
  console.log('[seed] No prices, product SKUs, MOQ values, or commercial rules were invented.');
} finally {
  await mongoose.disconnect();
}

import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema({
  url: { type: String, trim: true, default: '' },
  publicId: { type: String, trim: true, default: '' },
  resourceType: { type: String, enum: ['image', 'video'], default: 'image' }
}, { _id: false });

const homepageSettingsSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'homepage' },
  eyebrow: { type: String, trim: true, default: 'INDUSTRIAL CUTTING SOLUTIONS', maxlength: 120 },
  headline: { type: String, trim: true, default: 'Precision blades.', maxlength: 160 },
  highlightedHeadline: { type: String, trim: true, default: 'Built to perform.', maxlength: 160 },
  description: {
    type: String,
    trim: true,
    default: 'Bandknife blades and industrial cutting solutions for standard requirements, custom dimensions and production-scale orders.',
    maxlength: 700
  },
  primaryCta: {
    label: { type: String, trim: true, default: 'Explore products', maxlength: 80 },
    link: { type: String, trim: true, default: '/products', maxlength: 240 }
  },
  secondaryCta: {
    label: { type: String, trim: true, default: 'Request custom blade', maxlength: 80 },
    link: { type: String, trim: true, default: '/quote', maxlength: 240 }
  },
  heroVideo: { type: mediaSchema, default: () => ({ resourceType: 'video' }) },
  heroPoster: { type: mediaSchema, default: () => ({ resourceType: 'image' }) },
  gallery: {
    type: [{ _id:false, url:{type:String, required:true, match:/^(https:\/\/|\/uploads\/)/}, caption:{type:String, required:true, trim:true, maxlength:160} }],
    validate: photos => photos.length <= 6,
    default: []
  },
  testimonial: {
    quote: { type:String, trim:true, maxlength:500, default:'' },
    attribution: { type:String, trim:true, maxlength:100, default:'' }
  },
  videoEnabled: { type: Boolean, default: true },
  featuredProductLimit: { type: Number, min: 1, max: 6, default: 3 },
  applicationLimit: { type: Number, min: 3, max: 8, default: 6 }
}, { timestamps: true });

export const HomepageSettings = mongoose.model('HomepageSettings', homepageSettingsSchema);

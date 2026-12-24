import { HomepageSettings } from '../models/HomepageSettings.js';
import { logAudit } from '../services/audit.service.js';

const defaults = {
  eyebrow: 'INDUSTRIAL CUTTING SOLUTIONS',
  headline: 'Precision blades.',
  highlightedHeadline: 'Built to perform.',
  description: 'Bandknife blades and industrial cutting solutions for standard requirements, custom dimensions and production-scale orders.',
  primaryCta: { label: 'Explore products', link: '/products' },
  secondaryCta: { label: 'Request custom blade', link: '/quote' },
  heroVideo: { url: '', publicId: '', resourceType: 'video' },
  heroPoster: { url: '', publicId: '', resourceType: 'image' },
  videoEnabled: true,
  featuredProductLimit: 3,
  applicationLimit: 6
};

async function settingsDoc() {
  return HomepageSettings.findOneAndUpdate({ key: 'homepage' }, { $setOnInsert: defaults }, { upsert: true, new: true, setDefaultsOnInsert: true });
}

export async function getHomepageSettings(req, res) {
  const doc = await settingsDoc();
  res.json({ success: true, data: doc });
}

export async function adminGetHomepageSettings(req, res) {
  const doc = await settingsDoc();
  res.json({ success: true, data: doc });
}

export async function adminUpdateHomepageSettings(req, res) {
  const doc = await settingsDoc();
  const before = doc.toObject();
  const fields = ['gallery','testimonial','eyebrow','headline','highlightedHeadline','description','videoEnabled','featuredProductLimit','applicationLimit'];
  for (const field of fields) if (req.body[field] !== undefined) doc[field] = req.body[field];
  const primary = doc.primaryCta?.toObject ? doc.primaryCta.toObject() : (doc.primaryCta || {});
  const secondary = doc.secondaryCta?.toObject ? doc.secondaryCta.toObject() : (doc.secondaryCta || {});
  const video = doc.heroVideo?.toObject ? doc.heroVideo.toObject() : (doc.heroVideo || {});
  const poster = doc.heroPoster?.toObject ? doc.heroPoster.toObject() : (doc.heroPoster || {});
  if (req.body.primaryCta) doc.primaryCta = { ...primary, ...req.body.primaryCta };
  if (req.body.secondaryCta) doc.secondaryCta = { ...secondary, ...req.body.secondaryCta };
  if (req.body.heroVideo) doc.heroVideo = { ...video, ...req.body.heroVideo, resourceType: 'video' };
  if (req.body.heroPoster) doc.heroPoster = { ...poster, ...req.body.heroPoster, resourceType: 'image' };
  await doc.save();
  await logAudit(req, { action: 'HOMEPAGE_SETTINGS_UPDATED', entityType: 'SETTING', entityId: 'homepage', entityLabel: 'Homepage', oldValue: before, newValue: doc });
  res.json({ success: true, data: doc });
}

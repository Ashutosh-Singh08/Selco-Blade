import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Product } from '../models/Product.js';
import { Application } from '../models/Application.js';
import { HomepageSettings } from '../models/HomepageSettings.js';

for (const Model of [Application,Product]) {
  test(`${Model.modelName} metadata is optional, bounded and indexable by default`, () => {
    const doc = new Model({ name:'Tissue', slug:'tissue' });
    assert.equal(doc.seo.noindex, false);
    doc.seo = { title:'  Blade title  ', description:'a'.repeat(181), noindex:true };
    assert.equal(doc.seo.title, 'Blade title');
    assert.equal(doc.seo.noindex, true);
    assert.ok(doc.validateSync().errors['seo.description']);
  });
}
test('gallery accepts up to six captioned images and starts empty', () => {
  const doc = new HomepageSettings();
  assert.equal(doc.gallery.length,0);
  doc.gallery = [{url:'https://example.com/photo.webp',caption:'Steel inspection'}];
  assert.equal(doc.validateSync(),undefined);
  doc.gallery = Array(7).fill(doc.gallery[0]);
  assert.ok(doc.validateSync().errors.gallery);
});

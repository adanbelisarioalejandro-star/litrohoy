import test from 'node:test';
import assert from 'node:assert/strict';
import { tituloSeo, corto } from '../src/lib/seo.mjs';
test('títulos: usa la primera opción que cabe en Google', () => {
  assert.equal(tituloSeo('x'.repeat(70), 'y'.repeat(62), 'z'), 'y'.repeat(62));
  assert.equal(tituloSeo('x'.repeat(70), 'y'.repeat(65)), 'y'.repeat(65));
  assert.equal(corto('Castellón de la Plana/Castelló de la Plana'), 'Castellón de la Plana');
  assert.equal(corto('Vigo'), 'Vigo');
});

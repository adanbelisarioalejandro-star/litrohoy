import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarMunicipios, provinciasCerca, km } from '../src/lib/buscar.mjs';

const lista = [['Vitoria-Gasteiz', '01', null], ['A Coruña', '15', '/a/'], ['Toledo de Arriba', '45', null], ['Toledo', '45', '/t/'], ['Alcalá de Henares', '28', null], ["L'Hospitalet de Llobregat", '08', null], ['Alacant/Alicante', '03', null]];
const nombres = (t, n) => buscarMunicipios(lista, t, n).map((m) => m[0]);

test('buscar municipio: sin tildes, por cualquier palabra y con el nombre exacto primero', () => {
  assert.deepEqual(nombres('coruna'), ['A Coruña']);
  assert.deepEqual(nombres('ALCALA  de'), ['Alcalá de Henares']);
  assert.deepEqual(nombres('hospitalet'), ["L'Hospitalet de Llobregat"]);
  assert.deepEqual(nombres('alicante'), ['Alacant/Alicante']);
  assert.deepEqual(nombres('toledo'), ['Toledo', 'Toledo de Arriba']);
  assert.deepEqual(nombres('steiz'), []); // solo desde el principio de una palabra
  assert.deepEqual(nombres('a'), []);
  assert.equal(nombres('to', 1).length, 1);
});

test('provincias cercanas: todas las que pueden tener gasolineras dentro del radio', () => {
  const cajas = [['A', 40, -4, 41, -3], ['B', 41.05, -4, 42, -3], ['C', 43, -4, 44, -3]];
  assert.deepEqual(provinciasCerca(cajas, 40.98, -3.5, 10), ['A', 'B']); // junto al límite, aunque el centro de B quede lejos
  assert.deepEqual(provinciasCerca(cajas, 40.5, -3.5, 10), ['A']);
  assert.ok(Math.abs(km(40, -3, 41, -3) - 111.2) < 0.1);
});

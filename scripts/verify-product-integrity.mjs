import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { PrismaClient } from '@prisma/client';

assert.match(new URL(process.env.DATABASE_URL).searchParams.get('schema') ?? '', /^account_test_\d+$/, 'Only an isolated test schema is allowed');
const db = new PrismaClient();
globalThis.__productTestDb = db;
globalThis.__productTestAdmin = { id: 'product-test-admin' };
const plugin = { name: 'product-test-boundaries', setup(b) {
  b.onResolve({ filter: /^@\/lib\/(prisma|auth|admin-push)$/ }, a => ({ path: a.path, namespace: 'test' }));
  b.onResolve({ filter: /^next\/(cache|navigation|server)$/ }, a => ({ path: a.path, namespace: 'test' }));
  b.onLoad({ filter: /.*/, namespace: 'test' }, a => ({ loader: 'js', contents:
    a.path.endsWith('/prisma') ? 'export const prisma=globalThis.__productTestDb;' :
    a.path.endsWith('/auth') ? 'export async function requireAdmin(){if(!globalThis.__productTestAdmin)throw Error("Unauthorized");return globalThis.__productTestAdmin;} export const clearCustomerSession=()=>{},clearSession=()=>{},createCustomerSession=()=>{},createSession=()=>{},getCurrentCustomer=()=>{},validateAdminCredentials=()=>{},validateCustomerCredentials=()=>{};' :
    a.path.endsWith('admin-push') ? 'export function notifyAdminSafely(){}' :
    a.path.endsWith('navigation') ? 'export function redirect(path){throw Error("REDIRECT:"+path)}' :
    a.path.endsWith('server') ? 'export function after(){}' :
    'export function revalidatePath(){}; export function unstable_noStore(){}'
  }));
  b.onResolve({ filter: /^@\// }, a => ({ path: resolve('src', a.path.slice(2) + '.ts') }));
} };
for (const [name, entry] of Object.entries({ actions: 'src/actions/admin.ts', management: 'src/lib/product-management.ts' })) {
  await build({ entryPoints: [entry], outfile: `.codex-dev/product-test-${name}.mjs`, bundle: true, platform: 'node', format: 'esm', packages: 'external', plugins: [plugin] });
}
const actions = await import(pathToFileURL(resolve('.codex-dev/product-test-actions.mjs')).href);
const management = await import(pathToFileURL(resolve('.codex-dev/product-test-management.mjs')).href);
const run = Date.now();
const brand = await db.brand.create({ data: { name: `Integrity ${run}`, slug: `integrity-${run}` } });
const category = await db.category.create({ data: { name: `Integrity ${run}`, slug: `integrity-${run}` } });
const type = await db.productType.findFirstOrThrow();
const baseline = await db.product.findMany({ where: { brandId: { not: brand.id } }, orderBy: { id: 'asc' } });
const form = (changes = {}) => {
  const result = new FormData();
  for (const [key, value] of Object.entries({ creationId: randomUUID(), name: `Integrity perfume ${run}`, brandId: brand.id, categoryId: category.id, productTypeId: type.id, description: 'Product integrity isolated regression test', sizeLabel: '100 ml', priceInEuros: '45,00', stock: '5', audience: 'UNISSEXO', active: 'on', availableInFiveMl: 'on', ...changes })) if (value != null) result.set(key, value);
  return result;
};
const save = async data => {
  try { return await actions.saveProduct({ error: '' }, data); }
  catch (error) { assert.equal(error.message, 'REDIRECT:/admin/produtos?saved=1'); return { success: true }; }
};
try {
  const data = form();
  const concurrent = await Promise.all([save(data), save(data)]);
  assert(concurrent.every(r => r.success), 'Replay succeeds without duplicating');
  assert.equal(await db.product.count({ where: { brandId: brand.id } }), 1);
  let one = await db.product.findFirstOrThrow({ where: { brandId: brand.id } });
  const originalSlug = one.slug;
  let result = await save(form({ name: `  INTEGRITY   perfume ${run} `, sizeLabel: '100ml' }));
  assert.match(result.error, /Já existe/); assert.equal(result.existingProductId, one.id);
  const twoForm = form({ name: `Second perfume ${run}` });
  const contenders = await Promise.all([save(twoForm), save(form({ name: `Second perfume ${run}` }))]);
  assert.equal(contenders.filter(r => r.success).length, 1); assert.equal(contenders.filter(r => r.existingProductId).length, 1);
  assert((await save(form({ sizeLabel: '50 ml' }))).success, 'Different capacity is a separate product');
  for (const price of ['-1', '12.345', '1e3', '0', '2147483648']) assert((await save(form({ priceInEuros: price }))).error);
  assert((await save(form({ stock: '-1' }))).error);
  assert((await save(form({ salePriceInEuros: '46' }))).error);
  assert.equal(await db.product.count({ where: { brandId: brand.id } }), 3);

  const edit = form({ id: one.id, creationId: null, version: one.updatedAt.toISOString(), name: one.name, stock: '7', priceInEuros: '49,90', currentImageUrl: one.imageUrl });
  assert((await save(edit)).success);
  one = await db.product.findUniqueOrThrow({ where: { id: one.id } });
  assert.equal(one.stock, 7); assert.equal(one.priceInCents, 4990); assert.equal(one.slug, originalSlug); assert.equal(one.purchaseCostInCents, 0);
  const movements = await db.stockMovement.findMany({ where: { productId: one.id } });
  assert.equal(movements.length, 1); assert.equal(movements[0].previousStock, 5); assert.equal(movements[0].resultingStock, 7);
  assert.match((await save(edit)).error, /alterado entretanto/);
  assert.equal(await db.stockMovement.count({ where: { productId: one.id } }), 1, 'Stale retry does not duplicate history');
  const currentEdit = form({ id: one.id, version: one.updatedAt.toISOString(), creationId: null, name: one.name, stock: '7', priceInEuros: '49,90', currentImageUrl: one.imageUrl });
  const race = await Promise.all([save(currentEdit), save(currentEdit)]);
  assert.equal(race.filter(r => r.success).length, 1); assert.equal(race.filter(r => /alterado entretanto/.test(r.error ?? '')).length, 1);

  one = await db.product.findUniqueOrThrow({ where: { id: one.id } });
  assert((await save(form({ id: one.id, version: one.updatedAt.toISOString(), creationId: null, name: one.name, stock: '7', priceInEuros: '49,90', active: null, currentImageUrl: one.imageUrl }))).success);
  result = await save(form()); assert.match(result.error, /inativo/); assert.equal(result.existingProductId, one.id);
  const activeIds = (await db.product.findMany({ where: { active: true, brandId: brand.id } })).map(p => p.id);
  assert(!activeIds.includes(one.id), 'Only intentional inactive flag hides a product');
  await assert.rejects(management.deleteUnusedProductGroup(db, 'brand', brand.id), /produtos associados/);
  await assert.rejects(management.deleteUnusedProductGroup(db, 'category', category.id), /produtos associados/);
  await assert.rejects(management.deleteProductWithoutHistory(db, one.id), /histórico/);
  assert.equal(await db.product.count({ where: { brandId: brand.id } }), 3);
  await db.stockMovement.create({ data: { productId: one.id, type: 'SALE', quantity: 1, previousStock: 7, resultingStock: 6, saleUnitPriceInCents: 4990, unitCostInCents: 2000 } });
  one = await db.product.findUniqueOrThrow({ where: { id: one.id } });
  result = await save(form({ id: one.id, version: one.updatedAt.toISOString(), creationId: null, sizeLabel: '90 ml', name: one.name, currentImageUrl: one.imageUrl }));
  assert.match(result.error, /vendas anteriores/);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: one.id } })).sizeLabel, '100 ml');
  assert.equal((await db.stockMovement.findFirstOrThrow({ where: { productId: one.id, type: 'SALE' } })).unitCostInCents, 2000);
  globalThis.__productTestAdmin = null;
  await assert.rejects(actions.saveProduct({ error: '' }, form()), /Unauthorized/);
  assert.deepEqual(await db.product.findMany({ where: { brandId: { not: brand.id } }, orderBy: { id: 'asc' } }), baseline, 'Other products remain byte-for-byte unchanged');
  console.log('PASS: create, double submit/replay, concurrent duplicates, case/space normalization, distinct capacities, numeric validation, edit CAS, two admins, history, inactive duplicate, protected group deletion, protected product history, historical sale costs, authentication and unchanged unrelated products. Isolated database only.');
} finally {
  await db.stockMovement.deleteMany({ where: { product: { brandId: brand.id } } });
  await db.product.deleteMany({ where: { brandId: brand.id } });
  await db.brand.delete({ where: { id: brand.id } });
  await db.category.delete({ where: { id: category.id } });
  await db.$disconnect();
}

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import schema from '../../schemas/aimarket-contract.schema.json' with { type: 'json' };
import fixture from '../fixtures/aimarket-canonical.json' with { type: 'json' };

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const validateContract = ajv.compile(schema);
const productSchema = schema.$defs.productFields.properties;
const productIds = Array.from({ length: 10 }, (_, index) => `prod-${index + 1}`);
const expectedInventory = new Map([
  ['prod-1', 25],
  ['prod-2', 100],
  ['prod-3', 60],
  ['prod-4', 200],
  ['prod-5', 75],
  ['prod-6', 40],
  ['prod-7', 150],
  ['prod-8', 80],
  ['prod-9', 35],
  ['prod-10', 90],
]);

function isValidContractPrice(value) {
  return Number.isFinite(value) && value > 0 && value === Number(value.toFixed(2));
}

function moneyTotal(items) {
  return Number(items.reduce((total, item) => total + item.quantity * item.priceAtPurchase, 0).toFixed(2));
}

function assertIsoDate(value, label) {
  assert.equal(new Date(value).toISOString(), value, `${label} must be ISO 8601 UTC`);
}
function assertProductShape(product) {
  assert.match(product.id, new RegExp(productSchema.id.pattern));
  assert.ok(product.name.length >= productSchema.name.minLength && product.name.length <= productSchema.name.maxLength);
  assert.ok(product.description.length >= productSchema.description.minLength && product.description.length <= productSchema.description.maxLength);
  assert.ok(product.shortDescription.length >= productSchema.shortDescription.minLength && product.shortDescription.length <= productSchema.shortDescription.maxLength);
  assert.ok(isValidContractPrice(product.price), `${product.id} price must be finite positive cents`);
  assert.ok(productSchema.category.enum.includes(product.category), `${product.id} category must be allowed`);
  assert.equal(new Set(product.tags).size, product.tags.length, `${product.id} tags must be unique`);
  assert.ok(Number.isInteger(product.inventory) && product.inventory >= 0, `${product.id} inventory must be a non-negative integer`);
  assert.ok(product.rating === 0 || (product.rating >= 1 && product.rating <= 5), `${product.id} rating must be unrated or 1-5`);
  assert.ok(Number.isInteger(product.reviewCount) && product.reviewCount >= 0, `${product.id} reviewCount must be non-negative`);
  assert.match(product.imageUrl, new RegExp(productSchema.imageUrl.pattern), `${product.id} image URL must use canonical Unsplash dimensions`);
  assert.equal(product.sellerId, 'user-seller-1', `${product.id} seller must be canonical seller`);
  assert.equal(product.status, 'active', `${product.id} must be active`);
  assertIsoDate(product.createdAt, `${product.id}.createdAt`);
  assertIsoDate(product.updatedAt, `${product.id}.updatedAt`);
}

describe('AIMarket F1 contract schemas and fixtures', () => {
  it('defines reusable schemas for product, user, order, errors, search, chat, and evidence', () => {
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    for (const definition of ['product', 'user', 'order', 'orderItem', 'errorEnvelope', 'searchFixture', 'chatFixture', 'evidenceFixture']) {
      assert.ok(schema.$defs[definition], `missing $defs.${definition}`);
    }
    assert.equal(schema.properties.products.minItems, 10);
    assert.equal(schema.properties.products.maxItems, 10);
    assert.equal(schema.properties.users.minItems, 2);
    assert.equal(schema.properties.orders.maxItems, 2);
  });

  it('validates the canonical fixture against the Draft 2020-12 schema', () => {
    assert.equal(validateContract(fixture), true, ajv.errorsText(validateContract.errors));
  });

  it('rejects fixture data that violates the schema', () => {
    const invalidFixture = structuredClone(fixture);
    invalidFixture.search.results[0].score = 1.5;

    assert.equal(validateContract(invalidFixture), false);
    assert.ok(
      validateContract.errors.some((error) => error.instancePath === '/search/results/0/score' && error.keyword === 'maximum'),
      ajv.errorsText(validateContract.errors),
    );
  });

  it('contains exactly the canonical users and active products from the frozen product contract', () => {
    assert.equal(fixture.schemaVersion, 1);
    assert.deepEqual(fixture.users.map((user) => user.id).sort(), ['user-buyer-1', 'user-seller-1']);
    assert.equal(fixture.users.find((user) => user.id === 'user-buyer-1').role, 'buyer');
    assert.equal(fixture.users.find((user) => user.id === 'user-seller-1').role, 'seller');

    assert.deepEqual(fixture.products.map((product) => product.id), productIds);
    for (const product of fixture.products) {
      assertProductShape(product);
      assert.equal(product.inventory, expectedInventory.get(product.id), `${product.id} must keep current inventory, not historical-order inventory`);
    }
    assert.equal(
      fixture.products.find((product) => product.id === 'prod-10').imageUrl,
      'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=400&h=300&fit=crop',
    );
  });

  it('locks historical orders without decrementing current inventory', () => {
    assert.deepEqual(fixture.orders.map((order) => order.id), ['order-1', 'order-2']);
    for (const order of fixture.orders) {
      assert.equal(order.userId, 'user-buyer-1');
      assert.equal(order.historicalSeed, true);
      assert.equal(order.total, moneyTotal(order.items), `${order.id} total must match item prices`);
      assertIsoDate(order.createdAt, `${order.id}.createdAt`);
      for (const item of order.items) {
        assert.ok(productIds.includes(item.productId), `${order.id} references a canonical product`);
        assert.ok(isValidContractPrice(item.priceAtPurchase), `${order.id} item price must be valid cents`);
      }
    }
    assert.equal(fixture.orders[0].total, 1391.97);
    assert.equal(fixture.orders[1].total, 104.97);
    assert.equal(fixture.products.find((product) => product.id === 'prod-1').inventory, 25);
    assert.equal(fixture.products.find((product) => product.id === 'prod-6').inventory, 40);
    assert.equal(fixture.products.find((product) => product.id === 'prod-4').inventory, 200);
  });

  it('captures price-validation edge cases expected by later model tests', () => {
    assert.equal(isValidContractPrice(64.99), true);
    assert.equal(isValidContractPrice(0.1), true);
    assert.equal(isValidContractPrice(64.991), false);
    assert.equal(isValidContractPrice(Number.NaN), false);
    assert.equal(isValidContractPrice(Number.POSITIVE_INFINITY), false);
    assert.equal(isValidContractPrice(Number.NEGATIVE_INFINITY), false);
  });

  it('keeps search deterministic and normalized', () => {
    assert.equal(fixture.search.query, 'something lightweight for travel');
    assert.ok(fixture.search.results.length <= fixture.search.maxResults);
    assert.equal(fixture.search.count, fixture.search.results.length);
    assert.equal(fixture.search.results[0].id, 'prod-1');
    assert.equal(fixture.search.results[0].name, 'UltraBook Pro 15');
    for (const result of fixture.search.results) {
      assertProductShape(result);
      assert.ok(result.score >= 0 && result.score <= 1, `${result.id} score must be normalized`);
    }
  });

  it('keeps chat grounded in catalog products and failure envelopes', () => {
    assert.equal(fixture.chat.response.role, 'assistant');
    assert.match(fixture.chat.response.content, /UltraBook Pro 15/);
    assert.match(fixture.chat.response.content, /\$1,299\.99/);
    assert.match(fixture.chat.response.content, /4\.7 rating/);
    assert.doesNotMatch(fixture.chat.promptInjection.content, /Moon Laptop|api[_ -]?key|bearer/i);
    assert.equal(fixture.chat.missingConfiguration.status, 503);
    assert.equal(fixture.chat.emptyUpstreamContent.status, 502);
    assert.equal(fixture.chat.emptyUpstreamContent.body.error.code, 'AI_RESPONSE_ERROR');
  });

  it('preserves the error envelope and F1 evidence shape', () => {
    const errorCodes = fixture.errors.map((example) => example.body.error.code);
    assert.deepEqual(errorCodes, ['VALIDATION_ERROR', 'DUPLICATE_EMAIL', 'INSUFFICIENT_INVENTORY', 'NOT_FOUND', 'AI_RESPONSE_ERROR', 'INTERNAL_ERROR']);
    for (const example of fixture.errors) {
      assert.ok(schema.$defs.errorExample.properties.status.enum.includes(example.status), `${example.status} status must be schema-approved`);
      assert.ok(example.body.error.message.length > 0);
      assert.equal(Object.hasOwn(example.body.error, 'details'), example.body.error.code === 'VALIDATION_ERROR');
    }

    assert.equal(fixture.evidence.schema, 'factory-post-check-result-v1');
    assert.equal(fixture.evidence.repository, 'DanWahlin/aimarket-factory-journey-lab');
    assert.equal(fixture.evidence.issue, 'F1');
    assert.match(fixture.evidence.commitSha, /^[0-9a-f]{40}$/);
    assert.ok(fixture.evidence.checkConclusions.some((check) => check.id === 'factory/contracts' && check.conclusion === 'success'));
    for (const hash of Object.values(fixture.evidence.artifactHashes)) {
      assert.match(hash, /^sha256:[0-9a-f]{64}$/);
    }
  });
});

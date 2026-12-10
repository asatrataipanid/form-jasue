import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FIELD_IDS, DEFAULT_SCHEMA, validateAnswers, validateSchema } from './form';

test('default schema is valid', () => {
  assert.deepEqual(validateSchema(DEFAULT_SCHEMA), []);
});

test('combined followers rule accepts eligible answers', () => {
  const result = validateAnswers(DEFAULT_SCHEMA, {
    [DEFAULT_FIELD_IDS.fullName]: 'Test User',
    [DEFAULT_FIELD_IDS.igUsername]: '@test',
    [DEFAULT_FIELD_IDS.igFollowers]: 2000,
    [DEFAULT_FIELD_IDS.tiktokUsername]: '@test',
    [DEFAULT_FIELD_IDS.tiktokFollowers]: 1000,
  }, new Set([DEFAULT_FIELD_IDS.followProof]));
  assert.deepEqual(result.errors, {});
  assert.equal(result.answers[DEFAULT_FIELD_IDS.igFollowers], 2000);
});

test('combined followers rule rejects ineligible answers', () => {
  const result = validateAnswers(DEFAULT_SCHEMA, {
    [DEFAULT_FIELD_IDS.fullName]: 'Test User',
    [DEFAULT_FIELD_IDS.igUsername]: '@test',
    [DEFAULT_FIELD_IDS.igFollowers]: 100,
    [DEFAULT_FIELD_IDS.tiktokUsername]: '@test',
    [DEFAULT_FIELD_IDS.tiktokFollowers]: 100,
  }, new Set([DEFAULT_FIELD_IDS.followProof]));
  assert.ok(result.errors['rule:rule-min-followers']);
});

test('required file is enforced', () => {
  const result = validateAnswers(DEFAULT_SCHEMA, {
    [DEFAULT_FIELD_IDS.fullName]: 'Test User',
    [DEFAULT_FIELD_IDS.igUsername]: '@test',
    [DEFAULT_FIELD_IDS.igFollowers]: 2000,
    [DEFAULT_FIELD_IDS.tiktokUsername]: '@test',
    [DEFAULT_FIELD_IDS.tiktokFollowers]: 1000,
  });
  assert.ok(result.errors[DEFAULT_FIELD_IDS.followProof]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  geminiRequestFields,
  readGeminiSettings,
  removeGeminiSettings,
  saveGeminiSettings,
} from './geminiKeySession.js';

const sample = 'chave-de-teste-nao-enviar';
const storage = new Map();

globalThis.localStorage = {
  getItem: (name) => (storage.has(name) ? storage.get(name) : null),
  setItem: (name, value) => storage.set(name, String(value)),
  removeItem: (name) => storage.delete(name),
};

function tutorPayload(message) {
  return {
    mode: 'apc',
    surface: 'page',
    message,
    ...geminiRequestFields(),
  };
}

test('separa chave informada, chave ativa e provedor usado pelo tutor', () => {
  removeGeminiSettings();
  storage.clear();

  const missing = saveGeminiSettings({ key: '   ', enabled: true });
  assert.equal(missing.ok, false);
  assert.equal(missing.hasCustomKey, false);
  assert.equal(missing.activeProvider, 'default');
  assert.equal(tutorPayload('oi').use_custom_key, false);
  assert.equal(tutorPayload('oi').gemini_api_key, null);

  const active = saveGeminiSettings({ key: `  ${sample}  `, enabled: true });
  assert.equal(active.ok, true);
  assert.equal(active.hasCustomKey, true);
  assert.equal(active.useCustomKey, true);
  assert.equal(active.activeProvider, 'custom');
  assert.equal(active.key, sample);
  const sent = tutorPayload('como começo uma condicional?');
  assert.equal(sent.use_custom_key, true);
  assert.equal(sent.gemini_api_key, sample);
  assert.equal(sent.mode, 'apc');

  const paused = saveGeminiSettings({ key: sample, enabled: false });
  assert.equal(paused.hasCustomKey, true);
  assert.equal(paused.useCustomKey, false);
  assert.equal(paused.activeProvider, 'default');
  assert.equal(tutorPayload('oi').gemini_api_key, null);
  assert.equal(tutorPayload('oi').use_custom_key, false);
  assert.equal(readGeminiSettings().key, sample);

  const removed = removeGeminiSettings();
  assert.equal(removed.hasCustomKey, false);
  assert.equal(removed.useCustomKey, false);
  assert.equal(removed.activeProvider, 'default');
  assert.equal(tutorPayload('oi').use_custom_key, false);
  assert.equal(storage.size, 0);
});

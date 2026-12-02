/**
 * Chave Gemini da sessao atual do navegador.
 * Fica na memoria do modulo. Nao grava no servidor nem cria persistencia nova.
 * Se o painel ainda nao foi usado, as chamadas seguem a leitura que ja existia.
 */
let memory = null;

function storedChoice() {
  try {
    const key = localStorage.getItem('gemini_api_key') || '';
    const enabled = localStorage.getItem('use_custom_key') === 'true';
    const activeKey = enabled ? key.trim() : '';
    return {
      gemini_api_key: activeKey || null,
      use_custom_key: Boolean(activeKey),
    };
  } catch {
    return { gemini_api_key: null, use_custom_key: false };
  }
}

function fromMemory() {
  const key = memory.enabled ? memory.key.trim() : '';
  return {
    gemini_api_key: key || null,
    use_custom_key: Boolean(key),
  };
}

function describe(source) {
  const key = String(source?.key || '');
  const hasCustomKey = Boolean(key.trim());
  const useCustomKey = Boolean(source?.enabled) && hasCustomKey;
  return {
    key,
    enabled: useCustomKey,
    hasCustomKey,
    useCustomKey,
    activeProvider: useCustomKey ? 'custom' : 'default',
    configured: hasCustomKey,
  };
}

export function geminiRequestFields() {
  if (memory) return fromMemory();
  return storedChoice();
}

export function readGeminiSettings() {
  if (memory) return describe(memory);
  try {
    const key = localStorage.getItem('gemini_api_key') || '';
    const enabled = localStorage.getItem('use_custom_key') === 'true';
    return describe({ key, enabled });
  } catch {
    return describe({ key: '', enabled: false });
  }
}

export function saveGeminiSettings({ key, enabled }) {
  const trimmed = String(key || '').trim();
  if (enabled && !trimmed) {
    return { ok: false, reason: 'missing-key', ...readGeminiSettings() };
  }
  memory = { key: trimmed, enabled: Boolean(enabled) && Boolean(trimmed) };
  return { ok: true, ...readGeminiSettings() };
}

export function removeGeminiSettings() {
  memory = { key: '', enabled: false };
  return readGeminiSettings();
}

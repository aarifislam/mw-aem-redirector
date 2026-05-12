'use strict';

const STORAGE_KEY = 'mwAemRedirector';
const ERROR_KEY = 'mwAemRedirectorLastError';

const DEFAULT_STATE = {
  enabled: true,
  mappings: [
    { id: 1, env: 'dev',   surface: 'author',  from: 'author-p76052-e658870',  to: 'author-p190212-e2010198'  },
    { id: 2, env: 'dev',   surface: 'publish', from: 'publish-p76052-e658870', to: 'publish-p190212-e2010198' },
    { id: 3, env: 'dev',   surface: 'preview', from: 'preview-p76052-e658870', to: 'preview-p190212-e2010198' },
    { id: 4, env: 'stage', surface: 'author',  from: 'author-p76052-e741973',  to: 'author-p190212-e2010409'  },
    { id: 5, env: 'stage', surface: 'publish', from: 'publish-p76052-e741973', to: 'publish-p190212-e2010409' },
    { id: 6, env: 'stage', surface: 'preview', from: 'preview-p76052-e741973', to: 'preview-p190212-e2010409' },
    { id: 7, env: 'prod',  surface: 'author',  from: 'author-p76052-e741972',  to: 'author-p190212-e2010199'  },
    { id: 8, env: 'prod',  surface: 'publish', from: 'publish-p76052-e741972', to: 'publish-p190212-e2010199' },
    { id: 9, env: 'prod',  surface: 'preview', from: 'preview-p76052-e741972', to: 'preview-p190212-e2010199' }
  ]
};

async function getState() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || DEFAULT_STATE;
}

async function setState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

async function recordError(stage, err) {
  console.error('[MW AEM Redirector] ' + stage + ':', err);
  try {
    await chrome.storage.local.set({
      [ERROR_KEY]: {
        stage: stage,
        message: err && err.message ? err.message : String(err),
        stack: err && err.stack ? err.stack : null,
        when: new Date().toISOString()
      }
    });
  } catch (_) {}
}

async function clearError() {
  try {
    await chrome.storage.local.remove(ERROR_KEY);
  } catch (_) {}
}

function escapeForRegex(host) {
  return host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRule(mapping) {
  return {
    id: mapping.id,
    priority: 1,
    action: {
      type: 'redirect',
      redirect: {
        regexSubstitution: 'https://' + mapping.to + '.adobeaemcloud.com\\1'
      }
    },
    condition: {
      regexFilter: '^https://' + escapeForRegex(mapping.from) + '\\.adobeaemcloud\\.com(.*)',
      resourceTypes: ['main_frame', 'sub_frame']
    }
  };
}

async function syncRules() {
  let state;
  try {
    state = await getState();
  } catch (err) {
    await recordError('getState', err);
    return;
  }

  const validMappings = (state.mappings || []).filter(
    (m) => m && m.from && m.to && Number.isInteger(m.id) && m.id > 0
  );
  const addRules = state.enabled ? validMappings.map(buildRule) : [];

  try {
    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existing.map((r) => r.id);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: removeRuleIds,
      addRules: addRules
    });
  } catch (err) {
    await recordError('updateDynamicRules', err);
    return;
  }

  try {
    const badgeText = state.enabled ? String(addRules.length) : 'OFF';
    await chrome.action.setBadgeText({ text: badgeText });
    await chrome.action.setBadgeBackgroundColor({
      color: state.enabled ? [22, 163, 74, 255] : [136, 136, 136, 255]
    });
  } catch (err) {
    await recordError('setBadge', err);
    return;
  }

  await clearError();
}

async function toggleEnabled() {
  try {
    const state = await getState();
    state.enabled = !state.enabled;
    await setState(state);
  } catch (err) {
    await recordError('toggleEnabled', err);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    if (!result[STORAGE_KEY]) {
      await setState(DEFAULT_STATE);
    }
  } catch (err) {
    await recordError('onInstalled-seed', err);
  }
  await syncRules();
});

chrome.runtime.onStartup.addListener(() => {
  syncRules().catch((err) => recordError('onStartup', err));
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    syncRules();
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-enabled') {
    toggleEnabled();
  }
});

// Dynamic DNR rules persist across service-worker suspends, so a full
// syncRules() on every SW wake is wasted work that can stall the popup.
// onInstalled / onStartup / storage.onChanged already cover the cases
// where rules genuinely need to be re-applied. Here we only refresh the
// badge so a cold-started SW doesn't show a blank icon.
chrome.storage.local.get(STORAGE_KEY, (result) => {
  const state = result[STORAGE_KEY] || DEFAULT_STATE;
  const count = (state.mappings || []).filter((m) => m && m.from && m.to).length;
  const text = state.enabled ? String(count) : 'OFF';
  chrome.action.setBadgeText({ text: text }).catch(() => {});
  chrome.action.setBadgeBackgroundColor({
    color: state.enabled ? [22, 163, 74, 255] : [136, 136, 136, 255]
  }).catch(() => {});
});

'use strict';

const STORAGE_KEY = 'mwAemRedirector';
const ERROR_KEY = 'mwAemRedirectorLastError';

// Mirror background.js DEFAULT_STATE. The popup.html is pre-rendered with
// these mappings so the popup window paints fully-formed content immediately,
// instead of flashing empty and filling in after chrome.storage returns.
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

const enabledToggle = document.getElementById('enabledToggle');
const toggleLabel = document.getElementById('toggleLabel');
const status = document.getElementById('status');
const mappingList = document.getElementById('mappingList');
const openOptions = document.getElementById('openOptions');
const errorBanner = document.getElementById('errorBanner');
const errorStage = document.getElementById('errorStage');
const errorMessage = document.getElementById('errorMessage');

function signature(state) {
  const enabled = !!state.enabled;
  const active = (state.mappings || [])
    .filter((m) => m && m.from && m.to)
    .map((m) => (m.env || '') + '/' + (m.surface || '') + ':' + m.from + '->' + m.to);
  return enabled + '|' + active.join(',');
}

// Pre-rendered HTML matches DEFAULT_STATE, so seed the signature to that.
// If storage returns the same defaults, renderState() short-circuits and
// the DOM is never touched after first paint.
let lastRenderedSignature = signature(DEFAULT_STATE);

enabledToggle.addEventListener('change', (e) => {
  const enabled = e.target.checked;
  toggleLabel.textContent = enabled ? 'Enabled' : 'Disabled';
  status.textContent = enabled ? 'Updating…' : 'Redirects paused';
  chrome.storage.local.get(STORAGE_KEY, (result) => {
    const state = result[STORAGE_KEY] || { enabled: true, mappings: [] };
    state.enabled = enabled;
    chrome.storage.local.set({ [STORAGE_KEY]: state });
  });
});

openOptions.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

function renderState(state) {
  const sig = signature(state);
  if (sig === lastRenderedSignature) return;
  lastRenderedSignature = sig;

  const enabled = !!state.enabled;
  enabledToggle.checked = enabled;
  toggleLabel.textContent = enabled ? 'Enabled' : 'Disabled';

  const active = (state.mappings || []).filter((m) => m.from && m.to);
  status.textContent = enabled
    ? active.length + ' mapping' + (active.length === 1 ? '' : 's') + ' active'
    : 'Redirects paused';

  const frag = document.createDocumentFragment();
  for (const m of active) {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'label';
    const env = m.env || '';
    const surface = m.surface || '';
    label.textContent = (env || surface) ? (env + ' / ' + surface) : 'custom';
    const hosts = document.createElement('span');
    hosts.className = 'hosts';
    hosts.textContent = m.from + ' → ' + m.to;
    li.appendChild(label);
    li.appendChild(hosts);
    frag.appendChild(li);
  }
  mappingList.replaceChildren(frag);
}

function renderError(err) {
  if (err) {
    errorBanner.hidden = false;
    errorStage.textContent = ' (' + err.stage + ')';
    errorMessage.textContent = err.message || 'unknown';
  } else {
    errorBanner.hidden = true;
  }
}

chrome.storage.local.get([STORAGE_KEY, ERROR_KEY], (result) => {
  if (result[STORAGE_KEY]) renderState(result[STORAGE_KEY]);
  renderError(result[ERROR_KEY]);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes[STORAGE_KEY]) {
    renderState(changes[STORAGE_KEY].newValue || { enabled: true, mappings: [] });
  }
  if (changes[ERROR_KEY]) {
    renderError(changes[ERROR_KEY].newValue);
  }
});

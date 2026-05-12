'use strict';

const STORAGE_KEY = 'mwAemRedirector';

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
const addRow = document.getElementById('addRow');
const resetDefaults = document.getElementById('resetDefaults');
const status = document.getElementById('status');
const tbody = document.getElementById('mappingsBody');

let state = null;
let statusTimeout = null;

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadState() {
  chrome.storage.local.get(STORAGE_KEY, (result) => {
    state = clone(result[STORAGE_KEY] || DEFAULT_STATE);
    render();
  });
}

function saveState() {
  chrome.storage.local.set({ [STORAGE_KEY]: state }, () => {
    flash('Saved.');
  });
}

function flash(message) {
  status.textContent = message;
  if (statusTimeout) clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => {
    status.textContent = '';
  }, 1800);
}

function nextId() {
  const ids = state.mappings.map((m) => m.id).filter((n) => Number.isInteger(n));
  return (ids.length ? Math.max.apply(null, ids) : 0) + 1;
}

function render() {
  enabledToggle.checked = !!state.enabled;
  toggleLabel.textContent = state.enabled ? 'Enabled' : 'Disabled';

  tbody.innerHTML = '';
  for (const mapping of state.mappings) {
    tbody.appendChild(buildRow(mapping));
  }
}

function buildRow(mapping) {
  const tr = document.createElement('tr');
  tr.dataset.id = String(mapping.id);

  tr.appendChild(textCell(mapping, 'env'));
  tr.appendChild(textCell(mapping, 'surface'));
  tr.appendChild(textCell(mapping, 'from', 'author-p76052-…'));
  tr.appendChild(textCell(mapping, 'to', 'author-p190212-…'));

  const actions = document.createElement('td');
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'danger';
  del.textContent = 'Remove';
  del.addEventListener('click', () => {
    state.mappings = state.mappings.filter((m) => m.id !== mapping.id);
    render();
    saveState();
  });
  actions.appendChild(del);
  tr.appendChild(actions);

  return tr;
}

function textCell(mapping, field, placeholder) {
  const td = document.createElement('td');
  const input = document.createElement('input');
  input.type = 'text';
  input.value = mapping[field] == null ? '' : mapping[field];
  if (placeholder) input.placeholder = placeholder;
  input.addEventListener('input', (e) => {
    mapping[field] = e.target.value.trim();
  });
  input.addEventListener('change', () => {
    saveState();
  });
  td.appendChild(input);
  return td;
}

enabledToggle.addEventListener('change', (e) => {
  state.enabled = e.target.checked;
  toggleLabel.textContent = state.enabled ? 'Enabled' : 'Disabled';
  saveState();
});

addRow.addEventListener('click', () => {
  state.mappings.push({
    id: nextId(),
    env: '',
    surface: '',
    from: '',
    to: ''
  });
  render();
  saveState();
});

resetDefaults.addEventListener('click', () => {
  const confirmed = confirm('Reset all mappings to the built-in defaults? Your edits will be lost.');
  if (!confirmed) return;
  state = clone(DEFAULT_STATE);
  render();
  saveState();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[STORAGE_KEY]) {
    state = clone(changes[STORAGE_KEY].newValue || DEFAULT_STATE);
    render();
  }
});

loadState();

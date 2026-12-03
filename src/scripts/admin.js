import cfg from '../data/admin.json';

if (window.top !== window.self) {
  // GitHub Pages cannot send frame-ancestors / X-Frame-Options, so refuse to
  // initialise inside a frame; a clickjacked console would expose the token field.
  document.body.textContent = '';
  const note = document.createElement('p');
  note.textContent = 'This console cannot be embedded in another page.';
  note.style.padding = '48px';
  note.style.fontFamily = 'system-ui, sans-serif';
  document.body.appendChild(note);
  throw new Error('Framed console blocked');
}

const LS_TOKEN = 'livable.console.token';
const SS_TOKEN = 'livable.console.session';
const LS_PERSIST = 'livable.console.persist';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const todayISO = () => new Date().toISOString().slice(0, 10);
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const cap = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);
const getPath = (obj, path) => path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
const setPath = (obj, path, value) => {
  const parts = path.split('.');
  let cursor = obj;
  parts.slice(0, -1).forEach((key) => {
    if (typeof cursor[key] !== 'object' || cursor[key] === null) cursor[key] = {};
    cursor = cursor[key];
  });
  cursor[parts.at(-1)] = value;
};

const state = {
  token: '',
  collections: {},
  site: null,
  media: [],
};

/* ------------------------------------------------------------------ */
/* GitHub API                                                          */
/* ------------------------------------------------------------------ */

const API = 'https://api.github.com';
const encPath = (path) => path.split('/').map(encodeURIComponent).join('/');
const contentPath = (path) => `/repos/${cfg.repo}/contents/${encPath(path)}`;

function headers(extra = {}) {
  return {
    Authorization: `Bearer ${state.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
}

async function gh(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: headers(body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const error = new Error(data?.message || `GitHub returned ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

function b64ToText(b64) {
  const binary = atob(b64.replace(/\s+/g, ''));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function bytesToB64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const textToB64 = (text) => bytesToB64(new TextEncoder().encode(text));

async function readFile(path) {
  const data = await gh(`${contentPath(path)}?ref=${encodeURIComponent(cfg.branch)}`);
  if (!data || Array.isArray(data)) throw new Error(`${path} is not a file`);
  return { text: b64ToText(data.content), sha: data.sha };
}

async function writeFile(path, text, sha, message) {
  const body = { message, content: textToB64(text), branch: cfg.branch, ...(sha ? { sha } : {}) };
  const res = await gh(contentPath(path), { method: 'PUT', body });
  return res.content.sha;
}

const deleteFile = (path, sha, message) =>
  gh(contentPath(path), { method: 'DELETE', body: { message, sha, branch: cfg.branch } });

/* ------------------------------------------------------------------ */
/* Toast + errors                                                      */
/* ------------------------------------------------------------------ */

let toastTimer;
function toast(message, bad = false) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.toggle('is-bad', bad);
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), 4200);
}

function handleError(error, quiet = false) {
  console.error(error);
  let message = error?.message || 'Something went wrong';
  if (error?.status === 401) message = 'Token rejected (401). It may be expired or mistyped.';
  if (error?.status === 403) message = 'GitHub refused this request (403). Check token permissions.';
  if (error?.status === 404) message = 'Not found (404). Check repository access and branch name.';
  if (error?.status === 409) message = 'The file changed on GitHub after you loaded it. Press Reload, then reapply your edit.';
  if (!quiet) toast(message, true);
  return message;
}

/* ------------------------------------------------------------------ */
/* Collections                                                         */
/* ------------------------------------------------------------------ */

const COLLECTIONS = {
  listings: {
    label: 'Listings',
    plural: 'listings',
    blurb: 'Properties shown on the site and the admin listing pages.',
    make: () => ({
      id: `lst_${Date.now()}`,
      slug: '',
      title: '',
      purpose: ['sale'],
      type: '',
      location: { area: '', city: 'Lagos', state: 'Lagos' },
      address: '',
      price: 0,
      priceSuffix: '',
      priceNote: '',
      rentPrice: 0,
      rentSuffix: '',
      beds: 0,
      baths: 0,
      toilets: 0,
      landSqm: 0,
      sizeSqm: 0,
      titleDoc: '',
      status: 'Available',
      description: '',
      features: [],
      images: [],
      featured: false,
      published: true,
      date: todayISO(),
      mapQuery: '',
      agent: { name: 'Adedeji Agbomabiwon', role: 'Senior Partner' },
    }),
    title: (item) => item.title || 'Untitled listing',
    subtitle: (item) => [item.location?.area, item.type].filter(Boolean).join(' · '),
    fields: [
      { key: 'title', label: 'Title', wide: true, placeholder: 'Four-bedroom terrace duplex, Ikeja GRA' },
      { key: 'slug', label: 'Slug (URL)', placeholder: 'ikeja-gra-4bed-terrace-duplex' },
      { key: 'type', label: 'Property type', placeholder: 'Terrace Duplex' },
      { key: 'location.area', label: 'Area', placeholder: 'Ikeja GRA' },
      { key: 'address', label: 'Street address', wide: true },
      { key: 'price', label: 'Sale price (₦)', type: 'number' },
      { key: 'priceSuffix', label: 'Price suffix', placeholder: 'per unit' },
      { key: 'priceNote', label: 'Price note', placeholder: '₦650M for all five units' },
      { key: 'rentPrice', label: 'Annual rent (₦)', type: 'number' },
      { key: 'rentSuffix', label: 'Rent suffix', placeholder: 'per annum, per unit' },
      { key: 'beds', label: 'Bedrooms', type: 'number' },
      { key: 'baths', label: 'Bathrooms', type: 'number' },
      { key: 'toilets', label: 'Toilets', type: 'number' },
      { key: 'landSqm', label: 'Land (sqm)', type: 'number' },
      { key: 'sizeSqm', label: 'Built (sqm)', type: 'number' },
      { key: 'titleDoc', label: 'Title document', placeholder: 'Certificate of Occupancy' },
      { key: 'status', label: 'Status', placeholder: 'Available' },
      { key: 'date', label: 'Date published', type: 'date' },
      { key: 'mapQuery', label: 'Map search query', wide: true },
      { key: 'purpose', label: 'Purpose', type: 'checks', options: ['sale', 'rent', 'shortlet'], wide: true },
      { key: 'description', label: 'Description', type: 'textarea', rows: 7, wide: true, hint: 'Blank lines separate paragraphs.' },
      { key: 'features', label: 'Features', type: 'lines', wide: true, hint: 'One feature per line.' },
      { key: 'images', label: 'Gallery images', type: 'lines', wide: true, hint: 'One image path per line, e.g. /uploads/terrace-1.jpg' },
      { key: 'featured', label: 'Feature on homepage', type: 'checkbox' },
      { key: 'published', label: 'Published', type: 'checkbox' },
      { key: 'agent.name', label: 'Agent name' },
      { key: 'agent.role', label: 'Agent role' },
    ],
  },
  insights: {
    label: 'Notes',
    plural: 'notes',
    blurb: 'Long-form market notes and guides at /insights.',
    make: () => ({
      id: `ins_${Date.now()}`,
      slug: '',
      title: '',
      category: 'Market notes',
      excerpt: '',
      cover: '/uploads/insight-market.jpg',
      date: todayISO(),
      author: 'The Livable desk',
      published: true,
      body: '',
    }),
    title: (item) => item.title || 'Untitled note',
    subtitle: (item) => [item.category, item.date].filter(Boolean).join(' · '),
    fields: [
      { key: 'title', label: 'Title', wide: true },
      { key: 'slug', label: 'Slug (URL)' },
      { key: 'category', label: 'Category', placeholder: 'Market notes' },
      { key: 'cover', label: 'Cover image', wide: true, hint: 'Path under /uploads, e.g. /uploads/insight-market.jpg' },
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'author', label: 'Author' },
      { key: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 3, wide: true },
      { key: 'body', label: 'Body', type: 'textarea', rows: 16, wide: true, hint: 'Blank lines separate paragraphs. Start a line with "## " for a subheading.' },
      { key: 'published', label: 'Published', type: 'checkbox' },
    ],
  },
  services: {
    label: 'Services',
    plural: 'services',
    blurb: 'The five service lines on the services page and footer.',
    make: () => ({
      id: `svc_${Date.now()}`,
      title: '',
      short: '',
      description: '',
      icon: 'key',
      points: [],
    }),
    title: (item) => item.title || 'Untitled service',
    subtitle: (item) => item.short || '',
    fields: [
      { key: 'title', label: 'Title', wide: true },
      { key: 'id', label: 'Anchor id', placeholder: 'sales' },
      { key: 'icon', label: 'Icon', type: 'select', options: ['key', 'building', 'chart', 'wrench', 'shield', 'home', 'leaf'] },
      { key: 'short', label: 'One-line summary', wide: true },
      { key: 'description', label: 'Description', type: 'textarea', rows: 5, wide: true },
      { key: 'points', label: 'Bullet points', type: 'lines', wide: true, hint: 'One point per line.' },
    ],
  },
  testimonials: {
    label: 'Testimonials',
    plural: 'testimonials',
    blurb: 'Client quotes on the homepage. Hidden automatically while empty.',
    make: () => ({ name: '', detail: '', quote: '' }),
    title: (item) => item.name || 'New testimonial',
    subtitle: (item) => item.detail || '',
    fields: [
      { key: 'name', label: 'Client name' },
      { key: 'detail', label: 'Detail', placeholder: 'Landlord, Magodo' },
      { key: 'quote', label: 'Quote', type: 'textarea', rows: 4, wide: true },
    ],
  },
};

const currentItem = (key) => {
  const c = state.collections[key];
  return c ? c.data[c.selected] : null;
};

const stateEl = (key) => $(`#${key}-state`);

function setState(key, text, dirty = false) {
  const el = stateEl(key);
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('is-dirty', dirty);
}

function navDot(key, on) {
  const btn = $(`.a-side button[data-tab="${key}"]`);
  if (!btn) return;
  if (on) btn.setAttribute('data-dirty', '');
  else btn.removeAttribute('data-dirty');
}

function markDirty(key) {
  const c = state.collections[key];
  if (!c) return;
  c.dirty = true;
  setState(key, 'Unsaved changes', true);
  navDot(key, true);
}

function fieldHTML(key, field, index, item) {
  const id = `f-${key}-${index}-${field.key.replace(/\W/g, '-')}`;
  const value = getPath(item, field.key);
  const label = `<span>${esc(field.label)}</span>`;
  const hint = field.hint ? `<span class="a-hint">${esc(field.hint)}</span>` : '';

  if (field.type === 'checks') {
    const checked = Array.isArray(value) ? value : [];
    const boxes = field.options
      .map(
        (option) =>
          `<label><input type="checkbox" data-path="${field.key}" data-value="${esc(option)}" ${
            checked.includes(option) ? 'checked' : ''
          } /> ${esc(cap(option))}</label>`
      )
      .join('');
    return `<div class="a-field a-field--wide">${label}<div class="a-checks">${boxes}</div></div>`;
  }

  if (field.type === 'checkbox') {
    return `<label class="a-toggle"><input type="checkbox" data-path="${field.key}" ${value ? 'checked' : ''} /> ${esc(field.label)}</label>`;
  }

  if (field.type === 'select') {
    const options = field.options
      .map((option) => `<option value="${esc(option)}" ${option === value ? 'selected' : ''}>${esc(option)}</option>`)
      .join('');
    return `<label class="a-field" for="${id}">${label}<select id="${id}" data-path="${field.key}">${options}</select>${hint}</label>`;
  }

  if (field.type === 'textarea' || field.type === 'lines') {
    const text = field.type === 'lines' ? (Array.isArray(value) ? value.join('\n') : '') : value ?? '';
    return `<label class="a-field${field.wide ? ' a-field--wide' : ''}" for="${id}">${label}<textarea id="${id}" rows="${
      field.rows || 4
    }" data-path="${field.key}" data-type="${field.type === 'lines' ? 'lines' : 'text'}" placeholder="${esc(
      field.placeholder || ''
    )}">${esc(text)}</textarea>${hint}</label>`;
  }

  const type = field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text';
  const attrs = field.type === 'number' ? 'min="0" step="any"' : '';
  return `<label class="a-field" for="${id}">${label}<input id="${id}" type="${type}" data-path="${field.key}" value="${esc(
    value ?? ''
  )}" placeholder="${esc(field.placeholder || '')}" ${attrs} />${hint}</label>`;
}

function renderCollection(key) {
  const spec = COLLECTIONS[key];
  const c = state.collections[key];
  if (!c) return;

  const list = $(`#${key}-list`);
  const editor = $(`#${key}-editor`);
  if (!list || !editor) return;

  list.innerHTML = c.data.length
    ? c.data
        .map((item, index) => {
          const live = item.published === false ? '<i>draft</i>' : item.published === undefined ? '' : '<i class="is-live">live</i>';
          const sub = spec.subtitle(item);
          return `<button type="button" class="a-item ${index === c.selected ? 'is-on' : ''}" data-select="${index}">
            <span>${esc(spec.title(item))}</span>
            <small>${sub ? esc(sub) : '—'} ${live}</small>
          </button>`;
        })
        .join('')
    : '<div class="a-empty">Nothing yet. Create the first one.</div>';

  const item = c.data[c.selected];
  if (!item) {
    editor.innerHTML = '<div class="a-empty">Select an item on the left, or create a new one.</div>';
    return;
  }

  editor.innerHTML = `
    <div class="a-editor__head">
      <b>${esc(spec.title(item))}</b>
      <button class="a-btn a-btn--danger a-btn--tiny" type="button" data-action="delete" data-key="${key}">Delete</button>
    </div>
    <div class="a-form" data-collection="${key}">
      ${spec.fields.map((field) => fieldHTML(key, field, c.selected, item)).join('')}
    </div>`;
}

function renderPanel(key) {
  const spec = COLLECTIONS[key];
  const panel = $(`#tab-${key}`);
  if (!panel || panel.dataset.built === 'true') return;
  panel.innerHTML = `
    <div class="a-head">
      <div>
        <h2>${spec.label}</h2>
        <p>${spec.blurb}</p>
      </div>
      <div class="a-head__actions">
        <span class="a-state" id="${key}-state">Loading…</span>
        <button class="a-btn" type="button" data-action="new" data-key="${key}">New</button>
        <button class="a-btn" type="button" data-action="raw" data-key="${key}">Raw JSON</button>
        <button class="a-btn" type="button" data-action="reload" data-key="${key}">Reload</button>
        <button class="a-btn a-btn--primary" type="button" data-action="save" data-key="${key}">Save</button>
      </div>
    </div>
    <div class="a-layout" id="${key}-layout">
      <div class="a-list" id="${key}-list" role="list"></div>
      <div class="a-editor" id="${key}-editor"></div>
    </div>
    <div class="a-raw" id="${key}-raw" hidden>
      <textarea id="${key}-raw-text" class="a-mono" spellcheck="false" aria-label="${spec.label} JSON"></textarea>
      <p class="a-hint">Raw JSON for <code>${cfg.files[key]}</code>. Save validates and commits it.</p>
    </div>`;
  panel.dataset.built = 'true';
}

async function loadCollection(key) {
  setState(key, 'Loading…');
  try {
    const { text, sha } = await readFile(cfg.files[key]);
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error(`${key} must be a JSON array`);
    state.collections[key] = { data, sha, original: text, selected: 0, dirty: false, raw: false };
    renderPanel(key);
    renderCollection(key);
    setState(key, 'Synced');
    navDot(key, false);
  } catch (error) {
    setState(key, 'Error');
    handleError(error, true);
    const panel = $(`#tab-${key}`);
    if (panel && panel.dataset.built !== 'true') {
      panel.innerHTML = `<div class="a-head"><div><h2>${COLLECTIONS[key].label}</h2><p>Could not load.</p></div></div>
        <div class="a-empty">${esc(handleError(error, true))}<br /><br /><button class="a-btn" data-action="reload" data-key="${key}">Try again</button></div>`;
      panel.dataset.built = 'true';
    }
  }
}

async function saveCollection(key, button) {
  const c = state.collections[key];
  if (!c) return;
  const spec = COLLECTIONS[key];

  if (c.raw) {
    const raw = $(`#${key}-raw-text`);
    try {
      const parsed = JSON.parse(raw.value);
      if (!Array.isArray(parsed)) throw new Error('Top level must be an array');
      c.data = parsed;
    } catch (error) {
      toast(`Invalid JSON: ${error.message}`, true);
      return;
    }
  }

  button.disabled = true;
  setState(key, 'Saving…');
  try {
    const text = `${JSON.stringify(c.data, null, 2)}\n`;
    c.sha = await writeFile(cfg.files[key], text, c.sha, `admin: update ${key}`);
    c.original = text;
    c.dirty = false;
    c.selected = Math.min(c.selected, Math.max(c.data.length - 1, 0));
    if (c.raw) $(`#${key}-raw-text`).value = text;
    renderCollection(key);
    setState(key, 'Saved');
    navDot(key, false);
    toast(`${spec.label} saved — GitHub Actions is deploying`);
    renderOverview();
  } catch (error) {
    setState(key, 'Save failed');
    handleError(error);
  } finally {
    button.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* Site settings                                                       */
/* ------------------------------------------------------------------ */

async function loadSite() {
  const area = $('#site-raw');
  const stateEl = $('#site-state');
  stateEl.textContent = 'Loading…';
  try {
    const { text, sha } = await readFile(cfg.files.site);
    state.site = { data: JSON.parse(text), sha, original: text };
    area.value = text;
    stateEl.textContent = 'Synced';
    stateEl.classList.remove('is-dirty');
  } catch (error) {
    stateEl.textContent = 'Error';
    handleError(error, true);
  }
}

function siteDirty() {
  const area = $('#site-raw');
  const stateEl = $('#site-state');
  if (!state.site) return;
  const dirty = area.value !== state.site.original;
  stateEl.textContent = dirty ? 'Unsaved changes' : 'Synced';
  stateEl.classList.toggle('is-dirty', dirty);
  navDot('site', dirty);
}

async function saveSite(button) {
  if (!state.site) return;
  let parsed;
  try {
    parsed = JSON.parse($('#site-raw').value);
    if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('site.json must be a JSON object');
  } catch (error) {
    toast(`Invalid JSON: ${error.message}`, true);
    return;
  }
  button.disabled = true;
  try {
    const text = `${JSON.stringify(parsed, null, 2)}\n`;
    state.site.sha = await writeFile(cfg.files.site, text, state.site.sha, 'admin: update site settings');
    state.site.original = text;
    $('#site-raw').value = text;
    $('#site-state').textContent = 'Saved';
    navDot('site', false);
    toast('Site settings saved — deploying');
  } catch (error) {
    handleError(error);
  } finally {
    button.disabled = false;
  }
}

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */

const imageExt = /\.(jpe?g|png|webp|avif|gif|svg)$/i;

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function renderMedia() {
  const grid = $('#media-grid');
  const empty = $('#media-empty');
  const count = $('#media-count');
  const files = [...state.media].sort((a, b) => b.name.localeCompare(a.name));
  count.textContent = `${files.length} file${files.length === 1 ? '' : 's'}`;
  empty.hidden = files.length > 0;
  grid.innerHTML = files
    .map((file) => {
      const isImage = imageExt.test(file.name);
      const thumb = isImage
        ? `<img src="${esc(file.download_url)}" alt="" loading="lazy" />`
        : esc(file.name.split('.').pop() || 'file');
      return `<div class="a-media__item">
        <div class="a-media__thumb">${thumb}</div>
        <div class="a-media__body">
          <span class="a-media__name" title="${esc(file.name)}">${esc(file.name)}</span>
          <span class="a-media__meta">${formatBytes(file.size)}
            <button class="a-btn a-btn--tiny" type="button" data-download="${esc(file.name)}">Download</button>
            <button class="a-btn a-btn--tiny" type="button" data-copy="${esc(`${cfg.mediaBase}/${file.name}`)}">Copy path</button>
            <button class="a-btn a-btn--danger a-btn--tiny" type="button" data-media-delete="${esc(file.name)}">×</button>
          </span>
        </div>
      </div>`;
    })
    .join('');
}

async function loadMedia() {
  try {
    const items = await gh(`${contentPath(cfg.uploadsDir)}?ref=${encodeURIComponent(cfg.branch)}`);
    state.media = Array.isArray(items) ? items.filter((item) => item.type === 'file') : [];
    renderMedia();
  } catch (error) {
    handleError(error, true);
    $('#media-count').textContent = 'Could not load';
  }
}

async function downloadMedia(name, button) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '…';
  try {
    const res = await fetch(`${API}${contentPath(`${cfg.uploadsDir}/${name}`)}?ref=${encodeURIComponent(cfg.branch)}`, {
      headers: headers({ Accept: 'application/vnd.github.raw' }),
    });
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`Downloaded ${name}`);
  } catch (error) {
    handleError(error);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

function safeName(name) {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
  return `${base}.${ext}`;
}

async function uploadFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  const drop = $('#drop');
  const label = drop.querySelector('b');
  const original = label.textContent;
  let uploaded = 0;
  for (const [index, file] of files.entries()) {
    if (file.size > cfg.maxUploadMB * 1024 * 1024) {
      toast(`${file.name} is larger than ${cfg.maxUploadMB} MB`, true);
      continue;
    }
    label.textContent = `Uploading ${index + 1} of ${files.length}…`;
    try {
      const name = `${Date.now()}-${index}-${safeName(file.name)}`;
      const buffer = await file.arrayBuffer();
      await gh(contentPath(`${cfg.uploadsDir}/${name}`), {
        method: 'PUT',
        body: {
          message: `admin: upload ${name}`,
          content: bytesToB64(new Uint8Array(buffer)),
          branch: cfg.branch,
        },
      });
      uploaded += 1;
    } catch (error) {
      handleError(error);
    }
  }
  label.textContent = original;
  if (uploaded) toast(`${uploaded} file${uploaded === 1 ? '' : 's'} uploaded — deploying`);
  await loadMedia();
  renderOverview();
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

function renderOverview() {
  const listings = state.collections.listings?.data;
  const insights = state.collections.insights?.data;
  const testimonials = state.collections.testimonials?.data;
  if (listings) {
    const live = listings.filter((item) => item.published !== false).length;
    $('#ov-listings').textContent = String(listings.length);
    $('#ov-listings-sub').textContent = `${live} published · ${listings.length - live} draft`;
  }
  if (insights) {
    const live = insights.filter((item) => item.published !== false).length;
    $('#ov-insights').textContent = String(insights.length);
    $('#ov-insights-sub').textContent = `${live} published`;
  }
  if (testimonials) $('#ov-testimonials').textContent = String(testimonials.length);
  $('#ov-uploads').textContent = String(state.media.length);
}

function timeAgo(iso) {
  if (!iso) return '';
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const table = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [30, 'day'],
    [12, 'month'],
  ];
  let value = seconds;
  for (const [size, unit] of table) {
    if (value < size) return `${Math.max(1, Math.round(value))} ${unit}${value >= 2 ? 's' : ''} ago`;
    value /= size;
  }
  return `${Math.round(value)} years ago`;
}

async function loadDeploy() {
  const badge = $('#ov-deploy');
  const when = $('#ov-deploy-time');
  try {
    const runs = await gh(`/repos/${cfg.repo}/actions/runs?branch=${encodeURIComponent(cfg.branch)}&per_page=1`);
    const run = runs.workflow_runs?.[0];
    if (!run) {
      badge.textContent = 'No runs yet';
      when.textContent = 'Push to main to trigger the first deploy';
      return;
    }
    const finished = run.status === 'completed';
    badge.textContent = finished ? cap(run.conclusion || 'completed') : cap(run.status);
    when.innerHTML = `<a href="${esc(run.html_url)}" target="_blank" rel="noopener">${esc(timeAgo(run.updated_at))}</a>`;
  } catch (error) {
    badge.textContent = 'Unknown';
    when.textContent = 'Could not read Actions status';
    console.warn(error);
  }
}

/* ------------------------------------------------------------------ */
/* Navigation + wiring                                                 */
/* ------------------------------------------------------------------ */

function switchTab(tab) {
  $$('.a-side button').forEach((button) => button.classList.toggle('is-on', button.dataset.tab === tab));
  $$('.a-panel').forEach((panel) => {
    panel.hidden = panel.id !== `tab-${tab}`;
  });
  if (tab === 'overview') loadDeploy();
  if (tab === 'media') loadMedia();
}

function showConsole() {
  $('#gate').hidden = true;
  $('#console').hidden = false;
  $('#repo-label').textContent = cfg.repo;
  $('#branch-label').textContent = cfg.branch;
  $('#view-site').href = cfg.siteOrigin;
  $('#ov-repo-link').href = `https://github.com/${cfg.repo}`;
  $('#ov-actions-link').href = `https://github.com/${cfg.repo}/actions`;
  const net = $('#net');
  net.textContent = 'Connected';
  net.className = 'a-pill is-ok';
}

async function connect(token) {
  state.token = token;
  const net = $('#net');
  net.textContent = 'Verifying';
  net.className = 'a-pill';
  const repoInfo = await gh(`/repos/${cfg.repo}`);
  if (repoInfo?.permissions && repoInfo.permissions.push === false) {
    state.token = '';
    throw new Error('This token can read the repository but not write. Grant Contents: Read and write.');
  }

  const persist = $('#persist').checked;
  sessionStorage.setItem(SS_TOKEN, token);
  if (persist) localStorage.setItem(LS_TOKEN, token);
  else localStorage.removeItem(LS_TOKEN);
  localStorage.setItem(LS_PERSIST, persist ? '1' : '0');

  showConsole();
  renderOverview();
  await Promise.all([
    ...Object.keys(COLLECTIONS).map((key) => loadCollection(key)),
    loadSite(),
    loadMedia(),
    loadDeploy(),
  ]);
  renderOverview();
}

function lock() {
  const dirty = Object.values(state.collections).some((c) => c.dirty) || $('#site-state').classList.contains('is-dirty');
  if (dirty && !confirm('You have unsaved changes. Lock anyway?')) return;
  state.leaving = true;
  sessionStorage.removeItem(SS_TOKEN);
  localStorage.removeItem(LS_TOKEN);
  location.reload();
}

function wire() {
  $('#gate-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = $('#gate-error');
    const button = $('#gate-btn');
    error.hidden = true;
    button.disabled = true;
    try {
      await connect($('#token').value.trim());
      $('#token').value = '';
    } catch (err) {
      error.textContent = handleError(err, true);
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  });

  $$('.a-side button').forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });

  $('#lock').addEventListener('click', lock);

  $('#site-save').addEventListener('click', (event) => saveSite(event.currentTarget));
  $('#site-reload').addEventListener('click', () => {
    if ($('#site-state').classList.contains('is-dirty') && !confirm('Discard unsaved site changes?')) return;
    loadSite();
  });
  $('#site-raw').addEventListener('input', siteDirty);

  $('#media-refresh').addEventListener('click', loadMedia);

  const input = $('#media-input');
  const drop = $('#drop');
  input.addEventListener('change', () => {
    uploadFiles(input.files);
    input.value = '';
  });
  ['dragenter', 'dragover'].forEach((type) =>
    drop.addEventListener(type, (event) => {
      event.preventDefault();
      drop.classList.add('is-over');
    })
  );
  ['dragleave', 'drop'].forEach((type) =>
    drop.addEventListener(type, (event) => {
      event.preventDefault();
      drop.classList.remove('is-over');
    })
  );
  drop.addEventListener('drop', (event) => uploadFiles(event.dataTransfer?.files || []));

  document.addEventListener('click', async (event) => {
    const download = event.target.closest('[data-download]');
    if (download) {
      await downloadMedia(download.dataset.download, download);
      return;
    }

    const copy = event.target.closest('[data-copy]');
    if (copy) {
      try {
        await navigator.clipboard.writeText(copy.dataset.copy);
        toast(`Copied ${copy.dataset.copy}`);
      } catch {
        toast('Copy failed — select the path manually', true);
      }
      return;
    }

    const removeMedia = event.target.closest('[data-media-delete]');
    if (removeMedia) {
      const name = removeMedia.dataset.mediaDelete;
      if (!confirm(`Delete ${name} from the repository? Listings using it will show a broken image.`)) return;
      const file = state.media.find((item) => item.name === name);
      if (!file) return;
      try {
        await deleteFile(`${cfg.uploadsDir}/${name}`, file.sha, `admin: delete ${name}`);
        toast('File deleted — deploying');
        await loadMedia();
        renderOverview();
      } catch (error) {
        handleError(error);
      }
      return;
    }

    const select = event.target.closest('[data-select]');
    if (select) {
      const key = select.closest('.a-panel').id.replace('tab-', '');
      state.collections[key].selected = Number(select.dataset.select);
      renderCollection(key);
      return;
    }

    const action = event.target.closest('[data-action]');
    if (!action) return;
    const { action: name, key } = action.dataset;
    if (!key) return;
    const c = state.collections[key];
    const spec = COLLECTIONS[key];

    if (name === 'new') {
      const item = spec.make();
      c.data.push(item);
      c.selected = c.data.length - 1;
      c.raw = false;
      $(`#${key}-layout`).hidden = false;
      $(`#${key}-raw`).hidden = true;
      if ($(`#${key}-raw-text`)) $(`#${key}-raw-text`).value = JSON.stringify(c.data, null, 2);
      renderCollection(key);
      markDirty(key);
      return;
    }

    if (name === 'reload') {
      if (!c) {
        await loadCollection(key);
        return;
      }
      if (c.dirty && !confirm('Discard unsaved changes and reload from GitHub?')) return;
      await loadCollection(key);
      return;
    }

    if (name === 'save') {
      await saveCollection(key, action);
      return;
    }

    if (name === 'raw') {
      c.raw = !c.raw;
      $(`#${key}-layout`).hidden = c.raw;
      $(`#${key}-raw`).hidden = !c.raw;
      action.textContent = c.raw ? 'Form view' : 'Raw JSON';
      if (c.raw) {
        $(`#${key}-raw-text`).value = JSON.stringify(c.data, null, 2);
      } else {
        try {
          const parsed = JSON.parse($(`#${key}-raw-text`).value);
          if (!Array.isArray(parsed)) throw new Error('Top level must be an array');
          c.data = parsed;
          c.selected = Math.min(c.selected, Math.max(c.data.length - 1, 0));
          renderCollection(key);
        } catch (error) {
          c.raw = true;
          $(`#${key}-layout`).hidden = true;
          $(`#${key}-raw`).hidden = false;
          toast(`Invalid JSON: ${error.message}`, true);
        }
      }
      return;
    }

    if (name === 'delete') {
      const item = currentItem(key);
      if (!item) return;
      if (!confirm(`Remove "${spec.title(item)}"? It is deleted from the repository when you save.`)) return;
      c.data.splice(c.selected, 1);
      c.selected = Math.max(0, c.selected - 1);
      renderCollection(key);
      markDirty(key);
    }
  });

  document.addEventListener('input', (event) => {
    const el = event.target.closest('[data-path]');
    if (!el) return;
    const form = el.closest('[data-collection]');
    if (!form) return;
    handleField(form, el);
  });

  document.addEventListener('change', (event) => {
    const el = event.target.closest('[data-path]');
    if (!el) return;
    const form = el.closest('[data-collection]');
    if (!form) return;
    handleField(form, el);
  });

  window.addEventListener('beforeunload', (event) => {
    const dirty = Object.values(state.collections).some((c) => c.dirty) || $('#site-state')?.classList.contains('is-dirty');
    if (dirty && !state.leaving) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

function handleField(form, el) {
  const key = form.dataset.collection;
  const item = currentItem(key);
  if (!item) return;
  const path = el.dataset.path;
  let value;

  if (el.dataset.value !== undefined && el.type === 'checkbox') {
    value = [...form.querySelectorAll(`[data-path="${path}"]`)].filter((box) => box.checked).map((box) => box.dataset.value);
  } else if (el.type === 'checkbox') {
    value = el.checked;
  } else if (el.dataset.type === 'lines') {
    value = el.value.split('\n').map((line) => line.trim()).filter(Boolean);
  } else if (el.type === 'number') {
    value = el.value === '' ? 0 : Number(el.value);
  } else {
    value = el.value;
  }

  setPath(item, path, value);
  markDirty(key);
  if (path === 'title') {
    const list = $(`#${key}-list`);
    const active = list?.querySelector('.a-item.is-on span');
    if (active) active.textContent = value || 'Untitled';
    const head = $(`#${key}-editor .a-editor__head b`);
    if (head) head.textContent = value || 'Untitled';
  }
}

function boot() {
  wire();
  $('#view-site').href = cfg.siteOrigin;
  $('#repo-label').textContent = cfg.repo;
  $('#branch-label').textContent = cfg.branch;
  $('#ov-repo-link').href = `https://github.com/${cfg.repo}`;
  $('#ov-actions-link').href = `https://github.com/${cfg.repo}/actions`;

  const saved = localStorage.getItem(LS_TOKEN) || sessionStorage.getItem(SS_TOKEN);
  if (!saved) return;
  $('#token').value = saved;
  $('#persist').checked = localStorage.getItem(LS_PERSIST) === '1';
  connect(saved).catch((error) => {
    const box = $('#gate-error');
    box.textContent = handleError(error, true);
    box.hidden = false;
  });
}

boot();

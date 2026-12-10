// NORTE BOUND — Curator Admin Portal
// Plain vanilla ES module-free browser script aligned strictly to /api/v1 contracts.

const DEFAULT_API_BASE = 'http://localhost:5000/api/v1';
const HERO_IMAGE_URL =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Cape_Bojeador_Lighthouse_Landscaped_Gardens.jpg/960px-Cape_Bojeador_Lighthouse_Landscaped_Gardens.jpg';

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const ENTITY_TYPE_LABELS = {
  attraction: 'Attraction',
  food_establishment: 'Food Establishment',
  cultural_experience: 'Cultural Experience',
  activity_hub: 'Activity Hub',
};

const POPULARITY_TIER_LABELS = {
  iconic_hub: 'Iconic Hub',
  moderate: 'Moderate',
  hidden_gem: 'Hidden Gem',
};

const ROAD_CONDITION_LABELS = {
  paved_all_weather: 'Paved (All-Weather)',
  rough_patch: 'Rough Patch',
  '4x4_or_trek_required': '4x4 or Trek Required',
};

const SOURCE_TYPE_LABELS = {
  provincial_tourism: 'Provincial Tourism Office',
  lgu_official: 'LGU Official Registry',
  dot_accredited: 'DOT Accredited',
  verified_establishment: 'Verified Establishment',
};

function resolveApiBase() {
  const params = new URLSearchParams(window.location.search);
  const override = params.get('api');
  if (override) {
    const cleaned = override.trim().replace(/\/+$/, '');
    localStorage.setItem('nb_api_base', cleaned);
    return cleaned;
  }
  const stored = localStorage.getItem('nb_api_base');
  if (stored) {
    return stored.replace(/\/+$/, '');
  }
  const host = window.location.hostname;
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `${window.location.origin}/api/v1`;
  }
  return DEFAULT_API_BASE;
}

const API_BASE = resolveApiBase();

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('nb_admin_user') || 'null');
  } catch {
    return null;
  }
}

const state = {
  token: localStorage.getItem('nb_admin_token') || null,
  user: readStoredUser(),
  apiHealthy: null,
  renderedShell: null,
  loading: false,
  loginLoading: false,
  loginError: null,
  destinations: [],
  clusters: [],
  lgus: [],
  lguTotal: 23,
  categories: [],
  interestTags: [],
  filter: {
    search: '',
    cluster: '',
    lgu: '',
    category: '',
    status: '',
  },
  viewMode: ['table', 'grid', 'map'].includes(localStorage.getItem('nb_admin_view'))
    ? localStorage.getItem('nb_admin_view')
    : 'table',
  mapSelectedId: null,
  mapDraft: null,
  mapLayer: 'satellite',
  mapAddMode: false,
  pendingStatusIds: new Set(),
  modal: null,
  deleteModal: null,
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePhotoUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  // Convert Google Drive share links to fast direct CDN image URLs
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch) {
    return `https://lh3.googleusercontent.com/d/${fileMatch[1]}=w1600`;
  }
  const openMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?[^#]*[?&]?id=([a-zA-Z0-9_-]+)/i);
  if (openMatch) {
    return `https://lh3.googleusercontent.com/d/${openMatch[1]}=w1600`;
  }
  return trimmed;
}

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 191);
}

function formatPhp(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Free';
  }
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

function getInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'NB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function humanizeCluster(cluster) {
  if (!cluster) return 'Unspecified';
  const match = state.clusters.find((c) => c.cluster === cluster);
  if (match?.label) return match.label;
  return String(cluster)
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function showToast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' toast--error' : ''}`;
  toast.setAttribute('role', 'status');

  const span = document.createElement('span');
  span.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast__close';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', () => toast.remove());

  toast.append(span, closeBtn);
  root.appendChild(toast);

  window.setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, 4200);
}

function extractApiError(data, status) {
  const errObj = data?.error;
  if (errObj && typeof errObj === 'object') {
    if (Array.isArray(errObj.details) && errObj.details.length > 0) {
      return errObj.details
        .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
        .join(' · ');
    }
    if (errObj.message) return errObj.message;
  }
  if (typeof errObj === 'string') return errObj;
  if (data?.message) return data.message;
  return `Request failed with status ${status}`;
}

async function apiRequest(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(`Unable to reach API at ${API_BASE}. Check that the backend server is running.`);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && endpoint !== '/auth/login' && state.token) {
      clearSession();
      showToast('Your curator session expired. Please sign in again.', 'error');
      renderApp();
    }
    throw new Error(extractApiError(data, res.status));
  }

  return data;
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('nb_admin_token', token);
  localStorage.setItem('nb_admin_user', JSON.stringify(user));
}

function clearSession() {
  state.token = null;
  state.user = null;
  state.destinations = [];
  state.modal = null;
  state.deleteModal = null;
  localStorage.removeItem('nb_admin_token');
  localStorage.removeItem('nb_admin_user');
}

async function checkApiHealth() {
  try {
    const res = await apiRequest('/health');
    state.apiHealthy = res?.status === 'ok';
  } catch {
    state.apiHealthy = false;
  }
  updateHealthBadge();
}

function updateHealthBadge() {
  const el = document.getElementById('api-health-pill');
  if (!el) return;
  if (state.apiHealthy === true) {
    el.innerHTML = '<span class="status-dot" aria-hidden="true"></span><span>API Live</span>';
  } else if (state.apiHealthy === false) {
    el.innerHTML = '<span class="status-dot" style="background:#fca5a5" aria-hidden="true"></span><span>API Offline</span>';
  } else {
    el.innerHTML = '<span class="status-dot" style="background:#fcd34d" aria-hidden="true"></span><span>Checking API…</span>';
  }
}

async function loadMetadata() {
  const [lgusRes, taxRes] = await Promise.all([
    apiRequest('/destinations/lgus'),
    apiRequest('/destinations/taxonomy'),
  ]);

  const clusters = Array.isArray(lgusRes?.data) ? lgusRes.data : [];
  state.clusters = clusters;
  state.lguTotal = Number(lgusRes?.total) || clusters.reduce((sum, c) => sum + (c.lgus?.length || 0), 0) || 22;

  const flatLgus = [];
  for (const group of clusters) {
    for (const lgu of group.lgus || []) {
      flatLgus.push({
        ...lgu,
        cluster: group.cluster,
        clusterLabel: group.label || humanizeCluster(group.cluster),
      });
    }
  }
  flatLgus.sort((a, b) => a.name.localeCompare(b.name));
  state.lgus = flatLgus;

  state.categories = Array.isArray(taxRes?.data?.categories) ? taxRes.data.categories : [];
  state.interestTags = Array.isArray(taxRes?.data?.interestTags) ? taxRes.data.interestTags : [];

  populateFilterDropdowns();
}

async function loadDestinations() {
  state.loading = true;
  renderKpiAndCatalog();

  try {
    const first = await apiRequest('/destinations?limit=100&page=1');
    const all = Array.isArray(first?.data) ? [...first.data] : [];
    const totalPages = Number(first?.pagination?.totalPages) || 1;

    if (totalPages > 1) {
      const pageRequests = [];
      for (let page = 2; page <= totalPages; page += 1) {
        pageRequests.push(apiRequest(`/destinations?limit=100&page=${page}`));
      }
      const rest = await Promise.all(pageRequests);
      for (const chunk of rest) {
        if (Array.isArray(chunk?.data)) {
          all.push(...chunk.data);
        }
      }
    }

    state.destinations = all;
    state.apiHealthy = true;
    updateHealthBadge();
  } catch (err) {
    showToast(err.message || 'Failed to load destinations.', 'error');
  } finally {
    state.loading = false;
    renderKpiAndCatalog();
  }
}

async function bootstrapDashboard() {
  state.loading = true;
  renderKpiAndCatalog();
  try {
    await Promise.all([loadMetadata(), loadDestinations()]);
  } catch (err) {
    if (state.token) {
      showToast(err.message || 'Could not load registry data.', 'error');
    }
  } finally {
    state.loading = false;
    renderKpiAndCatalog();
  }
}

function getFilteredDestinations() {
  const q = state.filter.search.trim().toLowerCase();
  const { cluster, lgu, category, status } = state.filter;

  return state.destinations.filter((d) => {
    if (cluster && d.lgu?.cluster !== cluster) return false;
    if (lgu && d.lgu?.code !== lgu) return false;
    if (category && d.category?.code !== category) return false;
    if (status && d.verification?.status !== status) return false;

    if (!q) return true;
    const tagMatch = Array.isArray(d.tags)
      && d.tags.some((t) => `${t.name || ''} ${t.slug || ''}`.toLowerCase().includes(q));
    return (
      String(d.name || '').toLowerCase().includes(q)
      || String(d.slug || '').toLowerCase().includes(q)
      || String(d.lgu?.name || '').toLowerCase().includes(q)
      || String(d.address || '').toLowerCase().includes(q)
      || tagMatch
    );
  });
}

function renderApp() {
  const isAdmin = Boolean(state.token && state.user && state.user.role === 'admin');

  if (!isAdmin) {
    if (state.renderedShell !== 'login') {
      state.renderedShell = 'login';
      mountLoginView();
    } else {
      updateLoginError();
    }
    return;
  }

  if (state.renderedShell !== 'dashboard') {
    state.renderedShell = 'dashboard';
    mountDashboardShell();
    populateFilterDropdowns();
    renderKpiAndCatalog();
  } else {
    renderKpiAndCatalog();
  }
}

function mountLoginView() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="auth-shell">
      <aside class="auth-visual">
        <img
          src="${escapeHtml(HERO_IMAGE_URL)}"
          alt="Cape Bojeador Lighthouse overlooking Burgos coastline in Ilocos Norte"
          class="auth-visual__img"
        />
        <div class="auth-visual__scrim" aria-hidden="true"></div>
        <div class="auth-visual__top">
          <div class="auth-badge">NORTE BOUND · Curator Registry</div>
          <div class="auth-badge">Province-Wide Registry</div>
        </div>
        <div class="auth-visual__bottom">
          <p class="auth-visual__eyebrow">Zero-Hallucination Tourism Governance</p>
          <h2 class="auth-visual__headline">Field-verified Ilocos Norte destinations in one source of truth.</h2>
          <p class="auth-visual__copy">
            Curators audit entrance fees, operating hours, road conditions, and LGU dispersal balance before places enter traveler itineraries.
          </p>
          <p class="auth-visual__credit">Cape Bojeador Lighthouse · Burgos, Ilocos Norte</p>
        </div>
      </aside>

      <main class="auth-pane">
        <div class="auth-card">
          <div class="auth-card__brand">
            <div class="brand-mark" aria-hidden="true">NB</div>
            <div>
              <div style="font-weight:700;font-size:15px;letter-spacing:-0.02em;">NORTE BOUND</div>
              <div style="font-size:12px;color:var(--forest-muted);">Curator Admin Portal</div>
            </div>
          </div>

          <h1 class="auth-card__title">Sign in to Curate</h1>
          <p class="auth-card__subtitle">Administrator role required to verify or edit province records.</p>

          <div id="login-error-slot"></div>

          <form id="login-form" class="auth-form" novalidate>
            <div class="field">
              <label for="login-email" class="field-label">Curator Email</label>
              <input
                type="email"
                id="login-email"
                name="email"
                class="input"
                autocomplete="email"
                placeholder="curator@nortebound.ph"
                required
              />
            </div>

            <div class="field">
              <label for="login-password" class="field-label">Password</label>
              <div class="password-wrap">
                <input
                  type="password"
                  id="login-password"
                  name="password"
                  class="input"
                  autocomplete="current-password"
                  placeholder="Enter password"
                  required
                />
                <button
                  type="button"
                  id="toggle-password-btn"
                  class="password-toggle"
                  aria-label="Show password"
                >Show</button>
              </div>
            </div>

            <button type="submit" id="login-submit-btn" class="btn btn-primary btn-block">
              Sign In as Curator
            </button>
          </form>

          <div class="auth-footer-note">
            <span>API: <code class="num">${escapeHtml(API_BASE)}</code></span>
            <span id="login-health-label"></span>
          </div>
        </div>
      </main>
    </div>
  `;

  updateLoginError();

  const toggleBtn = document.getElementById('toggle-password-btn');
  const pwInput = document.getElementById('login-password');
  toggleBtn?.addEventListener('click', () => {
    const isHidden = pwInput.type === 'password';
    pwInput.type = isHidden ? 'text' : 'password';
    toggleBtn.textContent = isHidden ? 'Hide' : 'Show';
    toggleBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
  });

  const form = document.getElementById('login-form');
  form?.addEventListener('submit', handleLogin);
}

function updateLoginError() {
  const slot = document.getElementById('login-error-slot');
  if (!slot) return;
  if (!state.loginError) {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML = `
    <div class="alert alert-danger" role="alert" style="margin-bottom:16px;">
      <span>${escapeHtml(state.loginError)}</span>
    </div>
  `;
}

async function handleLogin(event) {
  event.preventDefault();
  if (state.loginLoading) return;

  const email = document.getElementById('login-email')?.value.trim() || '';
  const password = document.getElementById('login-password')?.value || '';

  if (!email || !password) {
    state.loginError = 'Enter both your curator email and password.';
    updateLoginError();
    return;
  }

  state.loginLoading = true;
  state.loginError = null;
  updateLoginError();

  const submitBtn = document.getElementById('login-submit-btn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';
  }

  try {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const user = res?.data?.user || res?.user;
    const token = res?.data?.token || res?.token;

    if (!token || !user) {
      throw new Error('Unexpected authentication response from server.');
    }

    if (user.role !== 'admin') {
      throw new Error('Access denied: Administrator privileges are required for Curator Portal.');
    }

    saveSession(token, user);
    renderApp();
    await bootstrapDashboard();
  } catch (err) {
    state.loginError = err.message || 'Sign in failed.';
    updateLoginError();
  } finally {
    state.loginLoading = false;
    const btn = document.getElementById('login-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Sign In as Curator';
    }
  }
}

function mountDashboardShell() {
  const app = document.getElementById('app');
  const email = state.user?.email || 'curator@nortebound.ph';

  app.innerHTML = `
    <header class="topbar">
      <div class="topbar__inner">
        <div class="topbar__brand">
          <div class="brand-mark" aria-hidden="true">NB</div>
          <div>
            <h1 class="topbar__title">NORTE BOUND</h1>
            <p class="topbar__subtitle">Curator Admin Portal · Ilocos Norte</p>
          </div>
        </div>
        <div class="topbar__actions">
          <div id="api-health-pill" class="topbar-chip"></div>
          <div class="topbar-chip topbar-chip--email">Curator: ${escapeHtml(email)}</div>
          <button type="button" id="signout-btn" class="topbar-signout">Sign Out</button>
        </div>
      </div>
    </header>

    <main class="main-wrap">
      <section class="page-header">
        <div>
          <h2 class="page-header__title">Destination Registry</h2>
          <p class="page-header__subtitle">
            Verify coordinates, entrance fees, schedules, and Hidden Gem dispersal coverage before places reach travelers.
          </p>
        </div>
        <div class="page-header__actions">
          <button type="button" id="refresh-btn" class="btn btn-secondary">Refresh</button>
          <button type="button" id="add-dest-btn" class="btn btn-primary">+ Add Destination</button>
        </div>
      </section>

      <section id="kpi-strip" class="kpi-grid" aria-label="Registry summary"></section>

      <section class="toolbar-card" aria-label="Destination filters">
        <div class="toolbar-row">
          <div class="toolbar-filters">
            <div class="search-box">
              <svg class="search-box__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <label for="filter-search" class="sr-only">Search destinations</label>
              <input
                type="search"
                id="filter-search"
                class="input"
                placeholder="Search name, LGU, address, or tag…"
                value="${escapeHtml(state.filter.search)}"
              />
              <button
                type="button"
                id="clear-search-btn"
                class="search-box__clear"
                aria-label="Clear search"
                hidden
              >✕</button>
            </div>

            <div>
              <label for="filter-cluster" class="sr-only">Filter by cluster</label>
              <select id="filter-cluster" class="select">
                <option value="">All Clusters</option>
              </select>
            </div>

            <div>
              <label for="filter-lgu" class="sr-only">Filter by LGU</label>
              <select id="filter-lgu" class="select">
                <option value="">All LGUs</option>
              </select>
            </div>

            <div>
              <label for="filter-category" class="sr-only">Filter by category</label>
              <select id="filter-category" class="select">
                <option value="">All Categories</option>
              </select>
            </div>

            <div>
              <label for="filter-status" class="sr-only">Filter by verification status</label>
              <select id="filter-status" class="select">
                <option value="">All Verification</option>
                <option value="verified">Verified</option>
                <option value="needs_field_verification">Needs Field Check</option>
              </select>
            </div>
          </div>

          <div class="segmented" role="group" aria-label="Display layout">
            <button
              type="button"
              id="view-table-btn"
              class="segmented__btn${state.viewMode === 'table' ? ' is-active' : ''}"
              aria-pressed="${state.viewMode === 'table'}"
            >Table</button>
            <button
              type="button"
              id="view-grid-btn"
              class="segmented__btn${state.viewMode === 'grid' ? ' is-active' : ''}"
              aria-pressed="${state.viewMode === 'grid'}"
            >Photo Grid</button>
            <button
              type="button"
              id="view-map-btn"
              class="segmented__btn${state.viewMode === 'map' ? ' is-active' : ''}"
              aria-pressed="${state.viewMode === 'map'}"
            >Map Pin Studio</button>
          </div>
        </div>

        <div class="toolbar-meta">
          <div class="toolbar-meta__left">
            <span id="filter-count-label" class="num">Loading destinations…</span>
            <button type="button" id="clear-filters-btn" class="btn btn-ghost btn-sm" hidden>Clear filters</button>
          </div>
          <span class="num">Source of truth: Supabase PostgreSQL</span>
        </div>
      </section>

      <section id="catalog-region" aria-live="polite"></section>
    </main>

    <div id="modal-root"></div>
  `;

  updateHealthBadge();

  document.getElementById('signout-btn')?.addEventListener('click', () => {
    clearSession();
    renderApp();
  });

  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    loadDestinations();
  });

  document.getElementById('add-dest-btn')?.addEventListener('click', () => {
    openCreateModal();
  });

  const searchInput = document.getElementById('filter-search');
  const clearSearchBtn = document.getElementById('clear-search-btn');
  searchInput?.addEventListener('input', (e) => {
    state.filter.search = e.target.value;
    if (clearSearchBtn) {
      clearSearchBtn.hidden = !state.filter.search;
    }
    renderKpiAndCatalog();
  });

  clearSearchBtn?.addEventListener('click', () => {
    state.filter.search = '';
    if (searchInput) searchInput.value = '';
    clearSearchBtn.hidden = true;
    searchInput?.focus();
    renderKpiAndCatalog();
  });

  document.getElementById('filter-cluster')?.addEventListener('change', (e) => {
    state.filter.cluster = e.target.value;
    if (state.filter.lgu) {
      const selectedLgu = state.lgus.find((l) => l.code === state.filter.lgu);
      if (state.filter.cluster && selectedLgu && selectedLgu.cluster !== state.filter.cluster) {
        state.filter.lgu = '';
        const lguSelect = document.getElementById('filter-lgu');
        if (lguSelect) lguSelect.value = '';
      }
    }
    populateFilterDropdowns();
    renderKpiAndCatalog();
  });

  document.getElementById('filter-lgu')?.addEventListener('change', (e) => {
    state.filter.lgu = e.target.value;
    renderKpiAndCatalog();
  });

  document.getElementById('filter-category')?.addEventListener('change', (e) => {
    state.filter.category = e.target.value;
    renderKpiAndCatalog();
  });

  document.getElementById('filter-status')?.addEventListener('change', (e) => {
    state.filter.status = e.target.value;
    renderKpiAndCatalog();
  });

  document.getElementById('clear-filters-btn')?.addEventListener('click', () => {
    clearAllFilters();
  });

  const tableBtn = document.getElementById('view-table-btn');
  const gridBtn = document.getElementById('view-grid-btn');
  const mapBtn = document.getElementById('view-map-btn');
  tableBtn?.addEventListener('click', () => setViewMode('table'));
  gridBtn?.addEventListener('click', () => setViewMode('grid'));
  mapBtn?.addEventListener('click', () => setViewMode('map'));

  document.getElementById('catalog-region')?.addEventListener('click', handleCatalogAction);
}

function clearAllFilters() {
  state.filter = { search: '', cluster: '', lgu: '', category: '', status: '' };
  const ids = [
    ['filter-search', ''],
    ['filter-cluster', ''],
    ['filter-lgu', ''],
    ['filter-category', ''],
    ['filter-status', ''],
  ];
  for (const [id, val] of ids) {
    const el = document.getElementById(id);
    if (el) el.value = val;
  }
  const clearSearchBtn = document.getElementById('clear-search-btn');
  if (clearSearchBtn) clearSearchBtn.hidden = true;
  populateFilterDropdowns();
  renderKpiAndCatalog();
}

function setViewMode(mode) {
  if (state.viewMode === 'map' && mode !== 'map') {
    destroyMapStudioInstance();
  }
  state.viewMode = mode;
  localStorage.setItem('nb_admin_view', mode);
  const tableBtn = document.getElementById('view-table-btn');
  const gridBtn = document.getElementById('view-grid-btn');
  const mapBtn = document.getElementById('view-map-btn');
  if (tableBtn) {
    tableBtn.classList.toggle('is-active', mode === 'table');
    tableBtn.setAttribute('aria-pressed', String(mode === 'table'));
  }
  if (gridBtn) {
    gridBtn.classList.toggle('is-active', mode === 'grid');
    gridBtn.setAttribute('aria-pressed', String(mode === 'grid'));
  }
  if (mapBtn) {
    mapBtn.classList.toggle('is-active', mode === 'map');
    mapBtn.setAttribute('aria-pressed', String(mode === 'map'));
  }
  renderKpiAndCatalog();
}

function populateFilterDropdowns() {
  const clusterEl = document.getElementById('filter-cluster');
  const lguEl = document.getElementById('filter-lgu');
  const catEl = document.getElementById('filter-category');

  if (clusterEl) {
    const opts = state.clusters
      .map(
        (c) =>
          `<option value="${escapeHtml(c.cluster)}"${state.filter.cluster === c.cluster ? ' selected' : ''}>${escapeHtml(c.label)} (${c.total})</option>`,
      )
      .join('');
    clusterEl.innerHTML = `<option value="">All Clusters (${state.clusters.length || 4})</option>${opts}`;
  }

  if (lguEl) {
    const visibleLgus = state.filter.cluster
      ? state.lgus.filter((l) => l.cluster === state.filter.cluster)
      : state.lgus;
    const opts = visibleLgus
      .map(
        (l) =>
          `<option value="${escapeHtml(l.code)}"${state.filter.lgu === l.code ? ' selected' : ''}>${escapeHtml(l.name)} (${escapeHtml(l.type)})</option>`,
      )
      .join('');
    lguEl.innerHTML = `<option value="">All ${visibleLgus.length} LGUs</option>${opts}`;
  }

  if (catEl) {
    const opts = state.categories
      .map(
        (c) =>
          `<option value="${escapeHtml(c.code)}"${state.filter.category === c.code ? ' selected' : ''}>${escapeHtml(c.name)}</option>`,
      )
      .join('');
    catEl.innerHTML = `<option value="">All Categories</option>${opts}`;
  }
}

function renderKpiAndCatalog() {
  renderKpiStrip();
  renderCatalog();
}

function renderKpiStrip() {
  const container = document.getElementById('kpi-strip');
  if (!container) return;

  const total = state.destinations.length;
  const verified = state.destinations.filter((d) => d.verification?.status === 'verified').length;
  const pending = total - verified;
  const hiddenGems = state.destinations.filter(
    (d) => d.popularityTier === 'hidden_gem' || d.isCommunityBased,
  ).length;
  const hiddenPct = total > 0 ? Math.round((hiddenGems / total) * 100) : 0;
  const verifiedPct = total > 0 ? Math.round((verified / total) * 100) : 0;
  const coveredLgus = new Set(state.destinations.map((d) => d.lgu?.code).filter(Boolean)).size;
  const lguDenom = state.lguTotal || state.lgus.length || 22;

  container.innerHTML = `
    <article class="kpi-card">
      <p class="kpi-card__label">Total Places</p>
      <p class="kpi-card__value num">${total}</p>
      <p class="kpi-card__meta">Across ${escapeHtml(state.clusters.length || 4)} provincial clusters</p>
    </article>

    <article class="kpi-card">
      <p class="kpi-card__label">Verified</p>
      <p class="kpi-card__value kpi-card__value--verified num">${verified}</p>
      <p class="kpi-card__meta num">${verifiedPct}% field-confirmed</p>
    </article>

    <article class="kpi-card">
      <p class="kpi-card__label">Pending Check</p>
      <p class="kpi-card__value num">${pending}</p>
      <p class="kpi-card__meta">${pending === 0 ? 'All entries audited' : 'Awaiting curator verification'}</p>
    </article>

    <article class="kpi-card">
      <p class="kpi-card__label">Hidden Gem Dispersal</p>
      <p class="kpi-card__value kpi-card__value--accent num">${hiddenPct}%</p>
      <p class="kpi-card__meta num">${hiddenGems} off-center places · target &ge;30%</p>
    </article>

    <article class="kpi-card">
      <p class="kpi-card__label">LGUs Covered</p>
      <p class="kpi-card__value num">${coveredLgus} / ${lguDenom}</p>
      <p class="kpi-card__meta">Province-wide representation</p>
    </article>
  `;
}

function renderThumbHtml(d) {
  const initials = escapeHtml(getInitials(d.name));
  if (!d.imageUrl) {
    return `<div class="thumb">${initials}</div>`;
  }
  return `
    <div class="thumb">
      <img
        src="${escapeHtml(d.imageUrl)}"
        alt="${escapeHtml(d.name)}"
        loading="lazy"
        onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
      />
      <span style="display:none;align-items:center;justify-content:center;width:100%;height:100%;">${initials}</span>
    </div>
  `;
}

function renderTierPill(tier) {
  const label = POPULARITY_TIER_LABELS[tier] || 'Moderate';
  const cls = tier === 'hidden_gem' ? 'pill pill-gem' : 'pill pill-forest';
  return `<span class="${cls}">${escapeHtml(label)}</span>`;
}

function renderStatusToggleButton(d) {
  const isVerified = d.verification?.status === 'verified';
  const isBusy = state.pendingStatusIds.has(d.id);
  return `
    <button
      type="button"
      class="pill status-toggle ${isVerified ? 'pill-verified' : 'pill-pending'}"
      data-action="toggle-status"
      data-id="${d.id}"
      ${isBusy ? 'disabled' : ''}
      title="Click to toggle verification status"
    >
      ${isBusy ? 'Updating…' : isVerified ? '✓ Verified' : 'Needs Check'}
    </button>
  `;
}

function renderCatalog() {
  const region = document.getElementById('catalog-region');
  const countLabel = document.getElementById('filter-count-label');
  const clearBtn = document.getElementById('clear-filters-btn');
  if (!region) return;

  const hasActiveFilter = Boolean(
    state.filter.search.trim()
      || state.filter.cluster
      || state.filter.lgu
      || state.filter.category
      || state.filter.status,
  );

  if (clearBtn) {
    clearBtn.hidden = !hasActiveFilter;
  }

  if (state.loading && state.destinations.length === 0) {
    if (countLabel) countLabel.textContent = 'Loading destinations…';
    region.innerHTML = `
      <div class="empty-state">
        <p class="empty-state__title">Loading Ilocos Norte registry…</p>
        <p class="empty-state__copy">Fetching verified destinations, LGUs, and taxonomy metadata.</p>
      </div>
    `;
    return;
  }

  const filtered = getFilteredDestinations();
  if (countLabel) {
    countLabel.textContent = `Showing ${filtered.length} of ${state.destinations.length} places`;
  }

  if (filtered.length === 0) {
    region.innerHTML = `
      <div class="empty-state">
        <p class="empty-state__title">No places match the current filters</p>
        <p class="empty-state__copy">Adjust your search term, LGU, category, or verification filter to view entries.</p>
        ${hasActiveFilter ? '<button type="button" class="btn btn-secondary btn-sm" data-action="clear-filters">Reset all filters</button>' : ''}
      </div>
    `;
    return;
  }

  if (state.viewMode === 'map') {
    renderMapStudio(filtered);
    return;
  }

  destroyMapStudioInstance();

  if (state.viewMode === 'grid') {
    region.innerHTML = `<div class="photo-grid">${filtered.map(renderPhotoCard).join('')}</div>`;
    return;
  }

  region.innerHTML = `
    <div class="surface-card">
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Place</th>
              <th>LGU &amp; Cluster</th>
              <th>Category</th>
              <th>Tier &amp; Fee</th>
              <th>Verification</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(renderTableRow).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderTableRow(d) {
  const lguName = d.lgu?.name || d.lgu?.code || '—';
  const clusterName = humanizeCluster(d.lgu?.cluster);
  const categoryName = d.category?.name || d.category?.code || '—';
  const feeText = d.pricing?.isFree
    ? 'Free entry'
    : `${formatPhp(d.pricing?.entranceFeeAdult)} adult`;
  const lastVerified = d.verification?.lastVerifiedDate
    ? `Verified ${escapeHtml(d.verification.lastVerifiedDate)}`
    : 'No audit date';

  return `
    <tr>
      <td>
        <div class="place-cell">
          ${renderThumbHtml(d)}
          <div>
            <div class="place-cell__name">${escapeHtml(d.name)}</div>
            <div class="place-cell__sub" title="${escapeHtml(d.address)}">${escapeHtml(d.slug)} · ${escapeHtml(d.address)}</div>
          </div>
        </div>
      </td>
      <td>
        <div class="lgu-cell__name">${escapeHtml(lguName)}</div>
        <div class="lgu-cell__cluster">${escapeHtml(clusterName)}</div>
      </td>
      <td>
        <span class="pill pill-sky">${escapeHtml(categoryName)}</span>
      </td>
      <td>
        <div class="tier-stack">
          ${renderTierPill(d.popularityTier)}
          <span class="fee-text num">${escapeHtml(feeText)}</span>
        </div>
      </td>
      <td>
        <div class="status-stack">
          ${renderStatusToggleButton(d)}
          <span class="verified-meta num">${lastVerified}</span>
        </div>
      </td>
      <td style="text-align:right;">
        <div class="row-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="pin-map" data-id="${d.id}" title="Pin exact location on map">Pin</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${d.id}" data-slug="${escapeHtml(d.slug)}">Edit</button>
          <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete" data-id="${d.id}">Delete</button>
        </div>
      </td>
    </tr>
  `;
}

function renderPhotoCard(d) {
  const lguName = d.lgu?.name || d.lgu?.code || '—';
  const categoryName = d.category?.name || d.category?.code || '—';
  const feeText = d.pricing?.isFree ? 'Free' : formatPhp(d.pricing?.entranceFeeAdult);
  const initials = escapeHtml(getInitials(d.name));

  return `
    <article class="dest-card">
      <div class="dest-card__media">
        ${
          d.imageUrl
            ? `
              <img
                src="${escapeHtml(d.imageUrl)}"
                alt="${escapeHtml(d.name)}"
                loading="lazy"
                onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
              />
              <div class="dest-card__fallback" style="display:none;">${initials}</div>
            `
            : `<div class="dest-card__fallback">${initials}</div>`
        }
      </div>
      <div class="dest-card__body">
        <div class="dest-card__pills">
          <span class="pill pill-sky">${escapeHtml(categoryName)}</span>
          ${renderTierPill(d.popularityTier)}
        </div>
        <h3 class="dest-card__title">${escapeHtml(d.name)}</h3>
        <p class="dest-card__meta">${escapeHtml(lguName)} · <span class="num">${escapeHtml(feeText)}</span></p>
        <div class="dest-card__footer">
          ${renderStatusToggleButton(d)}
          <div class="row-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${d.id}" data-slug="${escapeHtml(d.slug)}">Edit</button>
            <button type="button" class="btn btn-danger-soft btn-sm" data-action="delete" data-id="${d.id}">Delete</button>
          </div>
        </div>
      </div>
    </article>
  `;
}

async function handleCatalogAction(event) {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  if (action === 'clear-filters') {
    clearAllFilters();
    return;
  }

  const id = Number(btn.dataset.id);
  const dest = state.destinations.find((item) => item.id === id);
  if (!dest) return;

  if (action === 'toggle-status') {
    await toggleVerificationStatus(dest);
    return;
  }

  if (action === 'edit') {
    await openEditModal(dest, btn);
    return;
  }

  if (action === 'pin-map') {
    state.mapSelectedId = dest.id;
    state.mapDraft = null;
    setViewMode('map');
    return;
  }

  if (action === 'delete') {
    openDeleteModal(dest);
  }
}

async function toggleVerificationStatus(dest) {
  const currentStatus = dest.verification?.status;
  const nextStatus = currentStatus === 'verified'
    ? 'needs_field_verification'
    : 'verified';

  state.pendingStatusIds.add(dest.id);
  renderCatalog();

  try {
    const res = await apiRequest(`/admin/destinations/${dest.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status: nextStatus }),
    });

    const updated = res?.data;
    if (updated) {
      const idx = state.destinations.findIndex((item) => item.id === dest.id);
      if (idx !== -1) {
        state.destinations[idx] = {
          ...state.destinations[idx],
          verification: updated.verification || {
            ...state.destinations[idx].verification,
            status: nextStatus,
          },
        };
      }
    }
    showToast(
      nextStatus === 'verified'
        ? `Marked "${dest.name}" as verified.`
        : `Flagged "${dest.name}" for field check.`,
    );
  } catch (err) {
    showToast(err.message || 'Unable to update verification status.', 'error');
  } finally {
    state.pendingStatusIds.delete(dest.id);
    renderKpiAndCatalog();
  }
}

function buildDefaultHours(existingSlots = []) {
  const byDay = new Map();
  for (const slot of existingSlots || []) {
    const day = Number(slot.dayOfWeek ?? slot.day_of_week);
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      byDay.set(day, slot);
    }
  }

  return DAY_NAMES.map((_, dayOfWeek) => {
    const found = byDay.get(dayOfWeek);
    if (found) {
      const is24 = Boolean(found.is24Hours ?? found.is_24_hours);
      const closed = Boolean(found.temporarilyClosed ?? found.temporarily_closed);
      return {
        day_of_week: dayOfWeek,
        opening_time: is24 || closed ? '' : (found.openingTime ?? found.opening_time ?? '08:00') || '08:00',
        closing_time: is24 || closed ? '' : (found.closingTime ?? found.closing_time ?? '17:00') || '17:00',
        is_24_hours: is24,
        temporarily_closed: closed,
      };
    }

    return {
      day_of_week: dayOfWeek,
      opening_time: '08:00',
      closing_time: '17:00',
      is_24_hours: false,
      temporarily_closed: false,
    };
  });
}

function openCreateModal(prefill = {}) {
  const defaultLgu = state.lgus[0]?.code || 'laoag-city';
  const defaultCategory = state.categories[0]?.code || 'heritage';

  state.modal = {
    mode: 'create',
    destinationId: null,
    slugTouched: false,
    saving: false,
    error: null,
    form: {
      name: '',
      slug: '',
      lgu_code: defaultLgu,
      category_code: defaultCategory,
      entity_type: 'attraction',
      popularity_tier: 'moderate',
      verification_status: 'verified',
      road_condition: 'paved_all_weather',
      highway_accessible: true,
      image_url: '',
      description: '',
      historical_background: '',
      address: prefill.address || '',
      latitude: Number.isFinite(Number(prefill.latitude)) ? Number(prefill.latitude) : 18.1987,
      longitude: Number.isFinite(Number(prefill.longitude)) ? Number(prefill.longitude) : 120.5936,
      source_name: '',
      source_type: 'lgu_official',
      pricing: {
        is_free: true,
        entrance_fee_adult: 0,
        entrance_fee_concession: 0,
        mandatory_activity_fee: 0,
        parking_fee: 0,
        estimated_meal_min: 0,
        estimated_meal_max: 0,
      },
      tags: [],
      operatingHours: buildDefaultHours(),
    },
  };
  renderDestinationModal();
}

async function openEditModal(summaryDest, triggerBtn) {
  const originalText = triggerBtn?.textContent;
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = 'Loading…';
  }

  let detail = summaryDest;
  try {
    const res = await apiRequest(`/destinations/${encodeURIComponent(summaryDest.slug)}`);
    if (res?.data) {
      detail = res.data;
    }
  } catch (err) {
    showToast(`Loaded summary only (${err.message}).`, 'error');
  } finally {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = originalText || 'Edit';
    }
  }

  const p = detail.pricing || {};
  state.modal = {
    mode: 'edit',
    destinationId: detail.id,
    slugTouched: true,
    saving: false,
    error: null,
    form: {
      name: detail.name || '',
      slug: detail.slug || '',
      lgu_code: detail.lgu?.code || '',
      category_code: detail.category?.code || '',
      entity_type: detail.entityType || 'attraction',
      popularity_tier: detail.popularityTier || 'moderate',
      verification_status: detail.verification?.status || 'needs_field_verification',
      road_condition: detail.roadCondition || 'paved_all_weather',
      highway_accessible: Boolean(detail.highwayAccessible),
      image_url: detail.imageUrl || '',
      description: detail.description || '',
      historical_background: detail.historicalBackground || '',
      address: detail.address || '',
      latitude: detail.coordinates?.latitude ?? 18.1987,
      longitude: detail.coordinates?.longitude ?? 120.5936,
      source_name: detail.verification?.sourceName || '',
      source_type: detail.verification?.sourceType || '',
      pricing: {
        is_free: Boolean(p.isFree),
        entrance_fee_adult: Number(p.entranceFeeAdult || 0),
        entrance_fee_concession: Number(p.entranceFeeConcession || 0),
        mandatory_activity_fee: Number(p.mandatoryActivityFee || 0),
        parking_fee: Number(p.parkingFee || 0),
        estimated_meal_min: Number(p.estimatedMealMin || 0),
        estimated_meal_max: Number(p.estimatedMealMax || 0),
      },
      tags: Array.isArray(detail.tags) ? detail.tags.map((t) => t.slug).filter(Boolean) : [],
      operatingHours: buildDefaultHours(detail.operatingHours),
    },
  };

  renderDestinationModal();
}

function closeModal() {
  state.modal = null;
  state.deleteModal = null;
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

function renderLguOptionsHtml(selectedCode) {
  if (state.clusters.length === 0) {
    return state.lgus
      .map(
        (l) =>
          `<option value="${escapeHtml(l.code)}"${l.code === selectedCode ? ' selected' : ''}>${escapeHtml(l.name)}</option>`,
      )
      .join('');
  }

  return state.clusters
    .map((group) => {
      const options = (group.lgus || [])
        .map(
          (l) =>
            `<option value="${escapeHtml(l.code)}"${l.code === selectedCode ? ' selected' : ''}>${escapeHtml(l.name)} (${escapeHtml(l.type)})</option>`,
        )
        .join('');
      return `<optgroup label="${escapeHtml(group.label)}">${options}</optgroup>`;
    })
    .join('');
}

function renderOptionList(optionsMap, selected) {
  return Object.entries(optionsMap)
    .map(
      ([value, label]) =>
        `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`,
    )
    .join('');
}

function renderHoursRowsHtml(hours) {
  return hours
    .map((slot) => {
      const disabledTimes = slot.is_24_hours || slot.temporarily_closed;
      return `
        <div class="hours-row" data-day="${slot.day_of_week}">
          <span class="hours-day">${DAY_NAMES[slot.day_of_week]}</span>
          <input
            type="time"
            class="input num"
            data-hour-field="opening_time"
            data-day="${slot.day_of_week}"
            value="${escapeHtml(slot.opening_time || '08:00')}"
            ${disabledTimes ? 'disabled' : ''}
            aria-label="${DAY_NAMES[slot.day_of_week]} opening time"
          />
          <input
            type="time"
            class="input num"
            data-hour-field="closing_time"
            data-day="${slot.day_of_week}"
            value="${escapeHtml(slot.closing_time || '17:00')}"
            ${disabledTimes ? 'disabled' : ''}
            aria-label="${DAY_NAMES[slot.day_of_week]} closing time"
          />
          <label class="check-row" style="font-size:12px;">
            <input
              type="checkbox"
              data-hour-field="is_24_hours"
              data-day="${slot.day_of_week}"
              ${slot.is_24_hours ? 'checked' : ''}
            />
            <span>24h</span>
          </label>
          <label class="check-row" style="font-size:12px;">
            <input
              type="checkbox"
              data-hour-field="temporarily_closed"
              data-day="${slot.day_of_week}"
              ${slot.temporarily_closed ? 'checked' : ''}
            />
            <span>Closed</span>
          </label>
        </div>
      `;
    })
    .join('');
}

function renderDestinationModal() {
  const root = document.getElementById('modal-root');
  if (!root || !state.modal) return;

  const { mode, form, saving, error } = state.modal;
  const isEdit = mode === 'edit';
  const selectedTags = new Set(form.tags);

  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div
        class="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dest-modal-title"
      >
        <div class="modal-header">
          <div>
            <h2 id="dest-modal-title" class="modal-title">${isEdit ? 'Edit Destination' : 'Add Destination'}</h2>
            <p class="modal-subtitle">
              ${isEdit ? `Record #${state.modal.destinationId} · ${escapeHtml(form.slug)}` : 'All entries require valid Ilocos Norte coordinates and grounded metadata.'}
            </p>
          </div>
          <button type="button" id="modal-close-btn" class="modal-close" aria-label="Close modal">✕</button>
        </div>

        <form id="destination-form" class="modal-form" novalidate>
          <div class="modal-body">
            ${
              error
                ? `<div class="alert alert-danger" role="alert"><span>${escapeHtml(error)}</span></div>`
                : ''
            }

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Identity &amp; Photo</h3>
              </div>

              <div class="grid-2">
                <div class="field">
                  <label for="f-name" class="field-label">Destination Name *</label>
                  <input type="text" id="f-name" name="name" class="input" required maxlength="200" value="${escapeHtml(form.name)}" />
                </div>
                <div class="field">
                  <label for="f-slug" class="field-label">URL Slug *</label>
                  <input
                    type="text"
                    id="f-slug"
                    name="slug"
                    class="input num"
                    required
                    maxlength="191"
                    pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                    placeholder="e.g. paoay-sand-dunes"
                    value="${escapeHtml(form.slug)}"
                  />
                </div>
              </div>

              <div class="photo-input-row">
                <div class="field">
                  <label for="f-image-url" class="field-label">Photo URL (Google Drive link / HTTPS / Local Upload)</label>
                  <input
                    type="text"
                    id="f-image-url"
                    name="image_url"
                    class="input"
                    maxlength="1000"
                    placeholder="Paste Google Drive share link or HTTPS image URL…"
                    value="${escapeHtml(form.image_url)}"
                  />
                  <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;">
                    <input type="file" id="f-photo-file" accept="image/png,image/jpeg,image/webp" hidden />
                    <button type="button" id="f-photo-upload-btn" class="btn btn-secondary btn-sm">Upload Local Photo</button>
                    <span class="field-hint" style="margin:0;">Google Drive links (set to &ldquo;Anyone with link&rdquo;) auto-convert for the mobile app.</span>
                  </div>
                </div>
                <div id="photo-preview-box" class="photo-preview">
                  ${
                    form.image_url
                      ? `<img src="${escapeHtml(form.image_url)}" alt="Preview" onerror="this.parentElement.textContent='Invalid URL';" />`
                      : 'No photo'
                  }
                </div>
              </div>
            </div>

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Taxonomy &amp; Road Access</h3>
              </div>

              <div class="grid-3">
                <div class="field">
                  <label for="f-lgu" class="field-label">LGU *</label>
                  <select id="f-lgu" name="lgu_code" class="select" required>
                    ${renderLguOptionsHtml(form.lgu_code)}
                  </select>
                </div>
                <div class="field">
                  <label for="f-category" class="field-label">Category *</label>
                  <select id="f-category" name="category_code" class="select" required>
                    ${state.categories
                      .map(
                        (c) =>
                          `<option value="${escapeHtml(c.code)}"${c.code === form.category_code ? ' selected' : ''}>${escapeHtml(c.name)}</option>`,
                      )
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="f-entity-type" class="field-label">Entity Type *</label>
                  <select id="f-entity-type" name="entity_type" class="select" required>
                    ${renderOptionList(ENTITY_TYPE_LABELS, form.entity_type)}
                  </select>
                </div>
              </div>

              <div class="grid-3">
                <div class="field">
                  <label for="f-tier" class="field-label">Popularity Tier *</label>
                  <select id="f-tier" name="popularity_tier" class="select" required>
                    ${renderOptionList(POPULARITY_TIER_LABELS, form.popularity_tier)}
                  </select>
                </div>
                <div class="field">
                  <label for="f-road" class="field-label">Road Condition *</label>
                  <select id="f-road" name="road_condition" class="select" required>
                    ${renderOptionList(ROAD_CONDITION_LABELS, form.road_condition)}
                  </select>
                </div>
                <div class="field" style="justify-content:flex-end;padding-bottom:6px;">
                  <label class="check-row">
                    <input type="checkbox" name="highway_accessible" ${form.highway_accessible ? 'checked' : ''} />
                    <span>Highway Accessible</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Description &amp; Coordinates</h3>
              </div>

              <div class="field">
                <label for="f-description" class="field-label">Traveler Description *</label>
                <textarea id="f-description" name="description" class="textarea" required maxlength="10000">${escapeHtml(form.description)}</textarea>
              </div>

              <div class="field">
                <label for="f-history" class="field-label">Historical / Cultural Context</label>
                <textarea id="f-history" name="historical_background" class="textarea" rows="2" maxlength="10000">${escapeHtml(form.historical_background)}</textarea>
              </div>

              <div class="grid-3">
                <div class="field">
                  <label for="f-address" class="field-label">Street / Barangay Address *</label>
                  <input type="text" id="f-address" name="address" class="input" required maxlength="255" value="${escapeHtml(form.address)}" />
                </div>
                <div class="field">
                  <label for="f-lat" class="field-label">Latitude (17.80 – 18.68) *</label>
                  <input type="number" id="f-lat" name="latitude" class="input num" step="any" min="17.8" max="18.68" required value="${escapeHtml(form.latitude)}" />
                </div>
                <div class="field">
                  <label for="f-lng" class="field-label">Longitude (120.40 – 121.05) *</label>
                  <input type="number" id="f-lng" name="longitude" class="input num" step="any" min="120.4" max="121.05" required value="${escapeHtml(form.longitude)}" />
                </div>
              </div>
            </div>

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Verified Pricing (PHP)</h3>
                <label class="check-row">
                  <input type="checkbox" name="is_free" ${form.pricing.is_free ? 'checked' : ''} />
                  <span>Free Admission</span>
                </label>
              </div>

              <div class="grid-3">
                <div class="field">
                  <label for="f-fee-adult" class="field-label">Adult Entrance (₱)</label>
                  <input type="number" id="f-fee-adult" name="entrance_fee_adult" class="input num" step="0.01" min="0" value="${escapeHtml(form.pricing.entrance_fee_adult)}" />
                </div>
                <div class="field">
                  <label for="f-fee-concession" class="field-label">Student / Senior (₱)</label>
                  <input type="number" id="f-fee-concession" name="entrance_fee_concession" class="input num" step="0.01" min="0" value="${escapeHtml(form.pricing.entrance_fee_concession)}" />
                </div>
                <div class="field">
                  <label for="f-fee-activity" class="field-label">Mandatory Activity Fee (₱)</label>
                  <input type="number" id="f-fee-activity" name="mandatory_activity_fee" class="input num" step="0.01" min="0" value="${escapeHtml(form.pricing.mandatory_activity_fee)}" />
                </div>
                <div class="field">
                  <label for="f-fee-parking" class="field-label">Parking Fee (₱)</label>
                  <input type="number" id="f-fee-parking" name="parking_fee" class="input num" step="0.01" min="0" value="${escapeHtml(form.pricing.parking_fee)}" />
                </div>
                <div class="field">
                  <label for="f-meal-min" class="field-label">Estimated Meal Min (₱)</label>
                  <input type="number" id="f-meal-min" name="estimated_meal_min" class="input num" step="0.01" min="0" value="${escapeHtml(form.pricing.estimated_meal_min)}" />
                </div>
                <div class="field">
                  <label for="f-meal-max" class="field-label">Estimated Meal Max (₱)</label>
                  <input type="number" id="f-meal-max" name="estimated_meal_max" class="input num" step="0.01" min="0" value="${escapeHtml(form.pricing.estimated_meal_max)}" />
                </div>
              </div>
            </div>

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Verification Provenance</h3>
              </div>

              <div class="grid-3">
                <div class="field">
                  <label for="f-verif-status" class="field-label">Verification Status *</label>
                  <select id="f-verif-status" name="verification_status" class="select" required>
                    <option value="verified"${form.verification_status === 'verified' ? ' selected' : ''}>Verified</option>
                    <option value="needs_field_verification"${form.verification_status === 'needs_field_verification' ? ' selected' : ''}>Needs Field Verification</option>
                  </select>
                </div>
                <div class="field">
                  <label for="f-source-type" class="field-label">Source Type</label>
                  <select id="f-source-type" name="source_type" class="select">
                    <option value="">Unspecified</option>
                    ${renderOptionList(SOURCE_TYPE_LABELS, form.source_type)}
                  </select>
                </div>
                <div class="field">
                  <label for="f-source-name" class="field-label">Source / Office Name</label>
                  <input type="text" id="f-source-name" name="source_name" class="input" maxlength="255" placeholder="e.g. Ilocos Norte Tourism Office" value="${escapeHtml(form.source_name)}" />
                </div>
              </div>
            </div>

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Interest Tags (<span id="selected-tags-count" class="num">${selectedTags.size}</span>)</h3>
                <span class="field-hint">Used for deterministic recommendation scoring</span>
              </div>
              <div id="modal-tag-cloud" class="tag-cloud">
                ${state.interestTags
                  .map(
                    (tag) => `
                      <button
                        type="button"
                        class="tag-chip"
                        data-tag-slug="${escapeHtml(tag.slug)}"
                        aria-pressed="${selectedTags.has(tag.slug)}"
                      >${escapeHtml(tag.name)}</button>
                    `,
                  )
                  .join('')}
              </div>
            </div>

            <div class="form-section">
              <div class="form-section__head">
                <h3 class="form-section__title">Operating Hours &amp; Temporary Closures</h3>
                <div class="row-actions">
                  <button type="button" id="hours-standard-btn" class="btn btn-secondary btn-sm">08:00–17:00 Daily</button>
                  <button type="button" id="hours-close-week-btn" class="btn btn-secondary btn-sm">Toggle Closed All Week</button>
                </div>
              </div>
              <div id="modal-hours-list" class="hours-list">
                ${renderHoursRowsHtml(form.operatingHours)}
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" id="modal-cancel-btn" class="btn btn-secondary">Cancel</button>
            <button type="submit" id="modal-save-btn" class="btn btn-primary" ${saving ? 'disabled' : ''}>
              ${saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Destination'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  const nameInput = document.getElementById('f-name');
  const slugInput = document.getElementById('f-slug');
  slugInput?.addEventListener('input', () => {
    if (state.modal) state.modal.slugTouched = true;
  });
  nameInput?.addEventListener('input', () => {
    if (state.modal && !state.modal.slugTouched && slugInput) {
      slugInput.value = slugify(nameInput.value);
    }
  });

  const imageInput = document.getElementById('f-image-url');
  const previewBox = document.getElementById('photo-preview-box');
  const renderPhotoPreview = (raw) => {
    const normalized = normalizePhotoUrl(raw);
    if (imageInput && normalized !== raw.trim()) {
      imageInput.value = normalized;
      showToast('Converted Google Drive link to direct photo URL.');
    }
    if (!previewBox) return;
    if (!normalized) {
      previewBox.textContent = 'No photo';
      return;
    }
    const img = document.createElement('img');
    img.src = normalized;
    img.alt = 'Preview';
    img.addEventListener('error', () => {
      previewBox.textContent = 'Invalid URL';
    });
    previewBox.innerHTML = '';
    previewBox.appendChild(img);
  };
  imageInput?.addEventListener('input', () => renderPhotoPreview(imageInput.value));

  const fileInput = document.getElementById('f-photo-file');
  const uploadBtn = document.getElementById('f-photo-upload-btn');
  uploadBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Please choose an image 5 MB or smaller.', 'error');
      return;
    }
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Uploading…';
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const res = await apiRequest('/admin/destinations/upload-photo', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      const uploadedUrl = res?.data?.url;
      if (uploadedUrl && imageInput) {
        imageInput.value = uploadedUrl;
        renderPhotoPreview(uploadedUrl);
        showToast('Local photo uploaded. Click Save to apply.');
      }
    } catch (err) {
      showToast(err.message || 'Unable to upload local photo.', 'error');
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.textContent = 'Upload Local Photo';
      fileInput.value = '';
    }
  });

  document.getElementById('modal-tag-cloud')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-tag-slug]');
    if (!chip || !state.modal) return;
    const slug = chip.dataset.tagSlug;
    const tags = new Set(state.modal.form.tags);
    if (tags.has(slug)) {
      tags.delete(slug);
    } else {
      tags.add(slug);
    }
    state.modal.form.tags = Array.from(tags);
    chip.setAttribute('aria-pressed', String(tags.has(slug)));
    const countEl = document.getElementById('selected-tags-count');
    if (countEl) countEl.textContent = String(tags.size);
  });

  const hoursContainer = document.getElementById('modal-hours-list');
  hoursContainer?.addEventListener('change', (e) => {
    if (!state.modal) return;
    const input = e.target.closest('[data-hour-field]');
    if (!input) return;
    const day = Number(input.dataset.day);
    const field = input.dataset.hourField;
    const slot = state.modal.form.operatingHours[day];
    if (!slot) return;

    if (field === 'is_24_hours' || field === 'temporarily_closed') {
      slot[field] = input.checked;
      if (field === 'is_24_hours' && input.checked) {
        slot.temporarily_closed = false;
      }
      if (field === 'temporarily_closed' && input.checked) {
        slot.is_24_hours = false;
      }
      hoursContainer.innerHTML = renderHoursRowsHtml(state.modal.form.operatingHours);
    } else {
      slot[field] = input.value;
    }
  });

  document.getElementById('hours-standard-btn')?.addEventListener('click', () => {
    if (!state.modal || !hoursContainer) return;
    state.modal.form.operatingHours = buildDefaultHours();
    hoursContainer.innerHTML = renderHoursRowsHtml(state.modal.form.operatingHours);
  });

  document.getElementById('hours-close-week-btn')?.addEventListener('click', () => {
    if (!state.modal || !hoursContainer) return;
    const allClosed = state.modal.form.operatingHours.every((h) => h.temporarily_closed);
    state.modal.form.operatingHours = state.modal.form.operatingHours.map((h) => ({
      ...h,
      temporarily_closed: !allClosed,
      is_24_hours: false,
    }));
    hoursContainer.innerHTML = renderHoursRowsHtml(state.modal.form.operatingHours);
  });

  document.getElementById('destination-form')?.addEventListener('submit', handleSaveDestination);
  document.getElementById('f-name')?.focus();
}

async function handleSaveDestination(event) {
  event.preventDefault();
  if (!state.modal || state.modal.saving) return;

  const formEl = event.target;
  const fd = new FormData(formEl);

  const mealMin = Number(fd.get('estimated_meal_min') || 0);
  const mealMax = Number(fd.get('estimated_meal_max') || 0);
  if (mealMax < mealMin) {
    state.modal.error = 'Estimated meal max must be greater than or equal to estimated meal min.';
    renderDestinationModal();
    return;
  }

  const normalizedHours = state.modal.form.operatingHours.map((slot) => {
    if (slot.is_24_hours || slot.temporarily_closed) {
      return {
        day_of_week: slot.day_of_week,
        opening_time: null,
        closing_time: null,
        is_24_hours: Boolean(slot.is_24_hours),
        temporarily_closed: Boolean(slot.temporarily_closed),
      };
    }
    return {
      day_of_week: slot.day_of_week,
      opening_time: slot.opening_time ? slot.opening_time.slice(0, 5) : '08:00',
      closing_time: slot.closing_time ? slot.closing_time.slice(0, 5) : '17:00',
      is_24_hours: false,
      temporarily_closed: false,
    };
  });

  const sourceTypeRaw = String(fd.get('source_type') || '').trim();
  const payload = {
    name: String(fd.get('name') || '').trim(),
    slug: String(fd.get('slug') || '').trim(),
    lgu_code: String(fd.get('lgu_code') || '').trim(),
    category_code: String(fd.get('category_code') || '').trim(),
    description: String(fd.get('description') || '').trim(),
    historical_background: String(fd.get('historical_background') || '').trim() || null,
    address: String(fd.get('address') || '').trim(),
    latitude: Number(fd.get('latitude')),
    longitude: Number(fd.get('longitude')),
    image_url: String(fd.get('image_url') || '').trim() || null,
    entity_type: String(fd.get('entity_type') || 'attraction'),
    popularity_tier: String(fd.get('popularity_tier') || 'moderate'),
    verification_status: String(fd.get('verification_status') || 'needs_field_verification'),
    highway_accessible: fd.get('highway_accessible') === 'on',
    road_condition: String(fd.get('road_condition') || 'paved_all_weather'),
    source_name: String(fd.get('source_name') || '').trim() || null,
    source_type: sourceTypeRaw || null,
    tags: [...state.modal.form.tags],
    operatingHours: normalizedHours,
    pricing: {
      is_free: fd.get('is_free') === 'on',
      entrance_fee_adult: Number(fd.get('entrance_fee_adult') || 0),
      entrance_fee_concession: Number(fd.get('entrance_fee_concession') || 0),
      mandatory_activity_fee: Number(fd.get('mandatory_activity_fee') || 0),
      parking_fee: Number(fd.get('parking_fee') || 0),
      estimated_meal_min: mealMin,
      estimated_meal_max: mealMax,
      currency: 'PHP',
    },
  };

  state.modal.saving = true;
  state.modal.error = null;
  const saveBtn = document.getElementById('modal-save-btn');
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
  }

  try {
    const isEdit = state.modal.mode === 'edit';
    if (isEdit) {
      await apiRequest(`/admin/destinations/${state.modal.destinationId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast(`Updated "${payload.name}".`);
    } else {
      await apiRequest('/admin/destinations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(`Created "${payload.name}".`);
    }

    closeModal();
    await loadDestinations();
  } catch (err) {
    state.modal.saving = false;
    state.modal.error = err.message || 'Unable to save destination.';
    state.modal.form = {
      ...state.modal.form,
      ...payload,
      historical_background: payload.historical_background || '',
      image_url: payload.image_url || '',
      source_name: payload.source_name || '',
      source_type: payload.source_type || '',
    };
    renderDestinationModal();
  }
}

function openDeleteModal(dest) {
  state.deleteModal = dest;
  const root = document.getElementById('modal-root');
  if (!root) return;

  root.innerHTML = `
    <div class="modal-backdrop" id="delete-backdrop">
      <div class="modal-dialog modal-dialog--sm" role="dialog" aria-modal="true" aria-labelledby="delete-title">
        <div class="modal-header">
          <div>
            <h2 id="delete-title" class="modal-title">Delete Destination</h2>
            <p class="modal-subtitle num">${escapeHtml(dest.slug)}</p>
          </div>
          <button type="button" id="delete-close-btn" class="modal-close" aria-label="Close modal">✕</button>
        </div>
        <div class="modal-body">
          <p style="margin:0;font-size:14px;color:var(--forest-72);">
            Remove <strong>${escapeHtml(dest.name)}</strong> from the verified Ilocos Norte registry?
            This cannot be undone, and entries referenced by existing saved itineraries cannot be deleted.
          </p>
          <div id="delete-error-slot"></div>
        </div>
        <div class="modal-footer">
          <button type="button" id="delete-cancel-btn" class="btn btn-secondary">Cancel</button>
          <button type="button" id="delete-confirm-btn" class="btn btn-danger">Delete Record</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('delete-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('delete-cancel-btn')?.addEventListener('click', closeModal);
  document.getElementById('delete-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'delete-backdrop') closeModal();
  });

  document.getElementById('delete-confirm-btn')?.addEventListener('click', async () => {
    const confirmBtn = document.getElementById('delete-confirm-btn');
    const errorSlot = document.getElementById('delete-error-slot');
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Deleting…';
    }
    try {
      await apiRequest(`/admin/destinations/${dest.id}`, { method: 'DELETE' });
      closeModal();
      showToast(`Deleted "${dest.name}".`);
      await loadDestinations();
    } catch (err) {
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Delete Record';
      }
      if (errorSlot) {
        errorSlot.innerHTML = `<div class="alert alert-danger" role="alert"><span>${escapeHtml(err.message)}</span></div>`;
      }
    }
  });
}

async function init() {
  renderApp();
  checkApiHealth();

  if (state.token && state.user?.role === 'admin') {
    await bootstrapDashboard();
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (state.modal || state.deleteModal)) {
    closeModal();
  }
});

document.addEventListener('DOMContentLoaded', init);


/* ==========================================================================
   Map Pin Studio (Interactive Leaflet Pinning + Address Curating)
   ========================================================================== */

let _studioMap = null;
let _studioMarkersLayer = null;
let _studioStreetLayer = null;
let _studioSatLayer = null;

function destroyMapStudioInstance() {
  if (_studioMap) {
    _studioMap.remove();
    _studioMap = null;
  }
  _studioMarkersLayer = null;
  _studioStreetLayer = null;
  _studioSatLayer = null;
}

function getPinColor(dest) {
  if (dest.verification?.status !== 'verified') return '#D97706';
  const code = dest.category?.code || '';
  if (code === 'food_culinary') return '#E27D5A';
  if (code === 'heritage_cultural' || code === 'artisan_craft_experience') return '#1D4ED8';
  return '#092008';
}

function makePinIcon(color, isActive) {
  const size = isActive ? 22 : 14;
  return window.L.divIcon({
    className: '',
    html: `<div class="nb-pin-marker${isActive ? ' nb-pin-marker--active' : ''}" style="width:${size}px;height:${size}px;background:${color};"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function ensureMapDraft(selected) {
  if (!selected) {
    state.mapDraft = null;
    return null;
  }
  if (!state.mapDraft || state.mapDraft.id !== selected.id) {
    state.mapDraft = {
      id: selected.id,
      lat: Number(selected.coordinates?.latitude ?? 18.1989),
      lon: Number(selected.coordinates?.longitude ?? 120.5936),
      address: selected.address || '',
      markVerified: selected.verification?.status !== 'verified',
      dirty: false,
      saving: false,
    };
  }
  return state.mapDraft;
}

function renderMapStudio(filtered) {
  const region = document.getElementById('catalog-region');
  if (!region) return;

  if (!window.L) {
    region.innerHTML = `
      <div class="empty-state">
        <p class="empty-state__title">Map library is still loading…</p>
        <p class="empty-state__copy">Check your internet connection or refresh the page to load Leaflet tiles.</p>
      </div>
    `;
    return;
  }

  let selected = filtered.find((d) => d.id === state.mapSelectedId) || filtered[0] || null;
  if (selected) {
    state.mapSelectedId = selected.id;
  }
  const draft = ensureMapDraft(selected);

  const alreadyMounted = Boolean(_studioMap && document.getElementById('nb-studio-map'));
  if (!alreadyMounted) {
    destroyMapStudioInstance();
    region.innerHTML = `
      <div class="map-studio">
        <aside class="map-studio__sidebar">
          <div id="map-studio-inspector" class="map-studio__inspector"></div>
          <div class="map-studio__list-wrap">
            <div class="map-studio__list-head">
              <span>Click a place to pin</span>
              <span id="map-studio-list-count" class="num"></span>
            </div>
            <div id="map-studio-list" class="map-studio__list"></div>
          </div>
        </aside>

        <div class="map-studio__canvas-card">
          <div class="map-studio__canvas-bar">
            <form id="map-place-search-form" class="map-studio__search-form">
              <input
                type="search"
                id="map-place-search-input"
                placeholder="Search landmark or eatery in Ilocos Norte (e.g. Batac Empanada)…"
              />
              <button type="submit" class="btn btn-secondary btn-sm">Find on Map</button>
            </form>
            <div class="segmented" role="group" aria-label="Map layer">
              <button type="button" id="map-layer-street" class="segmented__btn${state.mapLayer === 'street' ? ' is-active' : ''}">Street</button>
              <button type="button" id="map-layer-sat" class="segmented__btn${state.mapLayer === 'satellite' ? ' is-active' : ''}">Satellite</button>
            </div>
            <div class="map-studio__legend">
              <span><i class="map-studio__dot" style="background:#092008"></i>Sites</span>
              <span><i class="map-studio__dot" style="background:#E27D5A"></i>Food</span>
              <span><i class="map-studio__dot" style="background:#1D4ED8"></i>Heritage</span>
              <span><i class="map-studio__dot" style="background:#D97706"></i>Unverified</span>
            </div>
          </div>
          <div id="nb-studio-map" class="map-studio__map"></div>
        </div>
      </div>
    `;

    const mapEl = document.getElementById('nb-studio-map');
    _studioMap = window.L.map(mapEl, {
      center: draft ? [draft.lat, draft.lon] : [18.22, 120.62],
      zoom: draft ? 14 : 10,
      zoomControl: true,
    });

    _studioStreetLayer = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });
    _studioSatLayer = window.L.tileLayer(
      'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
      {
        maxZoom: 20,
        attribution: '&copy; Google Hybrid',
      },
    );

    if (state.mapLayer === 'satellite') {
      _studioSatLayer.addTo(_studioMap);
    } else {
      _studioStreetLayer.addTo(_studioMap);
    }

    _studioMarkersLayer = window.L.layerGroup().addTo(_studioMap);

    // Click anywhere on map to move the selected destination's pin
    _studioMap.on('click', (evt) => {
      if (!state.mapDraft) return;
      state.mapDraft.lat = Number(evt.latlng.lat.toFixed(6));
      state.mapDraft.lon = Number(evt.latlng.lng.toFixed(6));
      state.mapDraft.dirty = true;
      updateMapStudioInspectorAndPins(getFilteredDestinations());
    });

    // Layer toggles
    document.getElementById('map-layer-street')?.addEventListener('click', () => {
      state.mapLayer = 'street';
      if (_studioMap && _studioSatLayer && _studioStreetLayer) {
        _studioMap.removeLayer(_studioSatLayer);
        _studioStreetLayer.addTo(_studioMap);
      }
      document.getElementById('map-layer-street')?.classList.add('is-active');
      document.getElementById('map-layer-sat')?.classList.remove('is-active');
    });
    document.getElementById('map-layer-sat')?.addEventListener('click', () => {
      state.mapLayer = 'satellite';
      if (_studioMap && _studioStreetLayer && _studioSatLayer) {
        _studioMap.removeLayer(_studioStreetLayer);
        _studioSatLayer.addTo(_studioMap);
      }
      document.getElementById('map-layer-sat')?.classList.add('is-active');
      document.getElementById('map-layer-street')?.classList.remove('is-active');
    });

    // Nominatim search scoped to Ilocos Norte
    document.getElementById('map-place-search-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('map-place-search-input');
      const query = input?.value?.trim();
      if (!query) return;
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          `${query}, Ilocos Norte, Philippines`,
        )}`;
        const resp = await fetch(url, { headers: { Accept: 'application/json' } });
        const results = await resp.json();
        if (!Array.isArray(results) || results.length === 0) {
          showToast(`No map match found for "${query}" in Ilocos Norte.`, 'error');
          return;
        }
        const hit = results[0];
        const lat = Number(Number(hit.lat).toFixed(6));
        const lon = Number(Number(hit.lon).toFixed(6));
        _studioMap?.flyTo([lat, lon], 16, { duration: 0.6 });
        if (state.mapDraft) {
          state.mapDraft.lat = lat;
          state.mapDraft.lon = lon;
          state.mapDraft.dirty = true;
          updateMapStudioInspectorAndPins(getFilteredDestinations());
          showToast(`Moved pin to "${hit.display_name.split(',')[0]}". Review & click Save Pin.`);
        }
      } catch {
        showToast('Map search failed. Try dragging the pin manually.', 'error');
      }
    });
  }

  updateMapStudioInspectorAndPins(filtered);
}

function updateMapStudioInspectorAndPins(filtered) {
  const selected = filtered.find((d) => d.id === state.mapSelectedId) || filtered[0] || null;
  if (selected) state.mapSelectedId = selected.id;
  const draft = ensureMapDraft(selected);

  // 1. Render sidebar list
  const countEl = document.getElementById('map-studio-list-count');
  if (countEl) countEl.textContent = `${filtered.length} places`;

  const listEl = document.getElementById('map-studio-list');
  if (listEl) {
    listEl.innerHTML = filtered
      .map((d) => {
        const isSel = selected && d.id === selected.id;
        const color = getPinColor(d);
        return `
          <button
            type="button"
            class="map-studio__item${isSel ? ' is-selected' : ''}"
            data-map-select-id="${d.id}"
          >
            <span class="map-studio__dot" style="background:${color}"></span>
            <span class="map-studio__item-body">
              <div class="map-studio__item-name">${escapeHtml(d.name)}</div>
              <div class="map-studio__item-meta">${escapeHtml(d.lgu?.name || '')} · ${escapeHtml(d.category?.name || '')}</div>
            </span>
          </button>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-map-select-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-map-select-id'));
        const next = filtered.find((item) => item.id === id);
        if (!next) return;
        state.mapSelectedId = next.id;
        state.mapDraft = null;
        const nextDraft = ensureMapDraft(next);
        if (_studioMap && nextDraft) {
          _studioMap.flyTo([nextDraft.lat, nextDraft.lon], 16, { duration: 0.55 });
        }
        updateMapStudioInspectorAndPins(filtered);
      });
    });
  }

  // 2. Render inspector card
  const inspector = document.getElementById('map-studio-inspector');
  if (inspector && selected && draft) {
    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${draft.lat},${draft.lon}`;
    inspector.innerHTML = `
      <div class="map-studio__inspector-head">
        <div>
          <h3 class="map-studio__place-title">${escapeHtml(selected.name)}</h3>
          <p class="map-studio__place-sub">
            ${escapeHtml(selected.lgu?.name || '')} · ${escapeHtml(selected.category?.name || '')}
          </p>
        </div>
        <a href="${gmapsUrl}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">Google Maps ↗</a>
      </div>

      <div class="map-studio__coord-row">
        <div class="map-studio__field">
          <label for="pin-lat-input">Latitude</label>
          <input id="pin-lat-input" class="num" type="number" step="0.000001" value="${draft.lat}" />
        </div>
        <div class="map-studio__field">
          <label for="pin-lon-input">Longitude</label>
          <input id="pin-lon-input" class="num" type="number" step="0.000001" value="${draft.lon}" />
        </div>
      </div>

      <div class="map-studio__field">
        <label for="pin-address-input">Verified Address</label>
        <textarea id="pin-address-input" rows="2" placeholder="Street / Barangay, Municipality, Ilocos Norte">${escapeHtml(draft.address)}</textarea>
      </div>

      <label class="map-studio__verify-check">
        <input type="checkbox" id="pin-mark-verified"${draft.markVerified ? ' checked' : ''} />
        <span>Mark location as Verified on save</span>
      </label>

      <div class="map-studio__actions">
        <button type="button" id="pin-save-btn" class="btn btn-primary btn-sm"${draft.saving ? ' disabled' : ''}>
          ${draft.saving ? 'Saving…' : 'Save Pin & Address'}
        </button>
        <button type="button" id="pin-geocode-btn" class="btn btn-secondary btn-sm">
          Auto-fill address
        </button>
      </div>
      <div style="font-size:11px;color:var(--forest-muted);">
        Tip: Drag the glowing pin or click anywhere on the map (switch to Satellite for exact roofs &amp; entrances).
      </div>
    `;

    document.getElementById('pin-lat-input')?.addEventListener('change', (e) => {
      const v = Number(e.target.value);
      if (Number.isFinite(v) && state.mapDraft) {
        state.mapDraft.lat = Number(v.toFixed(6));
        state.mapDraft.dirty = true;
        _studioMap?.panTo([state.mapDraft.lat, state.mapDraft.lon]);
        syncStudioMarkers(filtered);
      }
    });
    document.getElementById('pin-lon-input')?.addEventListener('change', (e) => {
      const v = Number(e.target.value);
      if (Number.isFinite(v) && state.mapDraft) {
        state.mapDraft.lon = Number(v.toFixed(6));
        state.mapDraft.dirty = true;
        _studioMap?.panTo([state.mapDraft.lat, state.mapDraft.lon]);
        syncStudioMarkers(filtered);
      }
    });
    document.getElementById('pin-address-input')?.addEventListener('input', (e) => {
      if (state.mapDraft) {
        state.mapDraft.address = e.target.value;
        state.mapDraft.dirty = true;
      }
    });
    document.getElementById('pin-mark-verified')?.addEventListener('change', (e) => {
      if (state.mapDraft) state.mapDraft.markVerified = e.target.checked;
    });
    document.getElementById('pin-geocode-btn')?.addEventListener('click', async () => {
      if (!state.mapDraft) return;
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${state.mapDraft.lat}&lon=${state.mapDraft.lon}`;
        const resp = await fetch(url, { headers: { Accept: 'application/json' } });
        const data = await resp.json();
        if (data?.display_name) {
          const clean = data.display_name
            .replace(/,\s*Ilocos Region,\s*Philippines$/i, ', Ilocos Norte')
            .replace(/,\s*Philippines$/i, '');
          state.mapDraft.address = clean;
          state.mapDraft.dirty = true;
          const addrEl = document.getElementById('pin-address-input');
          if (addrEl) addrEl.value = clean;
          showToast('Address auto-filled from map pin.');
        } else {
          showToast('No street address found for this exact coordinate.', 'error');
        }
      } catch {
        showToast('Could not reach reverse-geocoding service.', 'error');
      }
    });
    document.getElementById('pin-save-btn')?.addEventListener('click', () => {
      saveMapStudioPin(selected);
    });
  }

  // 3. Render markers on Leaflet map
  syncStudioMarkers(filtered);
}

function syncStudioMarkers(filtered) {
  if (!_studioMap || !_studioMarkersLayer) return;
  _studioMarkersLayer.clearLayers();

  for (const d of filtered) {
    const isActive = d.id === state.mapSelectedId;
    const lat = isActive && state.mapDraft ? state.mapDraft.lat : Number(d.coordinates?.latitude);
    const lon = isActive && state.mapDraft ? state.mapDraft.lon : Number(d.coordinates?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const marker = window.L.marker([lat, lon], {
      icon: makeTeardropPinIcon(getPinColor(d), isActive),
      draggable: isActive,
      zIndexOffset: isActive ? 1000 : 0,
    });

    marker.bindTooltip(`${d.name} (${d.lgu?.name || ''})`, {
      direction: 'top',
      offset: [0, -10],
    });

    if (isActive) {
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        if (state.mapDraft) {
          state.mapDraft.lat = Number(pos.lat.toFixed(6));
          state.mapDraft.lon = Number(pos.lng.toFixed(6));
          state.mapDraft.dirty = true;
          updateMapStudioInspectorAndPins(getFilteredDestinations());
        }
      });
    } else {
      marker.on('click', () => {
        state.mapSelectedId = d.id;
        state.mapDraft = null;
        const nextDraft = ensureMapDraft(d);
        if (_studioMap && nextDraft) {
          _studioMap.flyTo([nextDraft.lat, nextDraft.lon], 16, { duration: 0.55 });
        }
        updateMapStudioInspectorAndPins(getFilteredDestinations());
      });
    }

    marker.addTo(_studioMarkersLayer);
  }
}

async function saveMapStudioPin(dest) {
  if (!state.mapDraft || state.mapDraft.saving) return;
  const { lat, lon, address, markVerified } = state.mapDraft;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    showToast('Please enter valid latitude and longitude coordinates.', 'error');
    return;
  }

  state.mapDraft.saving = true;
  updateMapStudioInspectorAndPins(getFilteredDestinations());

  const payload = {
    latitude: lat,
    longitude: lon,
    ...(address.trim().length > 0 ? { address: address.trim() } : {}),
    ...(markVerified ? { verification_status: 'verified' } : {}),
  };

  try {
    const res = await apiRequest(`/admin/destinations/${dest.id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const updated = res?.data;
    const idx = state.destinations.findIndex((item) => item.id === dest.id);
    if (idx !== -1) {
      state.destinations[idx] = updated || {
        ...state.destinations[idx],
        address: payload.address ?? state.destinations[idx].address,
        coordinates: { latitude: lat, longitude: lon },
        verification: markVerified
          ? { ...state.destinations[idx].verification, status: 'verified' }
          : state.destinations[idx].verification,
      };
    }
    state.mapDraft.dirty = false;
    state.mapDraft.saving = false;
    showToast(`Saved accurate pin & address for "${dest.name}".`);
    renderKpiAndCatalog();
  } catch (err) {
    state.mapDraft.saving = false;
    showToast(err.message || 'Unable to save pin location.', 'error');
    updateMapStudioInspectorAndPins(getFilteredDestinations());
  }
}


/* ==========================================================================
   Always-Visible Places & Landmarks Pin Editor (Satellite Hybrid)
   ========================================================================== */

let _heroMap = null;
let _heroMarkersLayer = null;
let _heroSatLayer = null;
let _heroStreetLayer = null;

function makeTeardropPinIcon(color, isActive) {
  const w = isActive ? 34 : 24;
  const h = isActive ? 44 : 32;
  const fill = isActive ? '#DC2626' : color;
  const stroke = '#FAF4EC';
  return window.L.divIcon({
    className: '',
    html: `
      <svg width="${w}" height="${h}" viewBox="0 0 28 38" fill="none" xmlns="http://www.w3.org/2000/svg"
           style="filter: drop-shadow(0 3px 6px rgba(9,32,8,0.45));">
        <path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14C1.5 23.2 14 36.5 14 36.5C14 36.5 26.5 23.2 26.5 14C26.5 7.1 20.9 1.5 14 1.5Z"
              fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
        <circle cx="14" cy="13.5" r="4.8" fill="#FAF4EC"/>
      </svg>
    `,
    iconSize: [w, h],
    iconAnchor: [w / 2, h],
    tooltipAnchor: [0, -h + 4],
  });
}

function renderPinEditorSection(filtered) {
  const container = document.getElementById('pin-editor-region');
  if (!container) return;

  if (!window.L) {
    container.innerHTML = `
      <div class="pin-editor-head">
        <div>
          <h3 class="pin-editor-head__title">Places &amp; Landmarks Pin Editor</h3>
          <p class="pin-editor-head__sub">Loading interactive Satellite map…</p>
        </div>
      </div>
    `;
    return;
  }

  const totalCount = state.destinations.length;
  const showingCount = filtered.length;
  const selected = filtered.find((d) => d.id === state.mapSelectedId) || null;
  const draft = selected ? ensureMapDraft(selected) : null;

  const alreadyMounted = Boolean(_heroMap && document.getElementById('nb-hero-map'));
  if (!alreadyMounted) {
    if (_heroMap) {
      _heroMap.remove();
      _heroMap = null;
    }

    container.innerHTML = `
      <div class="pin-editor-head">
        <div>
          <h3 class="pin-editor-head__title">Places &amp; Landmarks Pin Editor</h3>
          <p class="pin-editor-head__sub">
            Fix misplaced addresses or add missing Ilocos Norte sites &amp; food spots on Satellite view. Changes sync instantly to all traveler apps.
          </p>
        </div>
        <div class="pin-editor-head__actions">
          <button type="button" id="hero-reload-db-btn" class="btn btn-secondary btn-sm">↻ Reload DB</button>
          <button type="button" id="hero-add-pin-btn" class="btn btn-primary btn-sm">+ Add Place Pin</button>
        </div>
      </div>

      <div class="pin-editor-map-wrap">
        <div id="hero-map-pill" class="pin-editor-pill"></div>
        <button type="button" id="hero-layer-toggle" class="pin-editor-layer-btn">Streets</button>
        <div id="nb-hero-map" class="pin-editor-map"></div>
      </div>

      <div class="pin-editor-legend-row">
        <form id="hero-map-search-form" class="map-studio__search-form" style="max-width:440px;">
          <input
            type="search"
            id="hero-map-search-input"
            placeholder="Jump map to landmark, barangay, or eatery in Ilocos Norte…"
          />
          <button type="submit" class="btn btn-secondary btn-sm">Find on Map</button>
        </form>
        <div class="map-studio__legend">
          <span><i class="map-studio__dot" style="background:#092008"></i>Sites / Nature</span>
          <span><i class="map-studio__dot" style="background:#E27D5A"></i>Food</span>
          <span><i class="map-studio__dot" style="background:#1D4ED8"></i>Heritage</span>
          <span><i class="map-studio__dot" style="background:#D97706"></i>Unverified</span>
          <span><i class="map-studio__dot" style="background:#DC2626"></i>Selected</span>
        </div>
      </div>

      <div id="hero-pin-editor-bar"></div>
    `;

    const mapEl = document.getElementById('nb-hero-map');
    _heroMap = window.L.map(mapEl, {
      center: [18.1989, 120.5936],
      zoom: 11,
      zoomControl: false,
    });
    window.L.control.zoom({ position: 'bottomright' }).addTo(_heroMap);

    // Satellite Hybrid (with road names, barangays, and business labels)
    _heroSatLayer = window.L.tileLayer(
      'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
      { maxZoom: 20, attribution: '&copy; Google Hybrid' },
    );
    _heroStreetLayer = window.L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' },
    );

    if (state.mapLayer === 'street') {
      _heroStreetLayer.addTo(_heroMap);
    } else {
      _heroSatLayer.addTo(_heroMap);
    }

    _heroMarkersLayer = window.L.layerGroup().addTo(_heroMap);

    // Click anywhere on map: Add Place Pin OR move selected pin
    _heroMap.on('click', (evt) => {
      const lat = Number(evt.latlng.lat.toFixed(6));
      const lon = Number(evt.latlng.lng.toFixed(6));

      if (state.mapAddMode) {
        state.mapAddMode = false;
        renderPinEditorSection(getFilteredDestinations());
        openCreateModal({ latitude: lat, longitude: lon });
        showToast(`Pinned new spot at ${lat}, ${lon}. Fill in details & Save.`);
        return;
      }

      if (state.mapSelectedId && state.mapDraft) {
        state.mapDraft.lat = lat;
        state.mapDraft.lon = lon;
        state.mapDraft.dirty = true;
        updateHeroPinEditorUi(getFilteredDestinations());
        return;
      }

      // If nothing selected yet, tapping the map opens Create Modal at that coordinate!
      openCreateModal({ latitude: lat, longitude: lon });
    });

    document.getElementById('hero-reload-db-btn')?.addEventListener('click', () => {
      loadDestinations();
    });

    document.getElementById('hero-add-pin-btn')?.addEventListener('click', () => {
      state.mapAddMode = !state.mapAddMode;
      if (state.mapAddMode) {
        showToast('Tap anywhere on the Satellite map to drop a new place pin.');
      }
      updateHeroPinEditorUi(getFilteredDestinations());
    });

    document.getElementById('hero-layer-toggle')?.addEventListener('click', () => {
      if (!_heroMap) return;
      if (state.mapLayer === 'satellite') {
        state.mapLayer = 'street';
        _heroMap.removeLayer(_heroSatLayer);
        _heroStreetLayer.addTo(_heroMap);
      } else {
        state.mapLayer = 'satellite';
        _heroMap.removeLayer(_heroStreetLayer);
        _heroSatLayer.addTo(_heroMap);
      }
      updateHeroPinEditorUi(getFilteredDestinations());
    });

    document.getElementById('hero-map-search-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('hero-map-search-input');
      const query = input?.value?.trim();
      if (!query) return;
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          `${query}, Ilocos Norte, Philippines`,
        )}`;
        const resp = await fetch(url, { headers: { Accept: 'application/json' } });
        const results = await resp.json();
        if (!Array.isArray(results) || results.length === 0) {
          showToast(`No map match found for "${query}" in Ilocos Norte.`, 'error');
          return;
        }
        const hit = results[0];
        const lat = Number(Number(hit.lat).toFixed(6));
        const lon = Number(Number(hit.lon).toFixed(6));
        _heroMap?.flyTo([lat, lon], 17, { duration: 0.6 });
        if (state.mapDraft) {
          state.mapDraft.lat = lat;
          state.mapDraft.lon = lon;
          state.mapDraft.dirty = true;
          updateHeroPinEditorUi(getFilteredDestinations());
          showToast(`Moved pin to "${hit.display_name.split(',')[0]}". Click Save Pin to confirm.`);
        }
      } catch {
        showToast('Map search failed. Try panning or dragging the pin manually.', 'error');
      }
    });
  }

  updateHeroPinEditorUi(filtered);
}

function updateHeroPinEditorUi(filtered) {
  const totalCount = state.destinations.length;
  const showingCount = filtered.length;
  const selected = filtered.find((d) => d.id === state.mapSelectedId) || null;
  const draft = selected ? ensureMapDraft(selected) : null;

  const pillEl = document.getElementById('hero-map-pill');
  if (pillEl) {
    pillEl.className = `pin-editor-pill${state.mapAddMode ? ' pin-editor-pill--add' : ''}`;
    pillEl.textContent = state.mapAddMode
      ? 'Click anywhere on map to drop a new place pin…'
      : selected
      ? `Editing "${selected.name}" · Drag red pin or click map to move · Showing ${showingCount} of ${totalCount} places`
      : `Tap any pin to edit, or tap map to add · Showing ${showingCount} of ${totalCount} places`;
  }

  const layerBtn = document.getElementById('hero-layer-toggle');
  if (layerBtn) {
    layerBtn.textContent = state.mapLayer === 'satellite' ? 'Streets' : 'Satellite';
  }

  const addBtn = document.getElementById('hero-add-pin-btn');
  if (addBtn) {
    addBtn.textContent = state.mapAddMode ? 'Cancel Add Pin' : '+ Add Place Pin';
  }

  // Render markers
  if (_heroMap && _heroMarkersLayer) {
    _heroMarkersLayer.clearLayers();
    for (const d of filtered) {
      const isActive = selected && d.id === selected.id;
      const lat = isActive && draft ? draft.lat : Number(d.coordinates?.latitude);
      const lon = isActive && draft ? draft.lon : Number(d.coordinates?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

      const marker = window.L.marker([lat, lon], {
        icon: makeTeardropPinIcon(getPinColor(d), isActive),
        draggable: Boolean(isActive),
        zIndexOffset: isActive ? 1000 : 0,
      });

      marker.bindTooltip(`${d.name} · ${d.lgu?.name || ''}`, { direction: 'top' });

      if (isActive) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          if (state.mapDraft) {
            state.mapDraft.lat = Number(pos.lat.toFixed(6));
            state.mapDraft.lon = Number(pos.lng.toFixed(6));
            state.mapDraft.dirty = true;
            updateHeroPinEditorUi(getFilteredDestinations());
          }
        });
      } else {
        marker.on('click', () => {
          state.mapSelectedId = d.id;
          state.mapDraft = null;
          state.mapAddMode = false;
          const nextDraft = ensureMapDraft(d);
          if (_heroMap && nextDraft) {
            _heroMap.flyTo([nextDraft.lat, nextDraft.lon], 17, { duration: 0.5 });
          }
          updateHeroPinEditorUi(getFilteredDestinations());
        });
      }

      marker.addTo(_heroMarkersLayer);
    }
  }

  // Render inline editor bar when a pin is selected
  const barEl = document.getElementById('hero-pin-editor-bar');
  if (!barEl) return;
  if (!selected || !draft) {
    barEl.innerHTML = '';
    return;
  }

  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${draft.lat},${draft.lon}`;
  barEl.innerHTML = `
    <div class="pin-editor-bar">
      <div class="pin-editor-bar__meta">
        <div class="pin-editor-bar__name">${escapeHtml(selected.name)}</div>
        <div class="pin-editor-bar__sub">
          ${escapeHtml(selected.lgu?.name || '')} · ${escapeHtml(selected.category?.name || '')}
          · <a href="${gmapsUrl}" target="_blank" rel="noopener">Google Maps ↗</a>
        </div>
      </div>

      <div class="map-studio__field">
        <label for="hero-lat">Latitude</label>
        <input id="hero-lat" class="num" type="number" step="0.000001" value="${draft.lat}" />
      </div>

      <div class="map-studio__field">
        <label for="hero-lon">Longitude</label>
        <input id="hero-lon" class="num" type="number" step="0.000001" value="${draft.lon}" />
      </div>

      <div class="map-studio__field">
        <label for="hero-addr">Verified Address</label>
        <input id="hero-addr" type="text" value="${escapeHtml(draft.address)}" placeholder="Street / Barangay, Municipality, Ilocos Norte" />
      </div>

      <div class="pin-editor-bar__btns">
        <button type="button" id="hero-geocode-btn" class="btn btn-secondary btn-sm">Auto-fill</button>
        <button type="button" id="hero-save-btn" class="btn btn-primary btn-sm"${draft.saving ? ' disabled' : ''}>
          ${draft.saving ? 'Saving…' : 'Save Pin'}
        </button>
        <button type="button" id="hero-clear-sel-btn" class="btn btn-ghost btn-sm" title="Close editor">✕</button>
      </div>
    </div>
  `;

  document.getElementById('hero-lat')?.addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && state.mapDraft) {
      state.mapDraft.lat = Number(v.toFixed(6));
      state.mapDraft.dirty = true;
      _heroMap?.panTo([state.mapDraft.lat, state.mapDraft.lon]);
      updateHeroPinEditorUi(getFilteredDestinations());
    }
  });
  document.getElementById('hero-lon')?.addEventListener('change', (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && state.mapDraft) {
      state.mapDraft.lon = Number(v.toFixed(6));
      state.mapDraft.dirty = true;
      _heroMap?.panTo([state.mapDraft.lat, state.mapDraft.lon]);
      updateHeroPinEditorUi(getFilteredDestinations());
    }
  });
  document.getElementById('hero-addr')?.addEventListener('input', (e) => {
    if (state.mapDraft) {
      state.mapDraft.address = e.target.value;
      state.mapDraft.dirty = true;
    }
  });
  document.getElementById('hero-geocode-btn')?.addEventListener('click', async () => {
    if (!state.mapDraft) return;
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${state.mapDraft.lat}&lon=${state.mapDraft.lon}`;
      const resp = await fetch(url, { headers: { Accept: 'application/json' } });
      const data = await resp.json();
      if (data?.display_name) {
        const clean = data.display_name
          .replace(/,\s*Ilocos Region,\s*Philippines$/i, ', Ilocos Norte')
          .replace(/,\s*Philippines$/i, '');
        state.mapDraft.address = clean;
        state.mapDraft.dirty = true;
        const addrEl = document.getElementById('hero-addr');
        if (addrEl) addrEl.value = clean;
        showToast('Address auto-filled from map pin.');
      } else {
        showToast('No street address found for this exact coordinate.', 'error');
      }
    } catch {
      showToast('Could not reach reverse-geocoding service.', 'error');
    }
  });
  document.getElementById('hero-save-btn')?.addEventListener('click', () => {
    saveMapStudioPin(selected);
  });
  document.getElementById('hero-clear-sel-btn')?.addEventListener('click', () => {
    state.mapSelectedId = null;
    state.mapDraft = null;
    updateHeroPinEditorUi(getFilteredDestinations());
  });
}

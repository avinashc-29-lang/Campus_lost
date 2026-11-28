/**
 * Home page: filter controls, item grid, pagination and hero statistics.
 */
import { api } from './api.js';
import { CATEGORIES, LOCATIONS } from './constants.js';
import {
  renderHeader,
  itemCard,
  emptyState,
  skeletonGrid,
  renderPagination,
  escapeHtml,
  queryParam
} from './ui.js';

const els = {
  form: document.getElementById('search-form'),
  q: document.getElementById('q'),
  type: document.getElementById('type'),
  category: document.getElementById('category'),
  location: document.getElementById('location'),
  sort: document.getElementById('sort'),
  grid: document.getElementById('items-grid'),
  count: document.getElementById('result-count'),
  pagination: document.getElementById('pagination'),
  stats: document.getElementById('hero-stats'),
  alertSlot: document.getElementById('alert-slot')
};

const state = {
  q: queryParam('q') || '',
  type: queryParam('type') || 'all',
  category: queryParam('category') || 'all',
  location: queryParam('location') || 'all',
  sort: queryParam('sort') || 'date_desc',
  page: Number(queryParam('page')) || 1
};

function populateSelects() {
  CATEGORIES.forEach((c) => els.category.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`));
  LOCATIONS.forEach((l) => els.location.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`));
}

function syncForm() {
  els.q.value = state.q;
  els.type.value = state.type;
  els.category.value = state.category;
  els.location.value = state.location;
  els.sort.value = state.sort;
}

function syncUrl() {
  const params = new URLSearchParams();
  Object.entries(state).forEach(([key, value]) => {
    if (value && value !== 'all' && !(key === 'page' && value === 1)) params.set(key, value);
  });
  const qs = params.toString();
  window.history.replaceState({}, '', qs ? `?${qs}` : window.location.pathname);
}

async function loadMeta() {
  try {
    const meta = await api.itemMeta();
    const total = meta.counts.byStatus.reduce((acc, row) => acc + row.count, 0);
    const returned = (meta.counts.byStatus.find((r) => r.key === 'returned') || { count: 0 }).count;
    els.stats.innerHTML = `
      <div class="hero-stat"><strong>${total}</strong><span>Total listings</span></div>
      <div class="hero-stat"><strong>${returned}</strong><span>Items returned</span></div>
      <div class="hero-stat"><strong>${meta.categories.length}</strong><span>Categories</span></div>`;
  } catch (_) {
    /* statistics are decorative */
  }
}

async function loadItems() {
  els.grid.innerHTML = skeletonGrid(6);
  els.count.textContent = 'Loading listings…';

  try {
    const res = await api.listItems({
      q: state.q,
      type: state.type,
      category: state.category,
      location: state.location,
      sort: state.sort,
      page: state.page,
      limit: 9
    });

    const { data, pagination } = res;
    els.count.textContent = `${pagination.total} listing${pagination.total === 1 ? '' : 's'} found${
      state.q ? ` for “${state.q}”` : ''
    } · page ${pagination.page} of ${pagination.pages}`;

    if (!data.length) {
      els.grid.innerHTML = '';
      els.alertSlot.innerHTML = emptyState(
        'No listings match your search',
        'Try a different keyword, or widen the category and location filters.',
        '<a class="btn btn-primary" href="/report.html">Report this item as lost</a>'
      );
      els.pagination.innerHTML = '';
      return;
    }

    els.alertSlot.innerHTML = '';
    els.grid.innerHTML = data.map(itemCard).join('');
    renderPagination(els.pagination, pagination, (page) => {
      state.page = page;
      syncUrl();
      loadItems();
      window.scrollTo({ top: els.grid.offsetTop - 120, behavior: 'smooth' });
    });
  } catch (err) {
    els.grid.innerHTML = '';
    els.count.textContent = '';
    els.alertSlot.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  state.q = els.q.value.trim();
  state.type = els.type.value;
  state.category = els.category.value;
  state.location = els.location.value;
  state.sort = els.sort.value;
  state.page = 1;
  syncUrl();
  loadItems();
});

// Live search after the user stops typing.
let debounce;
els.q.addEventListener('input', () => {
  clearTimeout(debounce);
  debounce = setTimeout(() => {
    state.q = els.q.value.trim();
    state.page = 1;
    syncUrl();
    loadItems();
  }, 400);
});

[els.type, els.category, els.location, els.sort].forEach((select) => {
  select.addEventListener('change', () => {
    state.type = els.type.value;
    state.category = els.category.value;
    state.location = els.location.value;
    state.sort = els.sort.value;
    state.page = 1;
    syncUrl();
    loadItems();
  });
});

(async function init() {
  populateSelects();
  syncForm();
  renderHeader('home');
  await Promise.all([loadMeta(), loadItems()]);
})();

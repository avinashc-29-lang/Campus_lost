/**
 * Shared UI helpers: header rendering, toasts, formatting and reusable
 * HTML fragments for item cards and badges.
 */
import { api, tokenStore } from './api.js';
import { CATEGORY_IMAGE } from './constants.js';

/* ------------------------------ utilities ------------------------------ */

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
  });
}

export function timeAgo(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ];
  for (const [unit, secondsInUnit] of units) {
    const amount = Math.floor(seconds / secondsInUnit);
    if (amount >= 1) return `${amount} ${unit}${amount > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export function badge(text, modifier) {
  return `<span class="badge badge-${modifier}">${escapeHtml(text)}</span>`;
}

export const typeBadge = (type) => badge(type === 'lost' ? 'Lost' : 'Found', type);
export const statusBadge = (status) => badge(status, status);

export function itemImage(item) {
  return item.imageUrl || CATEGORY_IMAGE[item.category] || '/img/items/other.svg';
}

/* ------------------------------- toasts -------------------------------- */

export function toast(message, variant = 'info') {
  let stack = document.querySelector('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .3s ease';
    setTimeout(() => el.remove(), 320);
  }, 3800);
}

/* ------------------------------ header -------------------------------- */

const NAV_ITEMS = [
  { key: 'home', label: 'Home', href: '/index.html' },
  { key: 'report', label: 'Report an Item', href: '/report.html', auth: true },
  { key: 'dashboard', label: 'My Dashboard', href: '/dashboard.html', auth: true },
  { key: 'admin', label: 'Admin', href: '/admin.html', admin: true }
];

export function currentUser() {
  try {
    return JSON.parse(localStorage.getItem('lf_user') || 'null');
  } catch (_) {
    return null;
  }
}

export function setCurrentUser(user) {
  if (user) localStorage.setItem('lf_user', JSON.stringify(user));
  else localStorage.removeItem('lf_user');
}

/**
 * Render the site header. Re-verifies the session with /api/auth/me so a
 * stale localStorage entry can never show a logged-in menu.
 */
export async function renderHeader(activeKey = '') {
  const host = document.getElementById('site-header');
  if (!host) return null;

  let user = null;
  try {
    const res = await api.me();
    user = res.user;
    setCurrentUser(user);
  } catch (_) {
    user = null;
    setCurrentUser(null);
  }

  const links = NAV_ITEMS.filter((item) => {
    if (item.admin) return user && user.role === 'admin';
    if (item.auth) return Boolean(user);
    return true;
  })
    .map(
      (item) =>
        `<a href="${item.href}" class="${item.key === activeKey ? 'active' : ''}">${item.label}</a>`
    )
    .join('');

  const account = user
    ? `<div class="nav-user">
         <span class="avatar">${escapeHtml(initials(user.name))}</span>
         <span class="field-hint" style="margin-right:.4rem">${escapeHtml(user.name.split(' ')[0])}${
           user.role === 'admin' ? ' · admin' : ''
         }</span>
         <button class="btn btn-outline btn-sm" id="logout-btn">Logout</button>
       </div>`
    : `<div class="nav-user">
         <a href="/login.html" class="btn btn-ghost btn-sm">Log in</a>
         <a href="/register.html" class="btn btn-primary btn-sm">Register</a>
       </div>`;

  host.innerHTML = `
    <div class="container header-inner">
      <a class="brand" href="/index.html">
        <span class="brand-mark">◎</span>
        <span>Campus Lost &amp; Found<small>Sai University</small></span>
      </a>
      <button class="nav-toggle" id="nav-toggle" aria-label="Toggle navigation">☰</button>
      <nav class="nav" id="site-nav">
        ${links}
        ${account}
      </nav>
    </div>`;

  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('site-nav');
  if (toggle && nav) toggle.addEventListener('click', () => nav.classList.toggle('open'));

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        await api.logout();
      } catch (_) {
        /* ignore */
      }
      tokenStore.clear();
      setCurrentUser(null);
      toast('You have been logged out.', 'success');
      setTimeout(() => (window.location.href = '/index.html'), 500);
    });
  }

  return user;
}

/** Redirect to the login page when the visitor is not authenticated. */
export async function requireUser() {
  try {
    const res = await api.me();
    setCurrentUser(res.user);
    return res.user;
  } catch (_) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login.html?next=${next}`;
    return null;
  }
}

/* --------------------------- item card HTML ---------------------------- */

export function itemCard(item) {
  return `
    <article class="item-card">
      <div class="item-media">
        <img src="${escapeHtml(itemImage(item))}" alt="${escapeHtml(item.title)}" loading="lazy">
        <span class="media-badge">${typeBadge(item.type)}</span>
      </div>
      <div class="item-body">
        <h3 class="item-title"><a href="/item.html?id=${item.id}">${escapeHtml(item.title)}</a></h3>
        <div class="item-meta">
          <span>📍 ${escapeHtml(item.location)}</span>
          <span>🗓 ${formatDate(item.date)}</span>
        </div>
        <p class="item-desc">${escapeHtml(item.description)}</p>
        <div class="item-foot">
          <span class="badge badge-soft">${escapeHtml(item.category)}</span>
          ${statusBadge(item.status)}
        </div>
      </div>
    </article>`;
}

export function emptyState(title, message, actionHtml = '') {
  return `<div class="empty-state">
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
      ${actionHtml}
    </div>`;
}

export function skeletonGrid(count = 6) {
  return Array.from({ length: count }, () => '<div class="skeleton"></div>').join('');
}

export function renderPagination(container, { page, pages }, onPage) {
  if (!container) return;
  if (pages <= 1) {
    container.innerHTML = '';
    return;
  }
  const buttons = [];
  const push = (label, target, opts = {}) =>
    buttons.push(
      `<button data-page="${target}" ${opts.disabled ? 'disabled' : ''} class="${opts.active ? 'active' : ''}">${label}</button>`
    );

  push('Prev', page - 1, { disabled: page <= 1 });
  for (let i = 1; i <= pages; i += 1) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) push(String(i), i, { active: i === page });
    else if (Math.abs(i - page) === 2) buttons.push('<button disabled>…</button>');
  }
  push('Next', page + 1, { disabled: page >= pages });

  container.innerHTML = buttons.join('');
  container.querySelectorAll('button[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.page);
      if (target >= 1 && target <= pages) onPage(target);
    });
  });
}

/** Read a query-string parameter. */
export function queryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/** Simple bar chart markup from [{key, count}] rows. */
export function barChart(rows = [], { total, variant = '' } = {}) {
  const sum = total || rows.reduce((acc, r) => acc + r.count, 0) || 1;
  if (!rows.length) return '<p class="field-hint">No data yet.</p>';
  return `<div class="bar-chart">${rows
    .map(
      (row) => `<div class="bar-row">
        <span>${escapeHtml(String(row.key ?? 'unknown'))}</span>
        <span class="bar-track"><span class="bar-fill ${variant}" style="width:${Math.max(
          3,
          Math.round((row.count / sum) * 100)
        )}%"></span></span>
        <span class="bar-value">${row.count}</span>
      </div>`
    )
    .join('')}</div>`;
}

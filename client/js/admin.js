/**
 * Administrator dashboard: portal statistics, listing status management,
 * claim oversight and the user register.
 */
import { api } from './api.js';
import {
  renderHeader,
  requireUser,
  escapeHtml,
  formatDate,
  timeAgo,
  statusBadge,
  typeBadge,
  barChart,
  emptyState,
  toast
} from './ui.js';

const statGrid = document.getElementById('stat-grid');
const tabPanel = document.getElementById('tab-panel');
const tabsEl = document.getElementById('tabs');
const claimsToolbar = document.getElementById('claims-toolbar');
const claimFilter = document.getElementById('claim-filter');

let activeTab = 'items';
let claimsCache = [];

function renderStats(totals) {
  const cards = [
    { label: 'Total listings', value: totals.items, note: 'all time' },
    { label: 'Registered users', value: totals.users, note: 'students + admins' },
    { label: 'Total claims', value: totals.claims, note: 'submitted on listings' },
    { label: 'Items recovered', value: totals.recoveredItems, note: `${totals.recoveryRate}% recovery rate` }
  ];
  statGrid.innerHTML = cards
    .map(
      (c) => `<div class="stat-card">
        <div class="stat-label">${escapeHtml(c.label)}</div>
        <div class="stat-value">${c.value}</div>
        <div class="stat-note">${escapeHtml(c.note)}</div>
      </div>`
    )
    .join('');
}

function renderCharts(breakdowns) {
  document.getElementById('chart-category').innerHTML = barChart(breakdowns.byCategory);
  document.getElementById('chart-status').innerHTML = barChart(breakdowns.byStatus);
  document.getElementById('chart-claims').innerHTML = barChart(breakdowns.claimByStatus, { variant: 'teal' });
  document.getElementById('chart-location').innerHTML = barChart(breakdowns.byLocation, { variant: 'teal' });
}

async function renderItems() {
  const res = await api.listItems({ limit: 60, sort: 'date_desc' });
  const items = res.data;
  if (!items.length) {
    tabPanel.innerHTML = emptyState('No listings', 'Nothing has been reported yet.');
    return;
  }
  tabPanel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Item</th><th>Type</th><th>Reporter</th><th>Location</th><th>Date</th><th>Status</th><th>Change status</th><th></th></tr></thead>
      <tbody>
        ${items
          .map(
            (item) => `<tr data-item="${item.id}">
              <td><a href="/item.html?id=${item.id}">${escapeHtml(item.title)}</a></td>
              <td>${typeBadge(item.type)}</td>
              <td>${escapeHtml(item.reporterName)}</td>
              <td>${escapeHtml(item.location)}</td>
              <td>${formatDate(item.date)}</td>
              <td>${statusBadge(item.status)}</td>
              <td>
                <select class="status-select" data-id="${item.id}" aria-label="Change status">
                  ${['open', 'claimed', 'returned', 'archived']
                    .map((s) => `<option value="${s}" ${s === item.status ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </td>
              <td><button class="btn btn-danger btn-sm" data-delete="${item.id}">Delete</button></td>
            </tr>`
          )
          .join('')}
      </tbody></table></div>`;

  tabPanel.querySelectorAll('.status-select').forEach((select) => {
    select.addEventListener('change', async () => {
      try {
        await api.adminSetStatus(select.dataset.id, select.value);
        toast('Listing status updated.', 'success');
        await refreshAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });

  tabPanel.querySelectorAll('button[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Delete this listing permanently?')) return;
      try {
        await api.deleteItem(btn.dataset.delete);
        toast('Listing deleted.', 'success');
        await refreshAll();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

function claimsTable(claims) {
  if (!claims.length) return emptyState('No claims', 'There are no claims with this status.');
  return `<div class="table-wrap"><table>
      <thead><tr><th>Item</th><th>Claimant</th><th>Message</th><th>Status</th><th>Submitted</th><th>Actions</th></tr></thead>
      <tbody>
        ${claims
          .map(
            (claim) => `<tr>
              <td><a href="/item.html?id=${claim.item}">${escapeHtml(claim.itemTitle)}</a></td>
              <td>${escapeHtml(claim.claimantName)}<br><small>${escapeHtml(claim.claimantEmail)}</small></td>
              <td style="max-width:300px">${escapeHtml(claim.message).slice(0, 100)}…</td>
              <td>${statusBadge(claim.status)}</td>
              <td>${timeAgo(claim.createdAt)}</td>
              <td>
                ${
                  claim.status === 'pending'
                    ? `<button class="btn btn-success btn-sm" data-approve="${claim.id}">Approve</button>
                       <button class="btn btn-danger btn-sm" data-reject="${claim.id}">Reject</button>`
                    : `<span class="field-hint">${claim.reviewedBy ? `by ${escapeHtml(claim.reviewedBy)}` : '—'}</span>`
                }
              </td>
            </tr>`
          )
          .join('')}
      </tbody></table></div>`;
}

async function renderClaims() {
  const res = await api.adminClaims(claimFilter.value);
  claimsCache = res.data;
  tabPanel.innerHTML = claimsTable(claimsCache);
  tabPanel.querySelectorAll('button[data-approve]').forEach((btn) =>
    btn.addEventListener('click', () => review(btn.dataset.approve, 'approved'))
  );
  tabPanel.querySelectorAll('button[data-reject]').forEach((btn) =>
    btn.addEventListener('click', () => review(btn.dataset.reject, 'rejected'))
  );
}

async function review(claimId, status) {
  try {
    await api.reviewClaim(claimId, { status });
    toast(`Claim ${status}.`, 'success');
    await refreshAll();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function renderUsers() {
  const res = await api.adminUsers();
  if (!res.data.length) return;
  tabPanel.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Student ID</th><th>Joined</th></tr></thead>
      <tbody>
        ${res.data
          .map(
            (u) => `<tr>
              <td>${escapeHtml(u.name)}</td>
              <td>${escapeHtml(u.email)}</td>
              <td>${u.role === 'admin' ? '<span class="badge badge-soft">admin</span>' : '<span class="badge badge-open">student</span>'}</td>
              <td>${escapeHtml(u.studentId || '—')}</td>
              <td>${formatDate(u.createdAt)}</td>
            </tr>`
          )
          .join('')}
      </tbody></table></div>`;
}

async function refreshAll() {
  const stats = await api.adminStats();
  renderStats(stats.data.totals);
  renderCharts(stats.data.breakdowns);
  if (activeTab === 'items') await renderItems();
  else if (activeTab === 'claims') await renderClaims();
  else await renderUsers();
}

tabsEl.addEventListener('click', async (event) => {
  const tab = event.target.closest('.tab');
  if (!tab) return;
  activeTab = tab.dataset.tab;
  tabsEl.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
  claimsToolbar.style.display = activeTab === 'claims' ? 'flex' : 'none';
  tabPanel.innerHTML = '<div class="skeleton" style="height:200px"></div>';
  if (activeTab === 'items') await renderItems();
  else if (activeTab === 'claims') await renderClaims();
  else await renderUsers();
});

claimFilter.addEventListener('change', renderClaims);

(async function init() {
  const user = await requireUser();
  if (!user) return;
  if (user.role !== 'admin') {
    document.getElementById('stat-grid').innerHTML =
      '<div class="alert alert-error" style="grid-column:1/-1">Administrator access is required to view this page.</div>';
    await renderHeader('');
    return;
  }
  await renderHeader('admin');
  try {
    await refreshAll();
  } catch (err) {
    tabPanel.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
})();

/**
 * Student dashboard: statistics, tabbed tables for listings / claims and two
 * small CSS bar charts.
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
const charts = { status: document.getElementById('chart-status'), category: document.getElementById('chart-category') };
const tabsEl = document.getElementById('tabs');

let state = null;
let activeTab = 'listings';

function renderStats(stats) {
  const cards = [
    { label: 'My listings', value: stats.myListings, note: `${stats.openListings} still open` },
    { label: 'Items returned', value: stats.returnedListings, note: 'closed successfully' },
    { label: 'My claims', value: stats.myClaims, note: 'submitted on other listings' },
    { label: 'Claims to review', value: stats.pendingClaimsReceived, note: 'waiting on my listings' }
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

function listingsTable(items) {
  if (!items.length) {
    return emptyState('No listings yet', 'Report a lost or found item to get started.',
      '<a class="btn btn-primary" href="/report.html">Report an item</a>');
  }
  return `<div class="table-wrap"><table>
      <thead><tr><th>Item</th><th>Type</th><th>Category</th><th>Location</th><th>Date</th><th>Status</th><th>Claims</th><th></th></tr></thead>
      <tbody>
        ${items
          .map(
            (item) => `<tr>
              <td><a href="/item.html?id=${item.id}">${escapeHtml(item.title)}</a></td>
              <td>${typeBadge(item.type)}</td>
              <td>${escapeHtml(item.category)}</td>
              <td>${escapeHtml(item.location)}</td>
              <td>${formatDate(item.date)}</td>
              <td>${statusBadge(item.status)}</td>
              <td>${item.claimCount || 0}</td>
              <td><a class="btn btn-outline btn-sm" href="/item.html?id=${item.id}">Manage</a></td>
            </tr>`
          )
          .join('')}
      </tbody></table></div>`;
}

function claimsTable(claims, mode) {
  if (!claims.length) {
    return emptyState(
      mode === 'mine' ? 'No claims submitted' : 'No claims received',
      mode === 'mine'
        ? 'When you spot your item in a found listing, open it and submit a claim.'
        : 'Claims on your listings will appear here for approval.'
    );
  }
  return `<div class="table-wrap"><table>
      <thead><tr><th>Item</th><th>${mode === 'mine' ? 'Reporter' : 'Claimant'}</th><th>Message</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
      <tbody>
        ${claims
          .map(
            (claim) => `<tr>
              <td><a href="/item.html?id=${claim.item}">${escapeHtml(claim.itemTitle)}</a></td>
              <td>${escapeHtml(mode === 'mine' ? claim.claimantName : claim.claimantName)}</td>
              <td style="max-width:320px">${escapeHtml(claim.message).slice(0, 110)}…</td>
              <td>${statusBadge(claim.status)}</td>
              <td>${timeAgo(claim.createdAt)}</td>
              <td>
                ${
                  mode === 'received' && claim.status === 'pending'
                    ? `<button class="btn btn-success btn-sm" data-approve="${claim.id}">Approve</button>
                       <button class="btn btn-danger btn-sm" data-reject="${claim.id}">Reject</button>`
                    : `<a class="btn btn-outline btn-sm" href="/item.html?id=${claim.item}">Open</a>`
                }
              </td>
            </tr>`
          )
          .join('')}
      </tbody></table></div>`;
}

function renderTab() {
  const d = state;
  if (activeTab === 'listings') tabPanel.innerHTML = listingsTable(d.myListings);
  else if (activeTab === 'claims') tabPanel.innerHTML = claimsTable(d.myClaims, 'mine');
  else {
    tabPanel.innerHTML = claimsTable(d.receivedClaims, 'received');
    tabPanel.querySelectorAll('button[data-approve]').forEach((btn) =>
      btn.addEventListener('click', () => review(btn.dataset.approve, 'approved'))
    );
    tabPanel.querySelectorAll('button[data-reject]').forEach((btn) =>
      btn.addEventListener('click', () => review(btn.dataset.reject, 'rejected'))
    );
  }
}

async function review(claimId, status) {
  try {
    await api.reviewClaim(claimId, { status });
    toast(`Claim ${status}.`, 'success');
    await load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function renderCharts(chartData) {
  const toRows = (obj) => Object.entries(obj).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  charts.status.innerHTML = barChart(toRows(chartData.listingStatus));
  charts.category.innerHTML = barChart(toRows(chartData.listingCategory), { variant: 'teal' });
}

async function load() {
  try {
    const res = await api.dashboard();
    state = res.data;
    renderStats(state.stats);
    renderCharts(state.charts);
    renderTab();
  } catch (err) {
    tabPanel.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

tabsEl.addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (!tab) return;
  activeTab = tab.dataset.tab;
  tabsEl.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
  renderTab();
});

(async function init() {
  const user = await requireUser();
  if (!user) return;
  document.getElementById('greeting').textContent = `Hello, ${user.name.split(' ')[0]}`;
  document.getElementById('subtitle').textContent =
    'Your listings, your claims and the claims waiting for your review.';
  await renderHeader('dashboard');
  await load();
})();

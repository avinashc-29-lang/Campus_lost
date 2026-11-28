/**
 * Item detail page: listing information, claim submission, and - for the
 * reporter or an administrator - claim review and status management.
 */
import { api } from './api.js';
import {
  renderHeader,
  escapeHtml,
  formatDate,
  timeAgo,
  statusBadge,
  typeBadge,
  itemImage,
  toast,
  queryParam,
  emptyState,
  setCurrentUser
} from './ui.js';

const itemId = queryParam('id');
const root = document.getElementById('item-root');
const claimsRoot = document.getElementById('claims-root');
const pageAlert = document.getElementById('page-alert');

let currentUser = null;
let currentItem = null;

function renderItem(item, permissions, claims) {
  const isOwner = permissions.canManage;

  root.innerHTML = `
    <div class="section-head">
      <div>
        <div style="display:flex; gap:.5rem; align-items:center; margin-bottom:.5rem; flex-wrap:wrap">
          ${typeBadge(item.type)} ${statusBadge(item.status)}
          <span class="badge badge-soft">${escapeHtml(item.category)}</span>
        </div>
        <h1 style="font-size:1.6rem; margin-bottom:.2rem">${escapeHtml(item.title)}</h1>
        <p style="margin:0">Reported ${timeAgo(item.createdAt)} by ${escapeHtml(item.reporterName)}</p>
      </div>
      <a class="btn btn-outline btn-sm" href="/index.html">← Back to listings</a>
    </div>

    <div class="detail-grid">
      <div>
        <div class="detail-media">
          <img src="${escapeHtml(itemImage(item))}" alt="${escapeHtml(item.title)}">
        </div>
        <div class="panel" style="margin-top:1.1rem">
          <h3>Description</h3>
          <p style="margin-bottom:0">${escapeHtml(item.description)}</p>
        </div>
      </div>

      <aside>
        <div class="panel">
          <h3>Listing details</h3>
          <dl class="meta-list">
            <div><dt>Type</dt><dd>${item.type === 'lost' ? 'Lost item' : 'Found item'}</dd></div>
            <div><dt>Category</dt><dd>${escapeHtml(item.category)}</dd></div>
            <div><dt>Location</dt><dd>${escapeHtml(item.location)}</dd></div>
            <div><dt>Date</dt><dd>${formatDate(item.date)}</dd></div>
            <div><dt>Reported on</dt><dd>${formatDate(item.createdAt, true)}</dd></div>
            <div><dt>Reporter</dt><dd>${escapeHtml(item.reporterName)}</dd></div>
            <div><dt>Contact</dt><dd>${item.contact ? escapeHtml(item.contact) : '<span class="field-hint">Contact through a claim</span>'}</dd></div>
            <div><dt>Claims</dt><dd>${item.claimCount || 0}</dd></div>
          </dl>

          ${
            isOwner
              ? `<div style="margin-top:1rem; border-top:1px solid var(--line); padding-top:1rem">
                   <label class="field-hint" for="status-select">Update listing status</label>
                   <div style="display:flex; gap:.5rem; margin-top:.4rem">
                     <select id="status-select">
                       ${['open', 'claimed', 'returned', 'archived']
                         .map((s) => `<option value="${s}" ${s === item.status ? 'selected' : ''}>${s}</option>`)
                         .join('')}
                     </select>
                     <button class="btn btn-outline btn-sm" id="save-status">Save</button>
                   </div>
                   <button class="btn btn-danger btn-sm" id="delete-item" style="margin-top:.7rem">Delete listing</button>
                 </div>`
              : ''
          }
        </div>

        ${
          permissions.canClaim
            ? `<div class="panel">
                 <h3>This is mine — submit a claim</h3>
                 <form id="claim-form">
                   <div class="field" style="margin-bottom:.7rem">
                     <label for="claim-message">Why does this belong to you?</label>
                     <textarea id="claim-message" required minlength="10" maxlength="1000"
                       placeholder="Describe the item, where you lost it and any details only the owner would know."></textarea>
                   </div>
                   <div class="field" style="margin-bottom:.9rem">
                     <label for="claim-proof">Proof (optional)</label>
                     <input type="text" id="claim-proof" maxlength="1000" placeholder="Serial number, engraving, receipt…">
                   </div>
                   <button class="btn btn-primary" type="submit" id="claim-submit">Submit claim</button>
                 </form>
               </div>`
            : !currentUser
              ? `<div class="panel"><p style="margin:0"><a href="/login.html">Log in</a> to submit a claim on this item.</p></div>`
              : ''
        }
      </aside>
    </div>`;

  // Owner controls
  const saveStatus = document.getElementById('save-status');
  if (saveStatus) {
    saveStatus.addEventListener('click', async () => {
      const status = document.getElementById('status-select').value;
      try {
        await api.updateItem(item.id, { status });
        toast('Listing status updated.', 'success');
        load();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  const deleteBtn = document.getElementById('delete-item');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (!window.confirm('Delete this listing and all its claims? This cannot be undone.')) return;
      try {
        await api.deleteItem(item.id);
        toast('Listing deleted.', 'success');
        setTimeout(() => (window.location.href = '/dashboard.html'), 600);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  // Claim form
  const claimForm = document.getElementById('claim-form');
  if (claimForm) {
    claimForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const message = document.getElementById('claim-message').value.trim();
      if (message.length < 10) return toast('Please describe why the item is yours (10+ characters).', 'error');
      const btn = document.getElementById('claim-submit');
      btn.disabled = true;
      btn.textContent = 'Submitting…';
      try {
        await api.createClaim(item.id, {
          message,
          proof: document.getElementById('claim-proof').value.trim()
        });
        toast('Claim submitted. The reporter will review it.', 'success');
        load();
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Submit claim';
      }
    });
  }

  renderClaims(claims, isOwner, item);
}

function renderClaims(claims, isOwner, item) {
  if (!claims.length) {
    claimsRoot.innerHTML = '';
    return;
  }

  claimsRoot.innerHTML = `
    <div class="panel" style="margin-top:1.2rem">
      <div class="panel-head">
        <h3>${isOwner ? 'Claims received' : 'Your claim on this item'} (${claims.length})</h3>
      </div>
      ${claims
        .map(
          (claim) => `
        <div class="claim-card" data-claim="${claim.id}">
          <div class="claim-head">
            <strong>${escapeHtml(claim.claimantName)}</strong>
            <span>${statusBadge(claim.status)}</span>
          </div>
          <p>${escapeHtml(claim.message)}</p>
          ${claim.proof ? `<p class="field-hint" style="margin:0">Proof: ${escapeHtml(claim.proof)}</p>` : ''}
          <p class="field-hint" style="margin:.4rem 0 0">Submitted ${timeAgo(claim.createdAt)}${
            claim.reviewedBy ? ` · reviewed by ${escapeHtml(claim.reviewedBy)}` : ''
          }</p>
          ${claim.reviewNote ? `<p class="field-hint" style="margin:.2rem 0 0">Note: ${escapeHtml(claim.reviewNote)}</p>` : ''}
          ${
            isOwner && claim.status === 'pending'
              ? `<div class="claim-actions">
                   <button class="btn btn-success btn-sm" data-action="approve" data-id="${claim.id}">Approve</button>
                   <button class="btn btn-danger btn-sm" data-action="reject" data-id="${claim.id}">Reject</button>
                 </div>`
              : ''
          }
          ${
            !isOwner && claim.status === 'pending'
              ? `<div class="claim-actions">
                   <button class="btn btn-outline btn-sm" data-action="withdraw" data-id="${claim.id}">Withdraw claim</button>
                 </div>`
              : ''
          }
        </div>`
        )
        .join('')}
    </div>`;

  claimsRoot.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const { action, id } = btn.dataset;
      btn.disabled = true;
      try {
        if (action === 'withdraw') {
          await api.withdrawClaim(id);
          toast('Claim withdrawn.', 'success');
        } else {
          await api.reviewClaim(id, { status: action === 'approve' ? 'approved' : 'rejected' });
          toast(`Claim ${action === 'approve' ? 'approved' : 'rejected'}.`, 'success');
        }
        load();
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });
  });
}

async function load() {
  try {
    const res = await api.getItem(itemId);
    currentItem = res.data;
    renderItem(res.data, res.permissions, res.claims);
    pageAlert.innerHTML = '';
  } catch (err) {
    root.innerHTML = emptyState('Item not available', err.message, '<a class="btn btn-primary" href="/index.html">Back to listings</a>');
    claimsRoot.innerHTML = '';
  }
}

(async function init() {
  if (!itemId) {
    root.innerHTML = emptyState('No item selected', 'Open a listing from the home page.');
    return;
  }
  currentUser = await renderHeader('');
  setCurrentUser(currentUser);
  await load();
})();

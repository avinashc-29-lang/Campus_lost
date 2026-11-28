/**
 * Report-an-item page.
 * Handles optional image upload (multipart), POSTs the listing and renders the
 * duplicate-alert custom feature returned by the API.
 */
import { api } from './api.js';
import { CATEGORIES, LOCATIONS } from './constants.js';
import { renderHeader, requireUser, escapeHtml, toast, formatDate, itemImage, typeBadge } from './ui.js';

const form = document.getElementById('report-form');
const alertSlot = document.getElementById('form-alert');
const duplicateSlot = document.getElementById('duplicate-slot');
const submitBtn = document.getElementById('submit-btn');
const descField = document.getElementById('description');
const descCount = document.getElementById('desc-count');

function showError(message, fieldErrors = []) {
  const list = fieldErrors.length
    ? `<ul style="margin:.4rem 0 0 1rem; padding:0">${fieldErrors
        .map((e) => `<li><strong>${escapeHtml(e.field)}</strong>: ${escapeHtml(e.message)}</li>`)
        .join('')}</ul>`
    : '';
  alertSlot.innerHTML = `<div class="alert alert-error">${escapeHtml(message)}${list}</div>`;
  alertSlot.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderDuplicates(items) {
  if (!items || !items.length) {
    duplicateSlot.innerHTML = '';
    return;
  }
  duplicateSlot.innerHTML = `
    <div class="alert alert-warn">
      <strong>Possible match found (${items.length}).</strong>
      Another listing looks like the same item. Check it before you wait for a new report —
      you may be able to contact the reporter directly.
    </div>
    <div class="grid">
      ${items
        .map(
          (item) => `
        <article class="item-card">
          <div class="item-media">
            <img src="${escapeHtml(itemImage(item))}" alt="${escapeHtml(item.title)}">
            <span class="media-badge">${typeBadge(item.type)}</span>
          </div>
          <div class="item-body">
            <h3 class="item-title"><a href="/item.html?id=${item.id}">${escapeHtml(item.title)}</a></h3>
            <div class="item-meta">
              <span>📍 ${escapeHtml(item.location)}</span>
              <span>🗓 ${formatDate(item.date)}</span>
            </div>
            <div class="item-foot">
              <span class="badge badge-soft">Match ${Math.round(item.matchScore * 100)}%</span>
              <a class="btn btn-outline btn-sm" href="/item.html?id=${item.id}">Open listing</a>
            </div>
          </div>
        </article>`
        )
        .join('')}
    </div>`;
}

descField.addEventListener('input', () => {
  descCount.textContent = `${descField.value.length} / 2000 characters`;
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertSlot.innerHTML = '';

  const payload = {
    type: form.querySelector('input[name="type"]:checked').value,
    title: form.title.value.trim(),
    category: form.category.value,
    location: form.location.value,
    date: form.date.value,
    contact: form.contact.value.trim(),
    description: descField.value.trim(),
    imageUrl: ''
  };

  if (payload.title.length < 3) return showError('Item name must be at least 3 characters.');
  if (payload.description.length < 10) return showError('Please describe the item in at least 10 characters.');
  if (!payload.date) return showError('Please choose the date you lost or found the item.');
  if (!payload.category || !payload.location) return showError('Please select a category and a location.');

  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting…';

  try {
    // 1. Optional image upload first.
    const file = document.getElementById('image').files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) throw new Error('The image is larger than 2 MB. Please choose a smaller photo.');
      const formData = new FormData();
      formData.append('image', file);
      const uploaded = await api.upload('/uploads', formData);
      payload.imageUrl = uploaded.url;
    }

    // 2. Create the listing.
    const res = await api.createItem(payload);

    // 3. Custom feature: duplicate alerts.
    renderDuplicates(res.duplicateAlerts || []);

    toast(
      res.duplicateAlerts && res.duplicateAlerts.length
        ? 'Report saved. We found a possible match — see the alert below.'
        : 'Report saved successfully.',
      'success'
    );

    if (res.duplicateAlerts && res.duplicateAlerts.length) {
      // Keep the entered details on screen so the student can compare them
      // with the suggested listing.
      duplicateSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      form.reset();
      descCount.textContent = '0 / 2000 characters';
      setTimeout(() => (window.location.href = `/item.html?id=${res.data.id}`), 900);
    }
  } catch (err) {
    showError(err.message || 'Could not submit the report.', (err.payload && err.payload.errors) || []);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit report';
  }
});

(async function init() {
  const user = await requireUser();
  if (!user) return;
  renderHeader('report');

  CATEGORIES.forEach((c) => document.getElementById('category').insertAdjacentHTML('beforeend', `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`));
  LOCATIONS.forEach((l) => document.getElementById('location').insertAdjacentHTML('beforeend', `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`));

  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('date').value = today;
  document.getElementById('date').max = today;
})();

/**
 * Login page: client-side validation, Fetch API call, error surfacing and
 * redirect back to the page the user originally requested.
 */
import { api } from './api.js';
import { renderHeader, setCurrentUser, escapeHtml, queryParam, toast } from './ui.js';

const form = document.getElementById('login-form');
const alertSlot = document.getElementById('form-alert');
const submitBtn = document.getElementById('submit-btn');

function showError(message) {
  alertSlot.innerHTML = `<div class="alert alert-error">${escapeHtml(message)}</div>`;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertSlot.innerHTML = '';

  const email = form.email.value.trim();
  const password = form.password.value;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError('Please enter a valid email address.');
    return;
  }
  if (!password || password.length < 8) {
    showError('Password must be at least 8 characters long.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Logging in…';

  try {
    const res = await api.login(email, password);
    setCurrentUser(res.user);
    toast(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
    const next = queryParam('next');
    const target = res.user.role === 'admin' ? '/admin.html' : next || '/dashboard.html';
    setTimeout(() => (window.location.href = target), 450);
  } catch (err) {
    showError(err.message || 'Unable to log in. Please try again.');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Log in';
  }
});

renderHeader('');

/** Registration page. */
import { api } from './api.js';
import { renderHeader, setCurrentUser, escapeHtml, toast } from './ui.js';

const form = document.getElementById('register-form');
const alertSlot = document.getElementById('form-alert');
const submitBtn = document.getElementById('submit-btn');

const showError = (message, fieldErrors = []) => {
  const list = fieldErrors.length
    ? `<ul style="margin:.4rem 0 0 1rem; padding:0">${fieldErrors
        .map((e) => `<li>${escapeHtml(e.message)}</li>`)
        .join('')}</ul>`
    : '';
  alertSlot.innerHTML = `<div class="alert alert-error">${escapeHtml(message)}${list}</div>`;
};

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertSlot.innerHTML = '';

  const payload = {
    name: form.name.value.trim(),
    email: form.email.value.trim(),
    studentId: form.studentId.value.trim(),
    password: form.password.value
  };

  if (payload.name.length < 3) return showError('Please enter your full name (at least 3 characters).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return showError('Please enter a valid email address.');
  if (payload.password.length < 8) return showError('Password must be at least 8 characters long.');
  if (!/[A-Za-z]/.test(payload.password) || !/[0-9]/.test(payload.password)) {
    return showError('Password must contain at least one letter and one number.');
  }
  if (payload.password !== form.confirm.value) return showError('The two passwords do not match.');

  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account…';

  try {
    const res = await api.register(payload);
    setCurrentUser(res.user);
    toast('Account created. Welcome to the portal!', 'success');
    setTimeout(() => (window.location.href = '/dashboard.html'), 500);
  } catch (err) {
    showError(err.message || 'Registration failed. Please try again.', (err.payload && err.payload.errors) || []);
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create account';
  }
});

renderHeader('');

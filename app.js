/**
 * app.js — Profile Card Logic
 * Features: LocalStorage auto-save, JSON export, JSON import,
 *           profile picture upload (base64), inline field editing
 */

'use strict';

/* ── Constants ──────────────────────────────────────────── */
const STORAGE_KEY = 'profileCard_v1';
const DEFAULT_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%231e1e25'/%3E%3Ccircle cx='50' cy='38' r='22' fill='%23444450'/%3E%3Cellipse cx='50' cy='96' rx='34' ry='28' fill='%23444450'/%3E%3C/svg%3E";

/* ── DOM References ──────────────────────────────────────── */
const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

const avatarImg      = $('avatar');
const fileInput      = $('fileInput');
const jsonImportInput = $('jsonImportInput');
const saveDot        = $('saveDot');
const saveLabel      = $('saveLabel');
const editBtn        = $('editBtn');
let toastTimer       = null;
let saveTimer        = null;
let isEditing        = false;

/* ── Data Schema ─────────────────────────────────────────── */
const FIELDS = [
  { id: 'fieldName',       selector: '#fieldName',       key: 'name'       },
  { id: 'fieldBlood',      selector: '#fieldBlood',      key: 'bloodGroup' },
  { id: 'fieldFather',     selector: '#fieldFather',     key: 'fatherName' },
  { id: 'fieldMother',     selector: '#fieldMother',     key: 'motherName' },
  { id: 'fieldDob',        selector: '#fieldDob',        key: 'dob'        },
  { id: 'fieldContact',    selector: '#fieldContact',    key: 'contact'    },
];

/* ── Toast ───────────────────────────────────────────────── */
function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

/* ── Save Indicator ──────────────────────────────────────── */
function flashSaved(label = 'Saved ✓') {
  saveDot.classList.add('active');
  saveLabel.textContent = label;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveDot.classList.remove('active');
    saveLabel.textContent = 'Auto-saved';
  }, 2000);
}

/* ── Read current card data ──────────────────────────────── */
function readCardData() {
  const data = {};
  FIELDS.forEach(f => {
    const el = document.querySelector(f.selector);
    data[f.key] = el ? el.innerText.trim() : '';
  });
  data.avatar = avatarImg.src.startsWith('data:image/')
    ? avatarImg.src
    : '';
  return data;
}

/* ── Apply data to card ──────────────────────────────────── */
function applyCardData(data) {
  if (!data || typeof data !== 'object') return;
  FIELDS.forEach(f => {
    const el = document.querySelector(f.selector);
    if (el && data[f.key] !== undefined && data[f.key] !== '') {
      el.innerText = data[f.key];
    }
  });
  if (data.avatar && data.avatar.startsWith('data:image/')) {
    avatarImg.src = data.avatar;
  } else {
    avatarImg.src = DEFAULT_AVATAR;
  }
}

/* ── LocalStorage ────────────────────────────────────────── */
function saveToStorage() {
  try {
    const data = readCardData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    flashSaved();
  } catch (err) {
    if (err.name === 'QuotaExceededError') {
      // Storage full — save without avatar image
      try {
        const data = readCardData();
        data.avatar = '';
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        showToast('⚠️ Storage full — profile photo not saved');
      } catch (e) {
        showToast('❌ Could not save — storage unavailable');
      }
    }
  }
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      applyCardData(data);
      flashSaved('Loaded ✓');
    }
  } catch (err) {
    console.warn('Could not load from localStorage:', err);
  }
}

function clearStorage() {
  if (!confirm('Clear all locally saved data?\nThis will reset the card to defaults.')) return;
  localStorage.removeItem(STORAGE_KEY);
  // Reset fields to default
  fetch('data.json')
    .then(r => r.json())
    .then(defaults => {
      applyCardData(defaults);
      avatarImg.src = DEFAULT_AVATAR;
      showToast('🗑️ Data cleared — defaults restored');
      saveLabel.textContent = 'No saved data';
      saveDot.classList.remove('active');
    })
    .catch(() => {
      // If fetch fails (e.g. opened as file://), just reload
      location.reload();
    });
}

/* ── Export JSON ─────────────────────────────────────────── */
function exportJSON() {
  const data = readCardData();
  // Optionally strip avatar to keep file small — keep it for full backup
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'profile-card.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📥 Exported as profile-card.json');
}

/* ── Import JSON ─────────────────────────────────────────── */
function triggerImport() {
  jsonImportInput.click();
}

jsonImportInput.addEventListener('change', function (e) {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.name.endsWith('.json') && file.type !== 'application/json') {
    showToast('❌ Please select a .json file');
    return;
  }

  const reader = new FileReader();
  reader.onload = function (ev) {
    try {
      const data = JSON.parse(ev.target.result);
      // Validate that it looks like our schema
      if (typeof data !== 'object' || !data.name) {
        showToast('❌ Invalid profile JSON file');
        return;
      }
      applyCardData(data);
      saveToStorage();
      showToast('✅ Profile imported successfully');
    } catch (err) {
      showToast('❌ Could not parse JSON file');
    }
  };
  reader.readAsText(file);
  // Reset so same file can be re-imported
  e.target.value = '';
});

/* ── Profile Picture Upload ──────────────────────────────── */
fileInput.addEventListener('change', function (e) {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('❌ Please select an image file');
    return;
  }

  const reader = new FileReader();
  reader.onload = function (ev) {
    avatarImg.src = ev.target.result;
    saveToStorage();
    showToast('📸 Profile photo updated');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});

/* ── Edit Mode ───────────────────────────────────────────── */
function enableEditMode() {
  isEditing = true;
  FIELDS.forEach(f => {
    const el = document.querySelector(f.selector);
    if (el) {
      el.contentEditable = 'true';
      el.setAttribute('data-original', el.innerText);
    }
  });

  editBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path fill-rule="evenodd" d="M19.916 4.626a.75.75 0 01.208 1.04l-9 13.5a.75.75 0 01-1.154.114l-6-6a.75.75 0 011.06-1.06l5.353 5.353 8.493-12.739a.75.75 0 011.04-.208z" clip-rule="evenodd"/>
    </svg>
    Save Changes`;
  editBtn.classList.add('active');
  editBtn.onclick = saveEditMode;

  // Focus first field
  const firstField = document.querySelector('#fieldName');
  if (firstField) {
    firstField.focus();
    // Move cursor to end
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(firstField);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

function saveEditMode() {
  isEditing = false;
  FIELDS.forEach(f => {
    const el = document.querySelector(f.selector);
    if (el) {
      el.contentEditable = 'false';
      // Trim whitespace from edited content
      el.innerText = el.innerText.trim() || el.getAttribute('data-original') || '';
      el.removeAttribute('data-original');
    }
  });

  editBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path d="M21.731 2.269a2.625 2.625 0 00-3.712 0l-1.157 1.157 3.712 3.712 1.157-1.157a2.625 2.625 0 000-3.712zM19.513 8.199l-3.712-3.712-12.15 12.15a5.25 5.25 0 00-1.32 2.214l-.8 2.685a.75.75 0 00.933.933l2.685-.8a5.25 5.25 0 002.214-1.32L19.513 8.2z"/>
    </svg>
    Edit Details`;
  editBtn.classList.remove('active');
  editBtn.onclick = enableEditMode;

  saveToStorage();
  showToast('✅ Changes saved');
}

/* ── Keyboard shortcuts ──────────────────────────────────── */
document.addEventListener('keydown', function (e) {
  // Ctrl/Cmd + S → save
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (isEditing) saveEditMode();
    else saveToStorage();
  }
  // Escape → cancel edit
  if (e.key === 'Escape' && isEditing) {
    // Restore originals
    FIELDS.forEach(f => {
      const el = document.querySelector(f.selector);
      if (el) {
        const orig = el.getAttribute('data-original');
        if (orig) el.innerText = orig;
        el.contentEditable = 'false';
        el.removeAttribute('data-original');
      }
    });
    isEditing = false;
    editBtn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.731 2.269a2.625 2.625 0 00-3.712 0l-1.157 1.157 3.712 3.712 1.157-1.157a2.625 2.625 0 000-3.712zM19.513 8.199l-3.712-3.712-12.15 12.15a5.25 5.25 0 00-1.32 2.214l-.8 2.685a.75.75 0 00.933.933l2.685-.8a5.25 5.25 0 002.214-1.32L19.513 8.2z"/>
      </svg>
      Edit Details`;
    editBtn.classList.remove('active');
    editBtn.onclick = enableEditMode;
    showToast('✏️ Edit cancelled');
  }
});

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', function () {
  // Try to load from localStorage first
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    loadFromStorage();
  } else {
    // Load defaults from data.json
    fetch('data.json')
      .then(r => r.json())
      .then(defaults => applyCardData(defaults))
      .catch(() => {
        // data.json not accessible (file:// protocol) — use inline defaults
        console.info('data.json not loaded; using inline defaults.');
      });
  }

  // Wire up edit button
  editBtn.onclick = enableEditMode;
});

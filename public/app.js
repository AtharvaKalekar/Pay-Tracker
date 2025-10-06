// Attach Authorization header from stored Firebase ID token (if available)
export async function authFetch(input, init={}){
  const token = localStorage.getItem('idToken');
  const role = localStorage.getItem('role');
  const headers = new Headers(init.headers||{});
  if(token) headers.set('Authorization', 'Bearer ' + token);
  if(role) headers.set('X-Role', role);
  return fetch(input, { ...init, headers });
}

// Toasts
export function showToast(message, variant='info'){
  let host = document.getElementById('toast');
  if(!host){ host = document.createElement('div'); host.id='toast'; host.className='toast'; document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = 'item';
  el.textContent = message;
  if(variant==='success') el.style.borderLeftColor = 'var(--success)';
  if(variant==='warning') el.style.borderLeftColor = 'var(--warning)';
  if(variant==='danger') el.style.borderLeftColor = 'var(--danger)';
  host.appendChild(el);
  setTimeout(()=>{ el.remove(); }, 3000);
}

// Loading overlay
export function setLoading(show){
  let ov = document.getElementById('overlay');
  if(!ov){
    ov = document.createElement('div');
    ov.id='overlay';
    ov.className='overlay';
    ov.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(ov);
  }
  if(show){ ov.classList.add('show'); } else { ov.classList.remove('show'); }
}

// Theme: light/dark with persistence
const THEME_KEY = 'theme';
export function applyTheme(theme){
  const root = document.documentElement;
  const t = theme === 'dark' ? 'dark' : 'light';
  root.setAttribute('data-theme', t);
  try { localStorage.setItem(THEME_KEY, t); } catch {}
}

export function initTheme(){
  let theme = 'light';
  try {
    theme = localStorage.getItem(THEME_KEY) || theme;
  } catch {}
  if(!theme && window.matchMedia){
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  applyTheme(theme);
}

export function toggleTheme(){
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

export function getCurrentTheme(){
  return document.documentElement.getAttribute('data-theme') || 'light';
}

// Logout helper: sign out from Firebase if present, clear token, then redirect
export async function logout(){
  try {
    const { getAuth, signOut } = await import('https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js');
    try { await signOut(getAuth()); } catch {}
  } catch {}
  try { localStorage.removeItem('idToken'); } catch {}
  window.location.href = '/index.html';
}



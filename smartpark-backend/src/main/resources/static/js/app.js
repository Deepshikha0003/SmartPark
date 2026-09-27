SmartPark.Utils = SmartPark.Utils || {};
SmartPark.Utils.escapeHtml = function(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

SmartPark.App = {
  init() {
    this.initTheme();
    SmartPark.Router.init();
  },

  initTheme() {
    const saved = localStorage.getItem('sp_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('sp_theme', next);
  },

  toast(msg, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icon = type === 'success' ? '✓' : (type === 'error' ? '✕' : 'ℹ');
    const iconSpan = document.createElement('span');
    iconSpan.textContent = icon;
    const msgSpan = document.createElement('span');
    msgSpan.textContent = msg;
    toast.appendChild(iconSpan);
    toast.appendChild(msgSpan);
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  },

  toggleMobileNav() {
    const sb = document.querySelector('.portal-sidebar');
    const bd = document.querySelector('.mobile-backdrop');
    if (sb) sb.classList.toggle('open');
    if (bd) bd.classList.toggle('open');
  },

  closeMobileNav() {
    const sb = document.querySelector('.portal-sidebar');
    const bd = document.querySelector('.mobile-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('open');
  },

  renderDeckBay(s) {
    const isAvail = s.status === 'AVAILABLE';
    const isMaint = s.status === 'MAINTENANCE';
    const color = isAvail ? 'var(--green)' : (isMaint ? 'var(--red)' : 'var(--amber)');
    const bgClass = isAvail ? 'avail' : (isMaint ? 'maint' : 'booked');
    const badgeText = isAvail ? 'AVAILABLE' : (isMaint ? 'MAINTENANCE' : 'OCCUPIED');
    const badgeBg = isAvail ? 'var(--green-bg)' : (isMaint ? 'var(--red-bg)' : 'var(--amber-bg)');
    const border = isAvail ? 'var(--green-line)' : (isMaint ? 'var(--red-line)' : 'var(--amber-line)');

    return `
      <div class="deck-bay ${bgClass}" style="border:1.5px solid ${border};">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="deck-bay-id">Bay ${s.id}</span>
          <span style="font-size:10px; font-weight:700; color:${color}; background:${badgeBg}; padding:2px 6px; border-radius:var(--radius-xs); border:1px solid ${border};">
            ${badgeText}
          </span>
        </div>
        <div style="font-size:12px; color:var(--text-muted); display:flex; justify-content:space-between; margin:4px 0;">
          <span>Rate:</span>
          <strong style="color:var(--text-main);">₹${s.hourlyRate || 30}/hr</strong>
        </div>
        <div>
          ${isAvail
            ? `<a href="/register" class="btn btn-primary btn-sm" onclick="event.preventDefault(); Router.navigate('/register');" style="width:100%; min-height:28px; padding:4px 8px; font-size:11.5px;">Reserve →</a>`
            : `<button class="btn btn-secondary btn-sm" disabled style="width:100%; min-height:28px; padding:4px 8px; font-size:11.5px; opacity:0.65;">${isMaint ? 'In Service' : 'Parked'}</button>`
          }
        </div>
      </div>
    `;
  },

  async initPublicLanding() {
    try {
      const [slots, stats] = await Promise.all([
        SmartPark.Api.getPublicSlots().catch(() => []),
        SmartPark.Api.getDashboardStats().catch(() => null)
      ]);

      const availCount = stats ? stats.available : (slots ? slots.filter(s => s.status === 'AVAILABLE').length : 7);
      const totalCount = stats ? stats.totalSlots : (slots ? slots.length : 8);

      const upper = slots.slice(0, 4);
      const lower = slots.slice(4, 8);
      const upperEl = document.getElementById('landingDeckPreviewUpper');
      const lowerEl = document.getElementById('landingDeckPreviewLower');
      if (upperEl && upper.length > 0) upperEl.innerHTML = upper.map(s => this.renderDeckBay(s)).join('');
      if (lowerEl && lower.length > 0) lowerEl.innerHTML = lower.map(s => this.renderDeckBay(s)).join('');

      // Backward compatibility container
      const deck = document.getElementById('landingDeckPreview');
      if (deck && slots.length > 0) {
        deck.innerHTML = slots.map(s => this.renderDeckBay(s)).join('');
      }

      const telEl = document.getElementById('landingTelemetryInfo');
      if (telEl) telEl.innerText = `${availCount} of ${totalCount} Bays Open`;

      const searchAvailEl = document.getElementById('landingSearchAvail');
      if (searchAvailEl) searchAvailEl.innerText = availCount;

      const pubAvailEl = document.getElementById('pubAvailCount');
      if (pubAvailEl) pubAvailEl.innerText = availCount;

    } catch(e) {
      console.warn('Failed to initialize public landing:', e);
    }
  }
};

// Global backward compatibility bridges
window.App = SmartPark.App;
window.Router = SmartPark.Router;
window.Auth = SmartPark.Auth;
window.Session = SmartPark.Auth;
window.Api = SmartPark.Api;
window.CustomerApp = SmartPark.CustomerPage;
window.AdminApp = SmartPark.AdminPage;

document.addEventListener('DOMContentLoaded', () => {
  SmartPark.App.init();
});

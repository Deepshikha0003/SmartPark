/* SmartPark Active Session Banner & Live Timer Component */
window.SmartPark = window.SmartPark || {};
SmartPark.Components = SmartPark.Components || {};

SmartPark.Components.SessionBanner = {
  timerInterval: null,

  startLiveTimer(entryTimeStr, hourlyRate) {
    this.stopLiveTimer();
    if (!entryTimeStr) {
      return;
    }
    const entryDate = new Date(entryTimeStr).getTime();
    if (isNaN(entryDate)) {
      return;
    }

    const timerEl = document.getElementById('liveSessionTimer');
    const estFeeEl = document.getElementById('custLiveEstFee');

    const rate = (typeof hourlyRate === 'number' && hourlyRate > 0) ? hourlyRate : 30;

    const update = () => {
      const elapsedMs = Math.max(0, Date.now() - entryDate);
      const totalSec = Math.floor(elapsedMs / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;

      const pad = n => String(n).padStart(2, '0');
      if (timerEl) {
        timerEl.innerText = `${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
      }

      // Estimate fee based on started hours and actual rate
      if (estFeeEl) {
        const startedHours = Math.max(1, Math.ceil(totalSec / 3600));
        estFeeEl.innerText = `₹${startedHours * rate}`;
      }
    };

    update();
    this.timerInterval = setInterval(update, 1000);
  },

  stopLiveTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  },

  render(activeSessionArg, secondarySessionArg) {
    this.stopLiveTimer();

    // Safely extract genuine active session object
    let session = null;
    if (activeSessionArg && typeof activeSessionArg === 'object' && !Array.isArray(activeSessionArg)) {
      session = activeSessionArg;
    } else if (secondarySessionArg && typeof secondarySessionArg === 'object' && !Array.isArray(secondarySessionArg)) {
      session = secondarySessionArg;
    }

    if (!session) {
      return '';
    }

    // Required fields: valid bay/slotId and valid entryTime
    const bay = session.slotId || session.id;
    if (!bay || typeof bay !== 'string' || !bay.trim()) {
      return '';
    }

    const entryTime = session.entryTime;
    if (!entryTime) {
      return '';
    }

    const entryDate = new Date(entryTime);
    if (isNaN(entryDate.getTime())) {
      return '';
    }

    // If status field is present, it must be ACTIVE
    if (session.status && session.status !== 'ACTIVE') {
      return '';
    }

    const vehicle = session.vehicleNumber || 'Registered Vehicle';
    const formattedEntry = entryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const rate = (typeof session.hourlyRate === 'number' && session.hourlyRate > 0) ? session.hourlyRate : 30;
    const initialEst = (session.finalAmount != null && session.finalAmount > 0)
      ? `₹${Math.round(session.finalAmount)}`
      : `₹${rate}`;

    // Start timer only when all requirements are strictly met
    setTimeout(() => {
      this.startLiveTimer(entryTime, rate);
    }, 50);

    return `
      <div id="custActivePassBanner" class="active-pass-banner">
        <div class="active-pass-header">
          <div class="active-pass-title">
            <span class="live-pulse-dot"></span>
            ACTIVE PARKING SESSION — ${SmartPark.Config.DEMO_LOCATION.name}
          </div>
          <div style="display:flex; gap:10px;">
            <button class="btn btn-secondary btn-sm" onclick="SmartPark.CustomerPage.showDirectionsModal()" style="background:rgba(255,255,255,0.1); color:#fff; border-color:rgba(255,255,255,0.2);">
              🗺️ Directions
            </button>
            <button id="endSessionBtn" class="btn btn-danger btn-sm" onclick="SmartPark.CustomerPage.endSession('${bay}')">
              🛑 End Parking & Checkout
            </button>
          </div>
        </div>

        <div class="session-stats-grid">
          <div class="session-stat-card">
            <div class="session-stat-label">Assigned Bay</div>
            <div style="font-family:var(--font-head); font-size:24px; font-weight:800; color:#FFFFFF;">
              Bay ${bay}
            </div>
            <div style="font-size:11.5px; color:#94A3B8; margin-top:2px;">${SmartPark.Config.DEMO_LOCATION.deckName}</div>
          </div>

          <div class="session-stat-card">
            <div class="session-stat-label">Live Session Duration</div>
            <div id="liveSessionTimer" class="session-timer-val">00h 00m 00s</div>
            <div style="font-size:11.5px; color:#94A3B8; margin-top:2px;">Ticking in real-time</div>
          </div>

          <div class="session-stat-card">
            <div class="session-stat-label">Entry Timestamp</div>
            <div style="font-family:var(--font-mono); font-size:18px; font-weight:700; color:#FFFFFF; margin-top:3px;">
              ${formattedEntry}
            </div>
            <div style="font-size:11.5px; color:#94A3B8; margin-top:2px;">Vehicle: ${vehicle}</div>
          </div>

          <div class="session-stat-card">
            <div class="session-stat-label">Current Estimated Total</div>
            <div id="custLiveEstFee" style="font-family:var(--font-head); font-size:24px; font-weight:800; color:#34D399;">
              ${initialEst}
            </div>
            <div style="font-size:11px; color:#94A3B8; margin-top:2px;">₹${rate} / started hour rate</div>
          </div>
        </div>

        <div style="font-size:12.5px; color:#94A3B8; background:rgba(0,0,0,0.25); padding:10px 14px; border-radius:var(--radius-xs); display:flex; align-items:center; gap:8px;">
          <span>ℹ️</span>
          <span><strong>Billing Notice:</strong> Final amount is calculated when you end your parking session based on your actual server-verified parking duration.</span>
        </div>
      </div>
    `;
  }
};

/* SmartPark Customer Page Controller & Subviews */
window.SmartPark = window.SmartPark || {};

SmartPark.CustomerPage = {
  currentFilter: 'ALL',
  selectedSlotId: null,
  cachedSlots: [],
  cachedStats: null,

  async initDashboard() {
    const token = SmartPark.Auth.getCustomerToken();
    const user = SmartPark.Auth.getCustomerUser();
    if (!token) return;

    // Greeting
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : (hour < 18 ? 'Good afternoon' : 'Good evening');
    const nameEl = document.getElementById('custHeaderGreeting');
    if (nameEl) {
      nameEl.innerText = `${greeting}, ${user ? (user.name || user.email.split('@')[0]) : 'Driver'}`;
    }
    const userEmailEl = document.getElementById('custUserEmail');
    if (userEmailEl && user) userEmailEl.innerText = user.email;

    try {
      const [stats, slots, activeBookings, activeSession] = await Promise.all([
        SmartPark.Api.getDashboardStats().catch(() => null),
        SmartPark.Api.getPublicSlots().catch(() => []),
        SmartPark.Api.customerActiveBookings(token).catch(() => []),
        SmartPark.Api.customerActiveSession(token).catch(() => null)
      ]);

      this.cachedStats = stats;
      this.cachedSlots = slots;

      // 1. Normalize active session and active booking responses
      let activeSess = null;
      if (Array.isArray(activeSession)) {
        activeSess = (activeSession.length > 0 && activeSession[0] && typeof activeSession[0] === 'object')
          ? activeSession[0]
          : null;
      } else if (activeSession && typeof activeSession === 'object') {
        activeSess = activeSession;
      }

      // Validate required fields for a genuine active session
      if (activeSess) {
        const slot = activeSess.slotId || activeSess.id;
        const entry = activeSess.entryTime;
        const entryTs = entry ? new Date(entry).getTime() : NaN;
        const status = activeSess.status;
        if (!slot || !entry || isNaN(entryTs) || (status && status !== 'ACTIVE')) {
          activeSess = null;
        }
      }

      let activeBook = null;
      if (Array.isArray(activeBookings)) {
        activeBook = activeBookings.find(b => b && (b.id || b.slotId) && !b.activeSessionId) || null;
      } else if (activeBookings && typeof activeBookings === 'object') {
        activeBook = !activeBookings.activeSessionId ? activeBookings : null;
      }
      if (activeBook && !(activeBook.slotId || activeBook.id)) {
        activeBook = null;
      }

      // 2. Render Active Session Banner OR Reservation Pass OR clean up
      const activeContainer = document.getElementById('custActiveSessionContainer');
      if (activeContainer) {
        if (activeSess) {
          activeContainer.innerHTML = SmartPark.Components.SessionBanner.render(activeSess);
        } else if (activeBook) {
          SmartPark.Components.SessionBanner.stopLiveTimer();
          activeContainer.innerHTML = this.renderReservationPass(activeBook);
        } else {
          SmartPark.Components.SessionBanner.stopLiveTimer();
          activeContainer.innerHTML = '';
        }
      }

      // 2. Render Parking Location Discovery Card
      const locContainer = document.getElementById('custLocationDiscoveryContainer');
      if (locContainer) {
        locContainer.innerHTML = SmartPark.Components.ParkingCard.render(SmartPark.Config.DEMO_LOCATION, stats, slots);
      }

      // 3. Render Dashboard Mini Slot Deck
      this.renderMiniDeck(slots);

    } catch (err) {
      console.error('Failed to load customer dashboard data:', err);
    }
  },

  renderMiniDeck(slots) {
    const miniDeck = document.getElementById('custDashboardMiniDeck');
    if (!miniDeck) return;
    if (!slots || slots.length === 0) {
      miniDeck.innerHTML = '<div style="color:var(--text-muted); font-size:13px;">No slots available.</div>';
      return;
    }
    miniDeck.innerHTML = slots.map(s => {
      const isAvail = s.status === 'AVAILABLE';
      const isMaint = s.status === 'MAINTENANCE';
      const color = isAvail ? 'var(--green)' : (isMaint ? 'var(--red)' : 'var(--amber)');
      const bg = isAvail ? 'var(--green-bg)' : (isMaint ? 'var(--red-bg)' : 'var(--amber-bg)');
      return `
        <div style="background:${bg}; border:1px solid ${color}; border-radius:var(--radius-sm); padding:10px; text-align:center;">
          <div style="font-weight:800; font-family:var(--font-head); color:var(--text-main); font-size:16px;">${s.id}</div>
          <div style="font-size:10px; font-weight:700; color:${color}; text-transform:uppercase;">${s.status}</div>
        </div>
      `;
    }).join('');
  },

  renderReservationPass(b) {
    if (!b) return '';
    const slotId = b.slotId || b.id || 'N/A';
    const vehicle = b.vehicleNumber || 'Registered Vehicle';
    const bookedTime = b.bookedAt ? new Date(b.bookedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Confirmed';
    const estFee = b.fee ? `₹${b.fee}` : '₹30';
    return `
      <div id="custReservationPassBanner" class="active-pass-banner" style="background: linear-gradient(135deg, #1E293B 0%, #0F172A 100%); border-left: 4px solid var(--blue);">
        <div class="active-pass-header">
          <div class="active-pass-title" style="color: #94A3B8;">
            🅿️ RESERVED PARKING PASS — ${SmartPark.Config.DEMO_LOCATION.name}
          </div>
          <div style="display:flex; gap:10px;">
            <button class="btn btn-success btn-sm" onclick="SmartPark.CustomerPage.startParking('${slotId}')" style="font-weight:700;">
              🚗 Start Parking / Check-In
            </button>
            <button class="btn btn-secondary btn-sm" onclick="SmartPark.CustomerPage.showDirectionsModal()" style="background:rgba(255,255,255,0.1); color:#fff; border-color:rgba(255,255,255,0.2);">
              🗺️ Directions
            </button>
            <button class="btn btn-danger btn-sm" onclick="SmartPark.CustomerPage.cancelBooking('${slotId}')">
              Cancel Pass
            </button>
          </div>
        </div>

        <div class="session-stats-grid">
          <div class="session-stat-card">
            <div class="session-stat-label">Reserved Bay</div>
            <div style="font-family:var(--font-head); font-size:24px; font-weight:800; color:#FFFFFF;">
              Bay ${slotId}
            </div>
            <div style="font-size:11.5px; color:#94A3B8; margin-top:2px;">${SmartPark.Config.DEMO_LOCATION.deckName}</div>
          </div>

          <div class="session-stat-card">
            <div class="session-stat-label">Pass Status</div>
            <div style="font-family:var(--font-head); font-size:16px; font-weight:700; color:var(--blue); margin-top:4px;">
              RESERVED (NOT STARTED)
            </div>
            <div style="font-size:11.5px; color:#94A3B8; margin-top:2px;">Awaiting Vehicle Entry</div>
          </div>

          <div class="session-stat-card">
            <div class="session-stat-label">Reservation Time</div>
            <div style="font-family:var(--font-mono); font-size:18px; font-weight:700; color:#FFFFFF; margin-top:3px;">
              ${bookedTime}
            </div>
            <div style="font-size:11.5px; color:#94A3B8; margin-top:2px;">Vehicle: ${vehicle}</div>
          </div>

          <div class="session-stat-card">
            <div class="session-stat-label">Booking Estimate</div>
            <div style="font-family:var(--font-head); font-size:24px; font-weight:800; color:#94A3B8;">
              ${estFee}
            </div>
            <div style="font-size:11px; color:#94A3B8; margin-top:2px;">Pre-booked duration rate</div>
          </div>
        </div>
      </div>
    `;
  },

  // Subview navigation
  nav(subviewId, routePath) {
    // Normalize aliases
    if (subviewId === 'parking') subviewId = 'cust-parking';
    if (subviewId === 'bookings') subviewId = 'cust-bookings';
    if (subviewId === 'history') subviewId = 'cust-history';
    if (subviewId === 'profile') subviewId = 'cust-profile';
    if (subviewId === 'dashboard') subviewId = 'cust-dashboard';

    document.querySelectorAll('#view-customer-area .subview').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`subview-${subviewId}`);
    if (target) target.classList.add('active');

    // Update nav links
    document.querySelectorAll('#view-customer-area .nav-link').forEach(el => {
      el.classList.toggle('active', el.dataset.subview === subviewId);
    });
    document.querySelectorAll('.mobile-bottom-item').forEach(el => {
      el.classList.remove('active');
    });

    if (subviewId === 'cust-dashboard') {
      const mb = document.getElementById('mNavDashboard');
      if (mb) mb.classList.add('active');
      this.initDashboard();
    } else if (subviewId === 'cust-parking') {
      const mb = document.getElementById('mNavParking');
      if (mb) mb.classList.add('active');
      this.renderSlotsView();
    } else if (subviewId === 'cust-bookings') {
      const mb = document.getElementById('mNavBookings');
      if (mb) mb.classList.add('active');
      this.renderBookingsView();
    } else if (subviewId === 'cust-history') {
      const mb = document.getElementById('mNavHistory');
      if (mb) mb.classList.add('active');
      this.renderHistoryView();
    } else if (subviewId === 'cust-profile') {
      const mb = document.getElementById('mNavProfile');
      if (mb) mb.classList.add('active');
      this.renderProfileView();
    }

    if (routePath && window.location.pathname !== routePath) {
      window.history.pushState(null, '', routePath);
    }
  },

  // Refresh current view with spinning icon
  async refreshCurrentView(btn) {
    const refreshBtn = btn || document.getElementById('custRefreshBtn');
    if (refreshBtn) refreshBtn.classList.add('spinning');
    const activeSub = document.querySelector('#view-customer-area .subview.active');
    const subId = activeSub ? activeSub.id.replace('subview-', '') : 'cust-dashboard';

    if (subId === 'cust-dashboard') await this.initDashboard();
    else if (subId === 'cust-parking') await this.renderSlotsView();
    else if (subId === 'cust-bookings') await this.renderBookingsView();
    else if (subId === 'cust-history') await this.renderHistoryView();
    else if (subId === 'cust-profile') await this.renderProfileView();

    setTimeout(() => {
      if (refreshBtn) refreshBtn.classList.remove('spinning');
      SmartPark.App.toast('Telemetry refreshed', 'success');
    }, 400);
  },

  // 1. Slots View
  setSlotFilter(filter, btn) {
    this.currentFilter = filter;
    document.querySelectorAll('#subview-cust-parking .filter-pill').forEach(p => p.classList.remove('active'));
    if (btn) btn.classList.add('active');
    this.renderSlotsGrid();
  },

  async renderSlotsView() {
    try {
      this.cachedSlots = await SmartPark.Api.getPublicSlots();
      this.renderSlotsGrid();
    } catch(e) {
      SmartPark.App.toast('Failed to load parking slots', 'error');
    }
  },

  renderSingleSlotCard(s) {
    const isAvail = s.status === 'AVAILABLE';
    const isMaint = s.status === 'MAINTENANCE';
    const badgeCls = isAvail ? 'badge-available' : (isMaint ? 'badge-maintenance' : 'badge-occupied');
    const cardCls = isAvail ? 'status-available' : (isMaint ? 'status-maintenance' : 'status-booked');
    const badgeText = isAvail ? 'AVAILABLE' : (isMaint ? 'MAINTENANCE' : 'OCCUPIED');
    const actionBtn = isAvail
      ? `<button class="btn btn-primary btn-sm" style="width:100%;" onclick="CustomerApp.openBookingModal('${s.id}')">Reserve Bay →</button>`
      : `<button class="btn btn-secondary btn-sm" style="width:100%;" disabled>${isMaint ? 'Under Maintenance' : 'Occupied / Parked'}</button>`;

    return `
      <div class="slot-card ${cardCls}">
        <div class="slot-card-top">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="slot-card-id">Bay ${s.id}</span>
            <span style="font-size:11px; color:var(--text-muted); background:var(--surface-secondary); padding:2px 6px; border-radius:4px; font-family:var(--font-mono);">${s.id <= 'P4' ? 'North Row' : 'South Row'}</span>
          </div>
          <span class="badge ${badgeCls}">● ${badgeText}</span>
        </div>

        <div style="font-size:13px; color:var(--text-muted); display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between;">
            <span>Standard Rate:</span>
            <strong style="color:var(--text-main);">₹${s.hourlyRate || 30} / hr</strong>
          </div>
          <div style="display:flex; justify-content:space-between;">
            <span>Billing Model:</span>
            <span style="color:var(--blue); font-weight:600;">Actual duration</span>
          </div>
        </div>

        <div>${actionBtn}</div>
      </div>
    `;
  },

  renderSlotsGrid() {
    const grid1 = document.getElementById('custSlotsGrid');
    const grid2 = document.getElementById('custFullSlotsGrid');

    let slots = this.cachedSlots || [];
    const availCount = slots.filter(s => s.status === 'AVAILABLE').length;
    const availEl = document.getElementById('custDeckAvailCount');
    if (availEl) availEl.innerText = `${availCount} of ${slots.length} Open`;

    if (this.currentFilter === 'AVAILABLE') slots = slots.filter(s => s.status === 'AVAILABLE');
    else if (this.currentFilter === 'OCCUPIED') slots = slots.filter(s => s.status === 'BOOKED' || s.status === 'OCCUPIED');
    else if (this.currentFilter === 'MAINTENANCE') slots = slots.filter(s => s.status === 'MAINTENANCE');

    if (slots.length === 0) {
      if (grid2) grid2.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No bays match the selected filter.</div>';
      return;
    }

    if (this.currentFilter === 'ALL' && slots.length === 8) {
      const upper = slots.slice(0, 4);
      const lower = slots.slice(4, 8);
      if (grid2) {
        grid2.innerHTML = `
          <div class="deck-lane" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px;">
            ${upper.map(s => this.renderSingleSlotCard(s)).join('')}
          </div>
          <div class="driving-aisle" style="margin:6px 0;">
            ← ONE-WAY DRIVING AISLE • ENTRY AT GATE 3 • EXIT AT GATE 4 →
          </div>
          <div class="deck-lane" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px;">
            ${lower.map(s => this.renderSingleSlotCard(s)).join('')}
          </div>
        `;
      }
    } else {
      if (grid2) {
        grid2.innerHTML = `
          <div class="deck-lane" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px;">
            ${slots.map(s => this.renderSingleSlotCard(s)).join('')}
          </div>
        `;
      }
    }

    if (grid1) {
      grid1.innerHTML = slots.map(s => this.renderSingleSlotCard(s)).join('');
    }
  },

  // 2. Booking Modal
  openBookingModal(slotId) {
    this.selectedSlotId = slotId;
    const modal = document.getElementById('bookingModal');
    const slotDisplay = document.getElementById('bookSlotIdDisplay');
    const feeDisplay = document.getElementById('bookCalculatedFee');
    const durationInput = document.getElementById('bookDuration');
    const vehInput1 = document.getElementById('bookVehicleNumber');
    const vehInput2 = document.getElementById('bookVehicle');
    const user = SmartPark.Auth.getCustomerUser();

    if (slotDisplay) slotDisplay.innerText = slotId;
    const userVeh = (user && user.vehicleNumber) ? user.vehicleNumber : 'DL-01-SP-2026';
    if (vehInput1) vehInput1.value = userVeh;
    if (vehInput2) vehInput2.value = userVeh;
    if (durationInput) durationInput.value = '2';
    if (feeDisplay) feeDisplay.innerText = '₹60';

    if (modal) modal.classList.add('active');
  },

  updateCalculatedFee() {
    const durationInput = document.getElementById('bookDuration');
    const feeDisplay = document.getElementById('bookCalculatedFee');
    const hours = parseInt(durationInput ? durationInput.value : 2, 10) || 1;
    if (feeDisplay) feeDisplay.innerText = `₹${hours * 30}`;
  },

  updatePriceCalculation() {
    this.updateCalculatedFee();
  },

  closeBookingModal() {
    const modal = document.getElementById('bookingModal');
    if (modal) modal.classList.remove('active');
  },

  showReceiptModal(res, status) {
    SmartPark.Components.ReceiptModal.show(res, status);
  },

  closeReceiptModal() {
    SmartPark.Components.ReceiptModal.close();
  },

  stopLiveTimer() {
    SmartPark.Components.SessionBanner.stopLiveTimer();
  },

  async submitBooking(e) {
    if (e && e.preventDefault) e.preventDefault();
    const token = SmartPark.Auth.getCustomerToken();
    const durationInput = document.getElementById('bookDuration');
    const vehInput1 = document.getElementById('bookVehicleNumber');
    const vehInput2 = document.getElementById('bookVehicle');
    const hours = parseInt(durationInput ? durationInput.value : 2, 10) || 2;
    const vehicleNumber = (vehInput2 && vehInput2.value.trim()) || (vehInput1 && vehInput1.value.trim()) || 'DL-01-SP-2026';

    const submitBtn = document.getElementById('bookSubmitBtn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await SmartPark.Api.bookSlot(this.selectedSlotId, {
        durationHours: hours,
        vehicleNumber
      }, token);

      this.closeBookingModal();
      this.showReceiptModal(res, 'BOOKED');
      SmartPark.App.toast(`Slot ${res.id} booked successfully for ₹${res.fee}!`, 'success');
      this.refreshCurrentView();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Booking failed', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  },

  // 3. End Session & Checkout
  async endSession(slotId) {
    const token = SmartPark.Auth.getCustomerToken();
    if (!token) return;

    try {
      const receipt = await SmartPark.Api.customerEndSession(slotId, token);
      this.stopLiveTimer();
      this.showReceiptModal(receipt, 'COMPLETED');
      SmartPark.App.toast(`Parking session for Bay ${slotId} ended successfully.`, 'success');
      this.refreshCurrentView();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to end session', 'error');
    }
  },

  // 4. Cancel Booking
  async cancelBooking(slotId) {
    const token = SmartPark.Auth.getCustomerToken();
    if (!token) return;
    try {
      await SmartPark.Api.customerCancelBooking(slotId, token);
      SmartPark.App.toast(`Reservation for Bay ${slotId} cancelled.`, 'info');
      await this.initDashboard();
      await this.renderBookingsView();
      await this.renderSlotsView();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to cancel booking', 'error');
    }
  },

  // 4b. Start Parking / Check-In
  async startParking(slotId) {
    const token = SmartPark.Auth.getCustomerToken();
    if (!token) return;
    try {
      await SmartPark.Api.customerStartParking(slotId, token);
      SmartPark.App.toast(`Parking started for Bay ${slotId}! Live timer activated.`, 'success');
      await this.initDashboard();
      await this.renderBookingsView();
      await this.renderSlotsView();
    } catch(e) {
      SmartPark.App.toast(e.message || 'Failed to start parking', 'error');
    }
  },

  // 5. Bookings View
  async renderBookingsView() {
    const token = SmartPark.Auth.getCustomerToken();
    const c1 = document.getElementById('custBookingsList');
    const c2 = document.getElementById('custActiveBookingsContainer');
    const containers = [c1, c2].filter(Boolean);

    try {
      const bookings = await SmartPark.Api.customerActiveBookings(token);
      let content = '';
      if (!bookings || bookings.length === 0) {
        content = `
          <div class="empty-state">
            <div class="empty-icon">🅿️</div>
            <div class="empty-title">No Active Bookings</div>
            <p style="font-size:14px; margin-bottom:18px;">You have no active slot reservations right now.</p>
            <button class="btn btn-primary btn-sm" onclick="CustomerApp.nav('cust-parking', '/customer/parking')">
              Find Available Parking
            </button>
          </div>
        `;
      } else {
        content = bookings.map(b => {
          const slotId = b.id || b.slotId;
          const isParked = Boolean(b.activeSessionId);
          const badgeText = isParked ? '● ACTIVE PARKING' : '● RESERVED PASS';
          const badgeCls = isParked ? 'badge-booked' : 'badge-available';
          const actionButtons = isParked
            ? `
                <button class="btn btn-secondary btn-sm" onclick="CustomerApp.showDirectionsModal()">
                  🗺️ Directions
                </button>
                <button class="btn btn-danger btn-sm" onclick="CustomerApp.endSession('${slotId}')">
                  🛑 End Parking
                </button>
              `
            : `
                <button class="btn btn-success btn-sm" onclick="CustomerApp.startParking('${slotId}')" style="font-weight:700;">
                  🚗 Start Parking
                </button>
                <button class="btn btn-secondary btn-sm" onclick="CustomerApp.showDirectionsModal()">
                  🗺️ Directions
                </button>
                <button class="btn btn-danger btn-sm" onclick="CustomerApp.cancelBooking('${slotId}')">
                  Cancel Pass
                </button>
              `;

          return `
          <div class="card booking-card" style="margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
              <div>
                <div style="display:flex; align-items:center; gap:10px;">
                  <h3 style="font-family:var(--font-head); font-size:20px; font-weight:800;">Bay ${slotId}</h3>
                  <span class="badge ${badgeCls}">${badgeText}</span>
                </div>
                <p style="font-size:13px; color:var(--text-muted); margin-top:4px;">
                  ${SmartPark.Config.DEMO_LOCATION.name} • Vehicle: <strong>${b.vehicleNumber || 'Standard'}</strong>
                </p>
                <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
                  Booked: ${b.bookedAt ? new Date(b.bookedAt).toLocaleString() : 'Recently'} • Initial Est: ₹${b.fee || 60}
                </div>
              </div>
              <div style="display:flex; gap:10px;">
                ${actionButtons}
              </div>
            </div>
          </div>
        `;
        }).join('');
      }

      containers.forEach(c => { c.innerHTML = content; });
    } catch(e) {
      containers.forEach(c => { c.innerHTML = `<div class="empty-state">Failed to load bookings: ${e.message}</div>`; });
    }
  },

  // 6. History View
  async renderHistoryView() {
    const token = SmartPark.Auth.getCustomerToken();
    const container = document.getElementById('custHistoryContainer');
    if (!container) return;

    try {
      const history = await SmartPark.Api.customerHistory(token);
      if (!history || history.length === 0) {
        container.innerHTML = '<div class="empty-state">No parking history records found.</div>';
        return;
      }

      container.innerHTML = `
        <div class="card" style="padding:0; overflow-x:auto;">
          <table style="width:100%; border-collapse:collapse; font-size:13.5px; text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid var(--line); background:var(--surface-secondary);">
                <th style="padding:12px 18px;">Action / Status</th>
                <th style="padding:12px 18px;">Location & Bay</th>
                <th style="padding:12px 18px;">Vehicle</th>
                <th style="padding:12px 18px;">Amount</th>
                <th style="padding:12px 18px;">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              ${history.map(h => {
                const action = h.action || 'BOOKED';
                const isComp = action === 'COMPLETED';
                const isCanc = action === 'CANCELLED';
                const badgeCls = isComp ? 'badge-available' : (isCanc ? 'badge-maintenance' : 'badge-occupied');
                return `
                  <tr style="border-bottom:1px solid var(--line);">
                    <td style="padding:14px 18px;">
                      <span class="badge ${badgeCls}">● ${action}</span>
                    </td>
                    <td style="padding:14px 18px;">
                      <strong>${SmartPark.Config.DEMO_LOCATION.name}</strong>
                      <div style="font-size:11px; color:var(--text-muted);">Bay ${h.slotId || h.slot ? h.slot.id : 'P1'}</div>
                    </td>
                    <td style="padding:14px 18px;">${SmartPark.Utils.escapeHtml(h.vehicleNumber || 'Standard')}</td>
                    <td style="padding:14px 18px; font-weight:700; color:var(--text-main);">₹${h.fee || 30}</td>
                    <td style="padding:14px 18px; color:var(--text-muted); font-size:12px;">
                      ${h.timestamp ? new Date(h.timestamp).toLocaleString() : 'Recent'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch(e) {
      container.innerHTML = `<div class="empty-state">Failed to load history: ${e.message}</div>`;
    }
  },

  // 7. Profile View & Metrics
  async renderProfileView() {
    const token = SmartPark.Auth.getCustomerToken();
    const user = SmartPark.Auth.getCustomerUser();
    if (!token) return;

    if (user) {
      const nameEl = document.getElementById('profName');
      const emailEl = document.getElementById('profEmail');
      const idEl = document.getElementById('profId');
      const roleEl = document.getElementById('profRole');
      const avatarEl = document.getElementById('profAvatarInitial');

      if (nameEl) {
        if ('value' in nameEl) nameEl.value = user.name || 'Verified Driver';
        nameEl.innerText = user.name || 'Verified Driver';
      }
      if (emailEl) emailEl.innerText = user.email;
      if (idEl) idEl.value = user.id || '35';
      if (roleEl) roleEl.value = user.role || 'CUSTOMER';
      if (avatarEl) avatarEl.innerText = (user.name ? user.name[0] : (user.email ? user.email[0] : 'U')).toUpperCase();

      const nameInput = document.getElementById('profInputName');
      const emailInput = document.getElementById('profInputEmail');
      if (nameInput) nameInput.value = user.name || '';
      if (emailInput) emailInput.value = user.email || '';
    }

    try {
      const [history, bookings] = await Promise.all([
        SmartPark.Api.customerHistory(token).catch(() => []),
        SmartPark.Api.customerActiveBookings(token).catch(() => [])
      ]);

      const totalBookings = history.length;
      const activeCount = bookings.length;
      const completedCount = history.filter(h => h.action === 'COMPLETED').length;
      const totalSpend = history
        .filter(h => h.action === 'COMPLETED' || h.action === 'BOOKED')
        .reduce((sum, h) => sum + (h.fee || 0), 0);

      const totEl = document.getElementById('profStatTotalSessions');
      const actEl = document.getElementById('profStatActiveSessions');
      const compEl = document.getElementById('profStatCompletedSessions');
      const spendEl = document.getElementById('profStatTotalSpend');

      if (totEl) totEl.innerText = totalBookings;
      if (actEl) actEl.innerText = activeCount;
      if (compEl) compEl.innerText = completedCount;
      if (spendEl) spendEl.innerText = `₹${totalSpend}`;
    } catch(e) {
      console.error('Failed to compute profile stats:', e);
    }
  },

  // 8. Password Change
  async handlePasswordUpdate(e) {
    if (e && e.preventDefault) e.preventDefault();
    await this.updatePassword();
  },

  async updatePassword() {
    const token = SmartPark.Auth.getCustomerToken();
    const curr = document.getElementById('profCurrentPass');
    const next = document.getElementById('profNewPass');
    const conf = document.getElementById('profConfirmPass');
    const btn = document.getElementById('btnUpdatePassword');

    const currVal = curr ? curr.value : '';
    const nextVal = next ? next.value : '';
    const confVal = conf ? conf.value : '';

    if (!currVal || !nextVal || !confVal) {
      SmartPark.App.toast('All password fields are required.', 'error');
      return;
    }
    if (nextVal !== confVal) {
      SmartPark.App.toast('New passwords do not match.', 'error');
      return;
    }
    if (nextVal.length < 4) {
      SmartPark.App.toast('New password must be at least 4 characters.', 'error');
      return;
    }

    if (btn) btn.disabled = true;
    try {
      await SmartPark.Api.customerChangePassword(currVal, nextVal, token);
      SmartPark.App.toast('Password updated successfully!', 'success');
      if (curr) curr.value = '';
      if (next) next.value = '';
      if (conf) conf.value = '';
    } catch(e) {
      SmartPark.App.toast(e.message || 'Password update failed', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  showDirectionsModal() {
    const modal = document.getElementById('directionsModal');
    if (modal) modal.classList.add('active');
  },
  closeDirectionsModal() {
    const modal = document.getElementById('directionsModal');
    if (modal) modal.classList.remove('active');
  }
};

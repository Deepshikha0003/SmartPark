/* SmartPark Parking Location Component */
window.SmartPark = window.SmartPark || {};
SmartPark.Components = SmartPark.Components || {};

SmartPark.Components.ParkingCard = {
  render(location, stats, slots) {
    const availCount = stats ? stats.available : (slots ? slots.filter(s => s.status === 'AVAILABLE').length : 0);
    const totalCount = stats ? stats.totalSlots : 8;
    const occRate = stats ? stats.occupancyRate : Math.round(((totalCount - availCount) / totalCount) * 100);

    return `
      <div class="location-card">
        <div class="location-top">
          <div>
            <div class="location-title">
              🏢 ${location.name}
              <span class="distance-badge">📍 ${location.distance} (${location.walkingTime})</span>
            </div>
            <p style="font-size:13.5px; color:var(--text-muted); margin-top:4px;">
              ${location.deckName} • ${location.address}
            </p>
          </div>
          <div style="text-align:right;">
            <div style="font-size:20px; font-weight:800; font-family:var(--font-head); color:var(--green);">
              ${availCount} of ${totalCount} Open
            </div>
            <div style="font-size:12px; color:var(--text-sub);">${occRate}% Occupancy</div>
          </div>
        </div>

        <div class="facility-tags">
          ${location.facilities.map(f => `<span class="facility-pill">✓ ${f}</span>`).join('')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; border-top:1px solid var(--line); padding-top:16px;">
          <div>
            <span style="font-size:12px; color:var(--text-muted); text-transform:uppercase; font-weight:600;">Pricing Policy:</span>
            <strong style="color:var(--text-main); font-size:14px; margin-left:6px;">${location.hourlyRateDisplay}</strong>
            <span style="font-size:12px; color:var(--blue); margin-left:6px;">• Pay Only For Actual Time</span>
          </div>
          <div style="display:flex; gap:10px;">
            <button class="btn btn-secondary btn-sm" onclick="SmartPark.CustomerPage.showDirectionsModal()">
              🗺️ Get Directions
            </button>
            <button class="btn btn-primary btn-sm" onclick="SmartPark.CustomerPage.nav('cust-parking', '/customer/parking')">
              🅿️ View Parking Deck & Reserve →
            </button>
          </div>
        </div>
      </div>
    `;
  }
};

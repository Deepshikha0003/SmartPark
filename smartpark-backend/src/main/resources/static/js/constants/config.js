/* SmartPark Configuration & Constants */
window.SmartPark = window.SmartPark || {};

SmartPark.Config = {
  API_BASE: '/api',
  STORAGE: {
    CUST_TOKEN: 'sp_cust_token',
    CUST_USER: 'sp_cust_user',
    ADMIN_TOKEN: 'sp_admin_token'
  },
  DEMO_LOCATION: {
    id: 'LOC-01',
    name: 'SmartPark Mall',
    deckName: 'Campus Central Parking Deck',
    distance: '0.4 km',
    walkingTime: '3 min walk',
    totalCapacity: 80,
    demoDeckSlots: 8,
    facilities: ['CCTV 24/7 Surveillance', 'Covered Parking Deck', 'EV Fast Charging', 'Car & Two-Wheeler Friendly', 'Security Patrol', 'Contactless Gate Access'],
    address: 'Campus Central Facility, Block B, Main Gate 3',
    hourlyRateDisplay: '₹30 / started hour',
    billingRule: 'Actual-Time Duration Billing'
  }
};

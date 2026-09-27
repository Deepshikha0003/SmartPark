const http = require('http');

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers
    };
    if (payload) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const options = {
      hostname: 'localhost',
      port: 8080,
      path,
      method,
      headers: reqHeaders
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch (e) { json = data; }
        resolve({ status: res.statusCode, data: json, headers: res.headers });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function inspect() {
  console.log('=== INSPECTING CURRENT RUNTIME & BACKEND STATE ===\n');

  // 1. Dashboard stats
  const statsRes = await request('GET', '/api/dashboard/stats');
  console.log('1. GET /api/dashboard/stats (Status:', statsRes.status, '):');
  console.log(JSON.stringify(statsRes.data, null, 2));

  // 2. All Slots
  const slotsRes = await request('GET', '/api/slots');
  console.log('\n2. GET /api/slots (Status:', slotsRes.status, '):');
  console.log(JSON.stringify(slotsRes.data, null, 2));

  // 3. Admin login to view all customers and booking history
  const adminLogin = await request('POST', '/api/admin/login', { username: 'admin', password: 'admin123' });
  console.log('\n3. Admin login status:', adminLogin.status);
  const adminToken = adminLogin.data ? adminLogin.data.token : null;

  if (adminToken) {
    const customersRes = await request('GET', '/api/admin/customers', null, { Authorization: `Bearer ${adminToken}` });
    console.log('\n4. Registered customers count:', customersRes.data?.length);
    console.log(JSON.stringify(customersRes.data, null, 2));

    const bookingsRes = await request('GET', '/api/admin/bookings', null, { Authorization: `Bearer ${adminToken}` });
    console.log('\n5. Admin active bookings (BOOKED slots):', JSON.stringify(bookingsRes.data, null, 2));

    const historyRes = await request('GET', '/api/admin/history', null, { Authorization: `Bearer ${adminToken}` });
    console.log('\n6. Recent history records (last 10):');
    console.log(JSON.stringify((historyRes.data || []).slice(0, 10), null, 2));
  }

  // 4. Test demo customer (rahul@gmail.com / customer123)
  console.log('\n7. Checking demo customer rahul@gmail.com:');
  const demoLogin = await request('POST', '/api/auth/login', { email: 'rahul@gmail.com', password: 'customer123' });
  console.log('Demo login status:', demoLogin.status);
  if (demoLogin.data && demoLogin.data.token) {
    const rahulToken = demoLogin.data.token;
    const rahulActiveSessions = await request('GET', '/api/customer/sessions/active', null, { Authorization: `Bearer ${rahulToken}` });
    console.log('rahul@gmail.com customerActiveSession response:');
    console.log(JSON.stringify(rahulActiveSessions.data, null, 2));

    const rahulBookings = await request('GET', '/api/customer/bookings', null, { Authorization: `Bearer ${rahulToken}` });
    console.log('rahul@gmail.com customerActiveBookings response:');
    console.log(JSON.stringify(rahulBookings.data, null, 2));
  }
}

inspect().catch(console.error);

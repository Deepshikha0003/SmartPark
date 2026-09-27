const http = require('http');
const fs = require('fs');
const path = require('path');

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
        try {
          json = JSON.parse(data);
        } catch (e) {
          json = data;
        }
        resolve({ status: res.statusCode, data: json, headers: res.headers });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function extractLatestDevEmail(forEmail) {
  const tasksDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks';
  for (let attempt = 0; attempt < 15; attempt++) {
    try {
      if (fs.existsSync(tasksDir)) {
        const files = fs.readdirSync(tasksDir).filter(f => f.endsWith('.log'));
        for (const file of files) {
          const content = fs.readFileSync(path.join(tasksDir, file), 'utf8');
          const blocks = content.split('[SMARTPARK DEV EMAIL]');
          for (let i = blocks.length - 1; i >= 0; i--) {
            const b = blocks[i];
            if (b.includes(`To: ${forEmail}`)) {
              const match = b.match(/Verification URL:\s*(http:\/\/localhost:8080\/api\/auth\/verify\?token=([a-f0-9]+))/i);
              if (match) {
                return { url: match[1].trim(), token: match[2].trim() };
              }
            }
          }
        }
      }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 200));
  }
  return null;
}

async function runAuthHardeningTests() {
  console.log('=== STARTING PRODUCTION AUTHENTICATION HARDENING AUDIT ===\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  try {
    // 1. Customer Registration
    const testEmail1 = `hardened_user_${Date.now()}@campus.edu`;
    const regRes = await request('POST', '/api/auth/register', {
      name: 'Hardened Alice',
      email: testEmail1,
      password: 'StrongPassword123!'
    });
    assert(regRes.status === 200, `Registration returns HTTP 200 (Got ${regRes.status})`);
    assert(!regRes.data.token, 'Registration does NOT issue an immediate session token (requires verification)');
    assert(regRes.data.emailVerificationRequired === true, 'Registration requires email verification');
    assert(regRes.data.email === testEmail1, 'Registration returns user email');

    // Email ownership verification step
    const emailData1 = await extractLatestDevEmail(testEmail1);
    assert(emailData1 && emailData1.token, `Verification token found in dev logs for ${testEmail1}`);
    const verifyRes1 = await request('GET', `/api/auth/verify?token=${emailData1.token}`);
    assert(verifyRes1.status === 200, `Verification succeeds with HTTP 200 (Got ${verifyRes1.status})`);

    // 2. Customer Login with correct password
    const loginRes = await request('POST', '/api/auth/login', {
      email: testEmail1,
      password: 'StrongPassword123!'
    });
    assert(loginRes.status === 200, `Customer login succeeds with HTTP 200 (Got ${loginRes.status})`);
    assert(loginRes.data && loginRes.data.token, 'Customer login returns valid token');

    const token1 = loginRes.data.token;

    // 3. Customer Login with wrong password
    const wrongLoginRes = await request('POST', '/api/auth/login', {
      email: testEmail1,
      password: 'WrongPassword999!'
    });
    assert(wrongLoginRes.status === 401, `Invalid password returns HTTP 401 (Got ${wrongLoginRes.status})`);
    assert(wrongLoginRes.data.error === 'Unauthorized', 'Error body indicates Unauthorized');

    // 4. Customer Login with missing fields
    const emptyLoginRes = await request('POST', '/api/auth/login', {
      email: '',
      password: ''
    });
    assert(emptyLoginRes.status === 400, `Empty credentials return HTTP 400 Validation Error (Got ${emptyLoginRes.status})`);

    // 5. Customer Profile Access
    const profileRes = await request('GET', '/api/customer/profile', null, {
      'Authorization': `Bearer ${token1}`
    });
    assert(profileRes.status === 200, `Customer profile returns HTTP 200 (Got ${profileRes.status})`);
    assert(profileRes.data.email === testEmail1, 'Profile matches authenticated user');
    assert(profileRes.data.password === undefined && profileRes.data.passwordHash === undefined,
      'Profile payload does NOT expose password or hash');

    // 6. Role Separation: Customer Token Rejected on Admin Endpoint
    const adminRevForbidden = await request('GET', '/api/admin/revenue', null, {
      'Authorization': `Bearer ${token1}`
    });
    assert(adminRevForbidden.status === 401, `Customer bearer token rejected on /api/admin/revenue with HTTP 401 (Got ${adminRevForbidden.status})`);

    const adminBlockForbidden = await request('POST', '/api/admin/slots/P1/block', null, {
      'Authorization': `Bearer ${token1}`
    });
    assert(adminBlockForbidden.status === 401, `Customer bearer token rejected on /api/admin/slots/P1/block with HTTP 401 (Got ${adminBlockForbidden.status})`);

    // 7. Customer Data Isolation & Ownership Protection
    const testEmail2 = `hardened_bob_${Date.now()}@campus.edu`;
    const regRes2 = await request('POST', '/api/auth/register', {
      name: 'Hardened Bob',
      email: testEmail2,
      password: 'StrongBobPassword456!'
    });
    assert(regRes2.status === 200, `Customer 2 registration returns HTTP 200`);
    const emailData2 = await extractLatestDevEmail(testEmail2);
    assert(emailData2 && emailData2.token, `Verification token found in dev logs for ${testEmail2}`);
    const verifyRes2 = await request('GET', `/api/auth/verify?token=${emailData2.token}`);
    assert(verifyRes2.status === 200, 'Customer 2 email verified successfully');

    const loginRes2 = await request('POST', '/api/auth/login', {
      email: testEmail2,
      password: 'StrongBobPassword456!'
    });
    assert(loginRes2.status === 200, 'Customer 2 login succeeds');
    const token2 = loginRes2.data.token;

    // Reset P1 if booked
    await request('POST', '/api/slots/P1/cancel');

    // Customer 1 books P1
    const bookP1 = await request('POST', '/api/customer/slots/P1/book', {
      customerName: 'Hardened Alice',
      vehicleNumber: 'KA-01-AL-1111',
      durationHours: 2
    }, { 'Authorization': `Bearer ${token1}` });
    assert(bookP1.status === 200, `Customer 1 books P1 successfully (Got ${bookP1.status})`);

    // Customer 2 views active bookings
    const bobBookings = await request('GET', '/api/customer/bookings', null, {
      'Authorization': `Bearer ${token2}`
    });
    assert(bobBookings.status === 200, 'Customer 2 retrieves their active bookings');
    const bobHasP1 = (bobBookings.data || []).some(s => s.id === 'P1');
    assert(!bobHasP1, "Customer 2 cannot see Customer 1's booking in /customer/bookings");

    // Customer 2 attempts to cancel Customer 1's booking (IDOR Protection)
    const bobCancelP1 = await request('POST', '/api/customer/slots/P1/cancel', null, {
      'Authorization': `Bearer ${token2}`
    });
    assert(bobCancelP1.status === 401, `Customer 2 cannot cancel Customer 1's booking (HTTP 401, Got ${bobCancelP1.status})`);

    // Customer 1 cancels their own booking
    const aliceCancelP1 = await request('POST', '/api/customer/slots/P1/cancel', null, {
      'Authorization': `Bearer ${token1}`
    });
    assert(aliceCancelP1.status === 200, 'Customer 1 successfully cancels own booking');

    // 8. Pre-seeded Demo Customer (rahul@gmail.com / customer123)
    const demoCustLogin = await request('POST', '/api/auth/login', {
      email: 'rahul@gmail.com',
      password: 'customer123'
    });
    assert(demoCustLogin.status === 200, `Pre-seeded demo customer login succeeds (Got ${demoCustLogin.status})`);
    assert(demoCustLogin.data && demoCustLogin.data.token, 'Demo customer receives valid session token');

    // 9. Pre-seeded Administrator Login (admin / admin123)
    const adminLoginRes = await request('POST', '/api/admin/login', {
      username: 'admin',
      password: 'admin123'
    });
    assert(adminLoginRes.status === 200, `Admin login succeeds with HTTP 200 (Got ${adminLoginRes.status})`);
    assert(adminLoginRes.data && adminLoginRes.data.token, 'Admin receives admin bearer token');
    const adminToken = adminLoginRes.data.token;

    // 10. Admin API Access
    const adminRev = await request('GET', '/api/admin/revenue', null, {
      'Authorization': `Bearer ${adminToken}`
    });
    assert(adminRev.status === 200, `Admin accesses /api/admin/revenue (Got ${adminRev.status})`);

    // 11. Admin Customer List Inspection (No Password Leakage)
    const adminCustList = await request('GET', '/api/admin/customers', null, {
      'Authorization': `Bearer ${adminToken}`
    });
    assert(adminCustList.status === 200, `Admin accesses /api/admin/customers (Got ${adminCustList.status})`);
    let leakDetected = false;
    for (const cust of adminCustList.data) {
      if (cust.password !== undefined || cust.passwordHash !== undefined || cust.passwordSalt !== undefined) {
        leakDetected = true;
        break;
      }
    }
    assert(!leakDetected, 'No customer records in admin customers list leak passwords or hashes');

    // 12. Admin Logout and Token Invalidation
    const adminLogout = await request('POST', '/api/admin/logout', null, {
      'Authorization': `Bearer ${adminToken}`
    });
    assert(adminLogout.status === 204, `Admin logout returns HTTP 204 No Content (Got ${adminLogout.status})`);

    // Subsequent access with invalidated admin token is rejected
    const adminRevAfterLogout = await request('GET', '/api/admin/revenue', null, {
      'Authorization': `Bearer ${adminToken}`
    });
    assert(adminRevAfterLogout.status === 401, `Invalidated admin token is rejected with HTTP 401 (Got ${adminRevAfterLogout.status})`);

    // 13. Invalid Admin Login Rejected
    const badAdminLogin = await request('POST', '/api/admin/login', {
      username: 'admin',
      password: 'wrong_password_xyz'
    });
    assert(badAdminLogin.status === 401, `Invalid admin credentials rejected with HTTP 401 (Got ${badAdminLogin.status})`);

  } catch (err) {
    console.error('Unexpected test error:', err);
    failed++;
  }

  console.log(`\n==================================================`);
  console.log(`AUTHENTICATION HARDENING RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log(`==================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runAuthHardeningTests();

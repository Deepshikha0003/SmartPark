const http = require('http');

function request(method, reqPath, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 8080,
      path: reqPath,
      method,
      ...options
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch(e) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: json,
          body: data
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function assert(condition, desc) {
  if (condition) {
    console.log(`[PASS] ${desc}`);
  } else {
    console.error(`[FAIL] ${desc}`);
    throw new Error(`Assertion failed: ${desc}`);
  }
}

async function verifyGoogleOAuthEndpoints() {
  console.log('===============================================================');
  console.log('  TESTING GOOGLE OAUTH 2.0 ENDPOINTS & SECURITY GUARDS         ');
  console.log('===============================================================\n');

  // Test 1: Check status endpoint
  console.log('--- TEST 1: Google OAuth Status Endpoint ---');
  const statusRes = await request('GET', '/api/auth/google/status');
  assert(statusRes.status === 200, `Status returns HTTP 200 (Got ${statusRes.status})`);
  assert(statusRes.data?.configured === true, 'Google OAuth configured is true');
  assert(statusRes.data?.redirectUri === 'http://localhost:8080/api/auth/google/callback' || statusRes.data?.redirectUri === 'http://127.0.0.1:8080/api/auth/google/callback',
    `Redirect URI matches expected callback URI (Got: ${statusRes.data?.redirectUri})`);

  // Test 2: Check login initiation endpoint
  console.log('\n--- TEST 2: Google OAuth Login Redirection ---');
  const loginRes = await request('GET', '/api/auth/google/login');
  assert(loginRes.status === 302, `Login returns HTTP 302 Found (Got ${loginRes.status})`);
  const location = loginRes.headers.location;
  assert(location && location.startsWith('https://accounts.google.com/o/oauth2/v2/auth'),
    'Redirect location points to Google OAuth v2 authorization endpoint');
  assert(location.includes('redirect_uri=http%3A%2F%2F127.0.0.1%3A8080%2Fapi%2Fauth%2Fgoogle%2Fcallback') || location.includes('redirect_uri=http%3A%2F%2Flocalhost%3A8080%2Fapi%2Fauth%2Fgoogle%2Fcallback'),
    'Redirect URL contains encoded callback URI');
  assert(location.includes('state='), 'Redirect URL contains secure anti-CSRF state token');
  assert(location.includes('scope=openid+email+profile'), 'Redirect URL contains openid email profile scopes');

  // Test 3: Check callback with cancellation / error
  console.log('\n--- TEST 3: User Cancellation Handling ---');
  const cancelRes = await request('GET', '/api/auth/google/callback?error=access_denied');
  assert(cancelRes.status === 400, `Cancelled login returns HTTP 400 (Got ${cancelRes.status})`);
  assert(cancelRes.body.includes('Google Sign-In Cancelled'), 'Friendly error page explains cancellation');
  assert(cancelRes.body.includes('/login'), 'Provides navigation return link to /login');

  // Test 4: Check callback with missing / invalid state (Anti-CSRF check)
  console.log('\n--- TEST 4: Anti-CSRF Invalid State Protection ---');
  const invalidStateRes = await request('GET', '/api/auth/google/callback?code=some_random_code&state=fake_tampered_state');
  assert(invalidStateRes.status === 400, `Tampered/invalid state rejected with HTTP 400 (Got ${invalidStateRes.status})`);
  assert(invalidStateRes.body.includes('Invalid State') || invalidStateRes.body.includes('Authentication Failed'),
    'Error response detects invalid or expired state');

  console.log('\n===============================================================');
  console.log('  🎉 ALL GOOGLE OAUTH ENDPOINT & SECURITY TESTS PASSED!        ');
  console.log('===============================================================\n');
}

verifyGoogleOAuthEndpoints().catch(err => {
  console.error('\n❌ Google OAuth Test Failed:', err);
  process.exit(1);
});

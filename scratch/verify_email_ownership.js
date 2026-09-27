const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const logFilePath = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks\\task-3970.log';
const h2JarPath = 'C:\\Users\\Dell\\.m2\\repository\\com\\h2database\\h2\\2.2.224\\h2-2.2.224.jar';
const h2DbUrl = 'jdbc:h2:file:C:/Smartpark/smartpark-backend/data/smartpark;MODE=MySQL;AUTO_SERVER=TRUE';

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
        resolve({ status: res.statusCode, data: json, raw: data, headers: res.headers });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function runH2Sql(sql) {
  const cmd = `java -cp "${h2JarPath}" org.h2.tools.Shell -url "${h2DbUrl}" -user "sa" -sql "${sql.replace(/"/g, '\\"')}"`;
  return execSync(cmd).toString();
}

async function extractLatestDevEmail(forEmail) {
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const content = fs.readFileSync(logFilePath, 'utf8');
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
    } catch (e) {}
    await new Promise(r => setTimeout(r, 200));
  }
  return null;
}

function assert(cond, desc) {
  if (cond) {
    console.log(`[PASS] ${desc}`);
  } else {
    console.error(`[FAIL] ${desc}`);
    throw new Error(`Assertion failed: ${desc}`);
  }
}

async function runAudit() {
  console.log('===============================================================');
  console.log('  SMARTPARK EMAIL OWNERSHIP VERIFICATION AUDIT (TESTS A - M)   ');
  console.log('===============================================================\n');

  const testEmail = `verify_tester_${Date.now()}@smartpark.demo`;
  const testPassword = 'StrongPassword123!';
  const testName = 'Verified User';

  // --- TEST A: Register new customer ---
  console.log('--- TEST A: Register New Customer ---');
  const regRes = await request('POST', '/api/auth/register', {
    name: testName,
    email: testEmail,
    password: testPassword,
    vehicleNumber: 'KA-01-SP-2026'
  });

  assert(regRes.status === 200, `Registration returns HTTP 200 (Got ${regRes.status})`);
  assert(regRes.data && regRes.data.message && regRes.data.message.includes('verify your email'),
    `Response message states email verification required: "${regRes.data?.message}"`);
  assert(!regRes.data.token, 'Registration does NOT return an authenticated session/JWT');
  assert(regRes.data.emailVerificationRequired === true, 'emailVerificationRequired flag is true');

  // Verify in DB that account is email_verified = false and token is hashed
  const dbUserQuery = runH2Sql(`SELECT email, email_verified, verification_token_hash FROM users WHERE email = '${testEmail}';`);
  assert(dbUserQuery.toLowerCase().includes('false'), 'User stored with email_verified = false');
  assert(dbUserQuery.includes(testEmail), 'User record persisted in database');

  // --- TEST B: Attempt login before verification ---
  console.log('\n--- TEST B: Attempt Login Before Verification ---');
  const unverifiedLogin = await request('POST', '/api/auth/login', {
    email: testEmail,
    password: testPassword
  });
  assert(unverifiedLogin.status === 401, `Unverified login rejected with HTTP 401 (Got ${unverifiedLogin.status})`);
  assert(unverifiedLogin.data?.message === 'Please verify your email before logging in.',
    `Rejection message is exact: "${unverifiedLogin.data?.message}"`);
  assert(!unverifiedLogin.data?.token, 'No session token issued for unverified user');

  // --- TEST C: Extract DEV verification URL from log ---
  console.log('\n--- TEST C: Extract DEV Verification URL from Development Logs ---');
  const emailData = await extractLatestDevEmail(testEmail);
  assert(emailData && emailData.token && emailData.token.length === 64,
    `Verification URL and 64-char hex token extracted from dev log: ${emailData?.url}`);

  // Confirm raw token is NOT stored in DB (only SHA-256 hash)
  assert(!dbUserQuery.includes(emailData.token), 'Raw verification token is NOT stored in database (hashed)');

  // --- TEST H: Invalid token rejected ---
  console.log('\n--- TEST H: Invalid Token Rejected ---');
  const invalidRes = await request('GET', '/api/auth/verify?token=invalid_token_12345');
  assert(invalidRes.status === 400, `Invalid token rejected with HTTP 400 (Got ${invalidRes.status})`);
  assert(invalidRes.data?.message?.includes('Invalid or expired'), `Proper error message on invalid token: "${invalidRes.data?.message}"`);

  // --- TEST G: Expired token rejected ---
  console.log('\n--- TEST G: Expired Token Handling ---');
  const expiredEmail = `expired_${Date.now()}@smartpark.demo`;
  await request('POST', '/api/auth/register', { name: 'Exp Tester', email: expiredEmail, password: testPassword });
  const expiredData = await extractLatestDevEmail(expiredEmail);
  // Set expiry in DB to 1 hour in the past
  runH2Sql(`UPDATE users SET verification_token_expiry = '2020-01-01 00:00:00' WHERE email = '${expiredEmail}';`);
  const expRes = await request('GET', `/api/auth/verify?token=${expiredData.token}`);
  assert(expRes.status === 400, `Expired token rejected with HTTP 400 (Got ${expRes.status})`);
  assert(expRes.data?.message?.includes('expired'), `Proper error message on expired token: "${expRes.data?.message}"`);

  // --- TEST I: Resend verification ---
  console.log('\n--- TEST I: Resend Verification Invalidation & Regeneration ---');
  const resendEmail = `resend_${Date.now()}@smartpark.demo`;
  await request('POST', '/api/auth/register', { name: 'Resend Tester', email: resendEmail, password: testPassword });
  const firstTokenData = await extractLatestDevEmail(resendEmail);

  // Call resend verification
  const resendRes = await request('POST', '/api/auth/resend-verification', { email: resendEmail });
  assert(resendRes.status === 200, `Resend verification returns HTTP 200 (Got ${resendRes.status})`);
  assert(resendRes.data?.message?.includes('If the account exists'),
    `Generic response without account enumeration: "${resendRes.data?.message}"`);

  const secondTokenData = await extractLatestDevEmail(resendEmail);
  assert(firstTokenData.token !== secondTokenData.token, 'New verification token generated on resend');

  // Old token must be invalidated
  const oldVerifyRes = await request('GET', `/api/auth/verify?token=${firstTokenData.token}`);
  assert(oldVerifyRes.status === 400, `Previous token invalidated and rejected with HTTP 400 (Got ${oldVerifyRes.status})`);

  // New token succeeds
  const newVerifyRes = await request('GET', `/api/auth/verify?token=${secondTokenData.token}`);
  assert(newVerifyRes.status === 200, `New token succeeds with HTTP 200 (Got ${newVerifyRes.status})`);

  // Test resend for non-existent email does not reveal account non-existence
  const nonExistentRes = await request('POST', '/api/auth/resend-verification', { email: 'nonexistent_ghost@smartpark.demo' });
  assert(nonExistentRes.status === 200, `Non-existent email resend returns identical generic HTTP 200`);

  // --- TEST D: Verify account ---
  console.log('\n--- TEST D: Verify Account Successfully ---');
  const verifyRes = await request('GET', `/api/auth/verify?token=${emailData.token}`);
  assert(verifyRes.status === 200, `Verification succeeds with HTTP 200 (Got ${verifyRes.status})`);
  assert(verifyRes.data?.message?.includes('Email verified successfully'), `Verification success message: "${verifyRes.data?.message}"`);

  // Test HTML Accept header renders friendly SmartPark UI
  const testHtmlEmail = `html_verify_${Date.now()}@smartpark.demo`;
  await request('POST', '/api/auth/register', { name: 'Html Tester', email: testHtmlEmail, password: testPassword });
  const htmlTokenData = await extractLatestDevEmail(testHtmlEmail);
  const verifyHtmlRes = await request('GET', `/api/auth/verify?token=${htmlTokenData.token}`, null, { Accept: 'text/html' });
  assert(verifyHtmlRes.status === 200, 'HTML verification returns HTTP 200');
  assert(verifyHtmlRes.raw.includes('Email Verified Successfully!') && verifyHtmlRes.raw.includes('/login'),
    'HTML response contains styled success card and link to sign in');

  // --- TEST E: Login after verification ---
  console.log('\n--- TEST E: Login After Verification ---');
  const verifiedLogin = await request('POST', '/api/auth/login', {
    email: testEmail,
    password: testPassword
  });
  assert(verifiedLogin.status === 200, `Login succeeds with HTTP 200 after verification (Got ${verifiedLogin.status})`);
  assert(verifiedLogin.data?.token, 'JWT/bearer token successfully issued');
  const customerToken = verifiedLogin.data.token;

  // Access protected customer route with issued token
  const profileRes = await request('GET', '/api/auth/me', null, { Authorization: `Bearer ${customerToken}` });
  assert(profileRes.status === 200, `Protected /api/auth/me accessible with issued token (Got ${profileRes.status})`);
  assert(profileRes.data?.email === testEmail, `Profile email matches verified user (${profileRes.data?.email})`);

  // --- TEST F: Reuse same verification token rejected ---
  console.log('\n--- TEST F: Reuse Same Verification Token Rejected (One-Time Use) ---');
  const reuseRes = await request('GET', `/api/auth/verify?token=${emailData.token}`);
  assert(reuseRes.status === 400, `Reused token rejected with HTTP 400 (Got ${reuseRes.status})`);
  assert(reuseRes.data?.message?.includes('Invalid or expired'), `Reused token reports invalid/expired: "${reuseRes.data?.message}"`);

  // --- TEST J: Password remains BCrypt protected ---
  console.log('\n--- TEST J: Password BCrypt Protection ---');
  const userRow = runH2Sql(`SELECT password_hash, password_salt FROM users WHERE email = '${testEmail}';`);
  assert(userRow.includes('$2a$') || userRow.includes('bcrypt'), 'Password stored as secure BCrypt hash');
  assert(!userRow.includes(testPassword), 'Raw password NEVER stored in database');

  // --- TEST K: Pre-seeded demo customer accounts continue working ---
  console.log('\n--- TEST K: Pre-Seeded Demo Customer Continues Working ---');
  const rahulLogin = await request('POST', '/api/auth/login', {
    email: 'rahul@gmail.com',
    password: 'customer123'
  });
  assert(rahulLogin.status === 200, `Demo customer rahul@gmail.com login succeeds (Got ${rahulLogin.status})`);
  assert(rahulLogin.data?.token, 'Demo customer receives session token');

  // --- TEST L: Admin login continues working ---
  console.log('\n--- TEST L: Admin Authentication Continues Working ---');
  const adminLogin = await request('POST', '/api/admin/login', {
    username: 'admin',
    password: 'admin123'
  });
  assert(adminLogin.status === 200, `Admin authentication succeeds (Got ${adminLogin.status})`);
  assert(adminLogin.data?.token, 'Admin receives admin bearer token');
  const adminRev = await request('GET', '/api/admin/revenue', null, { Authorization: `Bearer ${adminLogin.data.token}` });
  assert(adminRev.status === 200, `Admin accesses protected /api/admin/revenue (Got ${adminRev.status})`);

  console.log('\n===============================================================');
  console.log('  🎉 ALL EMAIL OWNERSHIP VERIFICATION TESTS (A - L) PASSED!   ');
  console.log('===============================================================\n');
}

runAudit().catch(err => {
  console.error('\n❌ AUDIT FAILED:', err);
  process.exit(1);
});

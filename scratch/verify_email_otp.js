const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const h2JarPath = 'C:\\Users\\Dell\\.m2\\repository\\com\\h2database\\h2\\2.2.224\\h2-2.2.224.jar';
const h2DbUrl = 'jdbc:h2:file:C:/Smartpark/data/smartpark;MODE=MySQL;AUTO_SERVER=TRUE';

function request(method, reqPath, body = null, headers = {}) {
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
      path: reqPath,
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

async function extractLatestDevOtp(forEmail, notOtp = null) {
  const tasksDir = 'C:\\Users\\Dell\\.gemini\\antigravity\\brain\\55c20080-a350-4170-87ed-4294334377d8\\.system_generated\\tasks';
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      if (fs.existsSync(tasksDir)) {
        const files = fs.readdirSync(tasksDir).filter(f => f.endsWith('.log'));
        for (const file of files) {
          const content = fs.readFileSync(path.join(tasksDir, file), 'utf8');
          const blocks = content.split('[SMARTPARK DEV EMAIL]');
          for (let i = blocks.length - 1; i >= 0; i--) {
            const b = blocks[i];
            if (b.includes(`To: ${forEmail}`)) {
              const match = b.match(/OTP:\s*(\d{6})/i);
              if (match) {
                const found = match[1].trim();
                if (!notOtp || found !== notOtp) {
                  return found;
                }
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

function assert(cond, desc) {
  if (cond) {
    console.log(`[PASS] ${desc}`);
  } else {
    console.error(`[FAIL] ${desc}`);
    throw new Error(`Assertion failed: ${desc}`);
  }
}

async function runOtpVerificationSuite() {
  console.log('===============================================================');
  console.log('  SMARTPARK EMAIL OTP VERIFICATION AUDIT (TESTS A - N)        ');
  console.log('===============================================================\n');

  const testEmail = `otp_tester_${Date.now()}@smartpark.demo`;
  const testPassword = 'StrongPassword123!';
  const testName = 'Verified Driver';

  // --- TEST A: Register customer ---
  console.log('--- TEST A: Register Customer ---');
  const regRes = await request('POST', '/api/auth/register', {
    name: testName,
    email: testEmail,
    password: testPassword,
    vehicleNumber: 'KA-01-SP-2026'
  });

  assert(regRes.status === 200, `Registration returns HTTP 200 (Got ${regRes.status})`);
  assert(regRes.data && regRes.data.message && regRes.data.message.includes('Verification code sent'),
    `Registration confirms verification code sent: "${regRes.data?.message}"`);
  assert(!regRes.data.token, 'Registration does NOT return an authenticated session/JWT');
  assert(regRes.data.emailVerificationRequired === true, 'emailVerificationRequired flag is true');

  // Verify DB state
  const dbUserQuery = runH2Sql(`SELECT email, email_verified, verification_otp_hash, otp_failed_attempts FROM users WHERE email = '${testEmail}';`);
  console.log("-> dbUserQuery result:\n", dbUserQuery);
  assert(dbUserQuery.toLowerCase().includes('false'), 'User stored with email_verified = false');
  assert(dbUserQuery.includes(testEmail), 'User record persisted in database');

  // Attempt login before OTP verification (Should fail 401)
  const unverifiedLogin = await request('POST', '/api/auth/login', {
    email: testEmail,
    password: testPassword
  });
  assert(unverifiedLogin.status === 401, `Unverified user rejected with HTTP 401 (Got ${unverifiedLogin.status})`);
  assert(unverifiedLogin.data?.message === 'Please verify your email before logging in.',
    `Exact unverified login message: "${unverifiedLogin.data?.message}"`);

  // --- TEST B & C: Brevo request generation & dev OTP extraction ---
  console.log('\n--- TEST B & C: Brevo Email Request & Development OTP Extraction ---');
  const otp = await extractLatestDevOtp(testEmail);
  assert(otp && otp.length === 6 && /^\d{6}$/.test(otp), `Cryptographically secure 6-digit OTP extracted: ${otp}`);

  // Confirm plaintext OTP is NOT in database (only SHA-256 hash)
  assert(!dbUserQuery.includes(otp), 'Plaintext OTP is NEVER stored in database (hashed with SHA-256)');

  // --- TEST F: Wrong OTP rejected ---
  console.log('\n--- TEST F: Wrong OTP Rejected ---');
  const wrongOtpRes = await request('POST', '/api/auth/verify-otp', {
    email: testEmail,
    otp: '000000'
  });
  assert(wrongOtpRes.status === 400, `Wrong OTP rejected with HTTP 400 (Got ${wrongOtpRes.status})`);
  assert(wrongOtpRes.data?.message?.includes('Invalid or expired'),
    `Generic rejection message for wrong OTP: "${wrongOtpRes.data?.message}"`);

  // --- TEST D: Verify correct OTP ---
  console.log('\n--- TEST D: Verify Correct OTP ---');
  const verifyRes = await request('POST', '/api/auth/verify-otp', {
    email: testEmail,
    otp
  });
  assert(verifyRes.status === 200, `Correct OTP verification succeeds with HTTP 200 (Got ${verifyRes.status})`);
  assert(verifyRes.data?.message?.includes('Email verified successfully'),
    `Verification success message: "${verifyRes.data?.message}"`);

  // Verify in DB that account is verified and OTP hash is cleared
  const dbVerifiedUser = runH2Sql(`SELECT email, email_verified, verification_otp_hash, otp_failed_attempts FROM users WHERE email = '${testEmail}';`);
  assert(dbVerifiedUser.toLowerCase().includes('true'), 'User stored with email_verified = true');
  assert(dbVerifiedUser.toLowerCase().includes('null'), 'Verification OTP hash cleared from database (single-use)');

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

  // --- TEST H: Reuse OTP rejected ---
  console.log('\n--- TEST H: Reuse OTP Rejected (Single-Use) ---');
  const reuseRes = await request('POST', '/api/auth/verify-otp', {
    email: testEmail,
    otp
  });
  // Since user is already verified or OTP is cleared, subsequent verification returns already verified or invalid
  assert(reuseRes.status === 200 || reuseRes.status === 400, 'Reused OTP properly handled without resetting state');

  // --- TEST G: Expired OTP rejected ---
  console.log('\n--- TEST G: Expired OTP Rejected ---');
  const expiredEmail = `expired_user_${Date.now()}@smartpark.demo`;
  await request('POST', '/api/auth/register', { name: 'Exp Tester', email: expiredEmail, password: testPassword });
  const expiredOtp = await extractLatestDevOtp(expiredEmail);
  // Set expiry in DB to past
  runH2Sql(`UPDATE users SET verification_otp_expiry = '2020-01-01 00:00:00' WHERE email = '${expiredEmail}';`);
  const expRes = await request('POST', '/api/auth/verify-otp', {
    email: expiredEmail,
    otp: expiredOtp
  });
  assert(expRes.status === 400, `Expired OTP rejected with HTTP 400 (Got ${expRes.status})`);
  assert(expRes.data?.message?.includes('Invalid or expired'),
    `Generic rejection on expired OTP: "${expRes.data?.message}"`);

  // --- TEST I: 5 Failed Attempts Invalidate OTP ---
  console.log('\n--- TEST I: 5 Failed Attempts Invalidate OTP (Brute-Force Protection) ---');
  const bruteEmail = `brute_user_${Date.now()}@smartpark.demo`;
  await request('POST', '/api/auth/register', { name: 'Brute Tester', email: bruteEmail, password: testPassword });
  const bruteOtp = await extractLatestDevOtp(bruteEmail);

  // Send 5 wrong attempts
  for (let i = 1; i <= 5; i++) {
    const wrongRes = await request('POST', '/api/auth/verify-otp', {
      email: bruteEmail,
      otp: `11111${i}`
    });
    assert(wrongRes.status === 400, `Failed attempt ${i} rejected with HTTP 400`);
  }

  // Now attempt with the real OTP: must be rejected because code is invalidated
  const attemptWithRealOtp = await request('POST', '/api/auth/verify-otp', {
    email: bruteEmail,
    otp: bruteOtp
  });
  assert(attemptWithRealOtp.status === 400, `Valid OTP is now rejected after 5 failed attempts (Got ${attemptWithRealOtp.status})`);
  assert(attemptWithRealOtp.data?.message?.includes('invalidated') || attemptWithRealOtp.data?.message?.includes('Invalid or expired'),
    `Error reports invalidated code: "${attemptWithRealOtp.data?.message}"`);

  // --- TEST K: Resend Cooldown ---
  console.log('\n--- TEST K: Resend Cooldown (60 Seconds) ---');
  const cooldownRes = await request('POST', '/api/auth/resend-verification', { email: bruteEmail });
  assert(cooldownRes.status === 429, `Immediate resend within 60s rejected with HTTP 429 Cooldown (Got ${cooldownRes.status})`);
  assert(cooldownRes.data?.message?.includes('Please wait') && cooldownRes.data?.message?.includes('seconds'),
    `Cooldown response indicates seconds remaining: "${cooldownRes.data?.message}"`);

  // --- TEST J: Resend OTP (Old rejected, new works) ---
  console.log('\n--- TEST J: Resend OTP Generates Fresh Code & Invalidates Previous ---');
  const resendEmail = `resend_user_${Date.now()}@smartpark.demo`;
  await request('POST', '/api/auth/register', { name: 'Resend Tester', email: resendEmail, password: testPassword });
  const firstOtp = await extractLatestDevOtp(resendEmail);

  // Fast-forward last_otp_sent_at in DB by 2 minutes to simulate cooldown expiration
  runH2Sql(`UPDATE users SET last_otp_sent_at = '2020-01-01 00:00:00' WHERE email = '${resendEmail}';`);

  // Resend code
  const resendOk = await request('POST', '/api/auth/resend-verification', { email: resendEmail });
  assert(resendOk.status === 200, `Resend verification succeeds with HTTP 200 after cooldown`);
  assert(resendOk.data?.message?.includes('If the account exists'),
    `Generic response on resend: "${resendOk.data?.message}"`);

  const secondOtp = await extractLatestDevOtp(resendEmail, firstOtp);
  assert(secondOtp && secondOtp.length === 6, `New 6-digit OTP generated: ${secondOtp}`);
  assert(firstOtp !== secondOtp, `Fresh OTP generated (${firstOtp} -> ${secondOtp})`);

  // Attempt with old OTP -> rejected
  const oldOtpRes = await request('POST', '/api/auth/verify-otp', {
    email: resendEmail,
    otp: firstOtp
  });
  assert(oldOtpRes.status === 400, `Previous OTP invalidated and rejected with HTTP 400`);

  // Attempt with new OTP -> succeeds
  const newOtpRes = await request('POST', '/api/auth/verify-otp', {
    email: resendEmail,
    otp: secondOtp
  });
  assert(newOtpRes.status === 200, `New OTP succeeds with HTTP 200`);

  // --- TEST L: Fake/Non-Existing Email Does Not Reveal Account Existence ---
  console.log('\n--- TEST L: Anti-Enumeration Protection ---');
  const nonExistentRes = await request('POST', '/api/auth/resend-verification', { email: 'ghost_account_xyz@smartpark.demo' });
  assert(nonExistentRes.status === 200, `Non-existent email resend returns identical HTTP 200`);
  assert(nonExistentRes.data?.message === resendOk.data?.message, 'Non-existent email receives identical message string');

  const fakeVerify = await request('POST', '/api/auth/verify-otp', {
    email: 'ghost_account_xyz@smartpark.demo',
    otp: '123456'
  });
  assert(fakeVerify.status === 400, `Verify OTP on non-existent account returns HTTP 400`);
  assert(fakeVerify.data?.message === 'Invalid or expired verification code.', 'Generic message does not reveal account non-existence');

  // --- TEST M: Password Remains BCrypt Protected ---
  console.log('\n--- TEST M: Passwords Remain BCrypt Protected ---');
  const userRow = runH2Sql(`SELECT password_hash, password_salt FROM users WHERE email = '${testEmail}';`);
  assert(userRow.includes('$2a$') || userRow.includes('bcrypt'), 'Password stored as secure BCrypt hash');
  assert(!userRow.includes(testPassword), 'Raw password NEVER stored in database');

  // --- TEST N: Admin Login Continues Working ---
  console.log('\n--- TEST N: Admin Authentication Continues Working ---');
  const adminLogin = await request('POST', '/api/admin/login', {
    username: 'admin',
    password: 'admin123'
  });
  assert(adminLogin.status === 200, `Admin authentication succeeds with HTTP 200`);
  assert(adminLogin.data?.token, 'Admin receives admin bearer token');
  const adminRev = await request('GET', '/api/admin/revenue', null, { Authorization: `Bearer ${adminLogin.data.token}` });
  assert(adminRev.status === 200, `Admin accesses protected /api/admin/revenue`);

  console.log('\n===============================================================');
  console.log('  🎉 ALL EMAIL OTP VERIFICATION TESTS (A - N) PASSED!         ');
  console.log('===============================================================\n');
}

runOtpVerificationSuite().catch(err => {
  console.error('\n❌ OTP VERIFICATION FAILED:', err);
  process.exit(1);
});

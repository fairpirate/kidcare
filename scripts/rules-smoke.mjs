// Run only through Firebase emulators. No production credentials or data are used.
import assert from 'node:assert/strict';
const project = 'demo-kidscare';
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!firestoreHost?.startsWith('127.0.0.1:') || !authHost?.startsWith('127.0.0.1:')) {
  throw new Error('Run with npm run test:rules; local Firebase emulators are required.');
}
const base = `http://${firestoreHost}/v1/projects/${project}/databases/(default)/documents`;
async function account(email) {
  const response = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'EmulatorOnly123!', returnSecureToken: true }),
  });
  assert.equal(response.status, 200, 'Emulator signup failed');
  return response.json();
}
const field = value => typeof value === 'boolean' ? { booleanValue: value } : { stringValue: value };
async function write(path, data, user, allowed, label) {
  const response = await fetch(`${base}/${path}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json', ...(user ? { authorization: `Bearer ${user.idToken}` } : {}) },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, field(value)])) }),
  });
  assert.equal(response.status, allowed ? 200 : 403, `${label}: ${await response.text()}`);
  console.log(`PASS ${label}`);
}
async function read(path, user, allowed, label) {
  const response = await fetch(`${base}/${path}`, { headers: user ? { authorization: `Bearer ${user.idToken}` } : {} });
  assert.equal(response.status, allowed ? 200 : 403, label);
  console.log(`PASS ${label}`);
}
await fetch(`http://${firestoreHost}/emulator/v1/projects/${project}/databases/(default)/documents`, { method: 'DELETE' });
const owner = await account(`owner-${Date.now()}@example.test`);
const outsider = await account(`outsider-${Date.now()}@example.test`);
const reader = await account(`reader-${Date.now()}@example.test`);
const family = 'families/test-family';
const member = (user, role) => ({ uid: user.localId, familyId: 'test-family', role, status: 'active', displayName: 'Synthetic account' });
await write(family, { ownerId: owner.localId, name: 'Synthetic family' }, owner, true, 'owner creates family');
await write(`${family}/familyMembers/${owner.localId}`, member(owner, 'owner'), owner, true, 'owner bootstraps own membership');
await write(`${family}/familyMembers/${outsider.localId}`, member(outsider, 'owner'), outsider, false, 'outsider cannot self-enroll as owner');
await write(`${family}/familyMembers/${outsider.localId}`, member(outsider, 'parent'), outsider, false, 'outsider cannot self-enroll as parent');
await write(`${family}/familyMembers/${reader.localId}`, member(reader, 'read_only_caregiver'), owner, true, 'owner grants read-only access');
await write(`${family}/childProfiles/child`, { familyId: 'test-family', displayName: 'Fictional child' }, owner, true, 'owner writes child profile');
await read(`${family}/childProfiles/child`, reader, true, 'read-only caregiver reads child profile');
await read(`${family}/childProfiles/child`, outsider, false, 'outsider cannot read child profile');
await read(`${family}/childProfiles/child`, null, false, 'signed-out user cannot read child profile');
await write(`${family}/childProfiles/child`, { familyId: 'test-family', displayName: 'Changed' }, reader, false, 'read-only caregiver cannot change profile');
await write(`${family}/familyMembers/${reader.localId}`, member(reader, 'owner'), reader, false, 'read-only caregiver cannot escalate role');
await write(family, { ownerId: outsider.localId, name: 'Changed' }, owner, false, 'family owner identity is immutable');
await write(`${family}/careEvents/public`, { familyId: 'test-family', isPrivate: false, title: 'Synthetic meal' }, owner, true, 'owner syncs non-private care record');
await write(`${family}/careEvents/private`, { familyId: 'test-family', isPrivate: true, title: 'Private observation' }, owner, false, 'private care records cannot sync');
await write(`${family}/notificationPreferences/${outsider.localId}`, { fcmToken: 'synthetic' }, outsider, false, 'outsider cannot register notifications');
const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
if (!storageHost?.startsWith('127.0.0.1:')) throw new Error('Local Storage emulator is required.');
const bucket = 'demo-kidscare.appspot.com';
async function upload(path, user, contentType, allowed, label, size = 32) {
  const boundary = 'kidscare-emulator-boundary';
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=utf-8\r\n\r\n${JSON.stringify({ name: path, contentType })}\r\n--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`),
    Buffer.alloc(size), Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const response = await fetch(`http://${storageHost}/v0/b/${bucket}/o?name=${encodeURIComponent(path)}`, {
    method: 'POST', headers: { authorization: `Firebase ${user.idToken}`,
      'x-goog-upload-protocol': 'multipart', 'content-type': `multipart/related; boundary=${boundary}` }, body,
  });
  assert.equal(response.status, allowed ? 200 : 403, `${label}: ${await response.text()}`);
  console.log(`PASS ${label}`);
}
await upload('families/test-family/incidents/test/owner.jpg', owner, 'image/jpeg', true, 'owner uploads incident image');
await upload('families/test-family/incidents/test/reader.jpg', reader, 'image/jpeg', false, 'read-only caregiver cannot upload incident image');
await upload('families/test-family/incidents/test/outsider.jpg', outsider, 'image/jpeg', false, 'outsider cannot upload incident image');
await upload('families/test-family/profiles/child/file.txt', owner, 'text/plain', false, 'non-image upload rejected');
await upload('families/test-family/profiles/child/large.jpg', owner, 'image/jpeg', false, 'oversized image rejected', 5 * 1024 * 1024);
console.log('All 20 Firestore and Storage rules checks passed.');

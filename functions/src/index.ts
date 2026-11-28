import * as admin from 'firebase-admin';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

admin.initializeApp();

/**
 * Sends Firebase Cloud Messaging push notifications to authorized family members
 * when a WARNING or URGENT safety incident is recorded.
 */
export const notifyFamilyOnSafetyIncident = onDocumentCreated(
  'families/{familyId}/safetyIncidents/{incidentId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const alertLevel = String(data.alertLevel || 'INFORMATION');
    if (alertLevel !== 'WARNING' && alertLevel !== 'URGENT') {
      return;
    }

    const familyId = event.params.familyId;
    const membersSnap = await admin
      .firestore()
      .collection(`families/${familyId}/familyMembers`)
      .where('status', '==', 'active')
      .get();

    const tokens: string[] = [];
    for (const memberDoc of membersSnap.docs) {
      const prefSnap = await admin
        .firestore()
        .doc(`families/${familyId}/notificationPreferences/${memberDoc.id}`)
        .get();
      const fcmToken = prefSnap.data()?.fcmToken;
      if (typeof fcmToken === 'string' && fcmToken.length > 0) {
        tokens.push(fcmToken);
      }
    }

    if (tokens.length === 0) return;

    await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: `KidsCare ${alertLevel}: ${String(data.category || 'Safety Check')}`,
        body: String(data.suggestedInspection || 'Please check the supervised area.'),
      },
      data: {
        familyId,
        incidentId: event.params.incidentId,
        alertLevel,
      },
    });
  }
);

/**
 * Mints a short-lived Wispr Flow client token using a server-side secret.
 * Never exposes the organization's Wispr Flow API key to the browser.
 */
export const getWisprClientToken = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const wisprApiKey = process.env.WISPR_FLOW_API_KEY;
  if (!wisprApiKey) {
    throw new HttpsError(
      'failed-precondition',
      'Official Wispr Flow API key is not configured on the server.'
    );
  }

  const response = await fetch('https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${wisprApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: request.auth.uid,
      duration_secs: 600,
    }),
  });

  if (!response.ok) {
    throw new HttpsError('unavailable', 'Unable to mint Wispr Flow client token.');
  }

  return await response.json();
});

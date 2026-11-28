// Firebase Cloud Messaging Service Worker
// This file must be served from the root of your domain: /firebase-messaging-sw.js

importScripts('https://www.gstatic.com/firebasejs/11.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.0.0/firebase-messaging-compat.js');

// Firebase config is injected at build time via firebase-messaging-sw-config.js
// or we read it from the service worker's search params (set by NotificationService).
// Fallback: read from URL query string passed by the client.
self.addEventListener('install', (event) => {
  self.skipWaiting();
  console.log('[FCM SW] installed');
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
  console.log('[FCM SW] activated');
});

// The config is passed via a custom postMessage from the main thread
// (NotificationService calls sw.postMessage({ type: 'FIREBASE_CONFIG', config: {...} }))
let messagingInitialized = false;

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'FIREBASE_CONFIG' && !messagingInitialized) {
    try {
      firebase.initializeApp(event.data.config);
      const messaging = firebase.messaging();

      // Handle background messages
      messaging.onBackgroundMessage((payload) => {
        console.log('[FCM SW] Background message received:', payload);
        const notification = payload.notification || {};
        const notifTitle = notification.title || 'KidsCare AI';
        const notifBody = notification.body || 'You have a new alert.';
        const notifOptions = {
          body: notifBody,
          icon: '/icon-192.png',
          badge: '/icon-72.png',
          tag: payload.data?.incidentId || 'kidscare-alert',
          data: payload.data || {},
          vibrate: [200, 100, 200],
          requireInteraction: (payload.data?.alertLevel === 'URGENT'),
        };
        self.registration.showNotification(notifTitle, notifOptions);
      });

      messagingInitialized = true;
      console.log('[FCM SW] Firebase Messaging initialized');
    } catch (err) {
      console.error('[FCM SW] Firebase init error:', err);
    }
  }
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = '/tabs/guardian';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.focus();
          if ('navigate' in client) client.navigate(url);
          return;
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

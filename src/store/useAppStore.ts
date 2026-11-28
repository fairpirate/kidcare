import { create } from 'zustand';
import type {
  CareEvent,
  ChildProfile,
  ConsentState,
  FamilyMember,
  MonitoringSession,
  SafetyIncident,
  SupportedLanguage,
  UserAccount,
  VoiceSettings,
} from '../types/domain';
import { authService } from '../services/AuthService';
import { childProfileService } from '../services/ChildProfileService';
import { careTimelineService } from '../services/CareTimelineService';
import { safetyAlertService } from '../services/SafetyAlertService';
import { familyService } from '../services/FamilyService';
import { consentService } from '../services/ConsentService';
import { textToSpeechService } from '../services/TextToSpeechService';
import { syncService } from '../services/SyncService';
import { notificationService } from '../services/NotificationService';
import {
  DEMO_CARE_EVENTS,
  DEMO_CHILDREN,
  DEMO_FAMILY_MEMBERS,
  DEMO_INCIDENTS,
} from '../data/demoData';
import i18n from '../i18n';
import { speechInputService } from '../services/SpeechInputService';
import { subscribeFamilyData } from '../services/FamilyDataService';
import { localStorageService } from '../services/LocalStorageService';

interface AppStore {
  user: UserAccount | null;
  initialized: boolean;
  demoMode: boolean;
  isOnline: boolean;
  children: ChildProfile[];
  selectedChildId: string;
  members: FamilyMember[];
  events: CareEvent[];
  incidents: SafetyIncident[];
  consent: ConsentState;
  voiceSettings: VoiceSettings;
  monitoringSession: MonitoringSession | null;
  isTtsSpeaking: boolean;
  ttsBannerText?: string;
  darkMode: boolean;
  pendingSyncCount: number;
  syncError: string;

  initialize: () => () => void;
  enterDemoMode: () => void;
  setUser: (user: UserAccount | null) => void;
  logout: () => Promise<void>;
  selectChild: (childId: string) => void;
  upsertChild: (profile: Omit<ChildProfile, 'ageGroup' | 'createdAt' | 'updatedAt'> & { createdAt?: string }) => Promise<void>;
  addCareEvent: (event: Omit<CareEvent, 'id' | 'syncedToCloud'>) => Promise<CareEvent>;
  refreshIncidents: () => void;
  updateIncidentStatus: (incidentId: string, status: SafetyIncident['status']) => void;
  updateConsent: (partial: Partial<ConsentState>) => void;
  updateVoiceSettings: (partial: Partial<VoiceSettings>) => void;
  setMonitoringSession: (session: MonitoringSession | null) => void;
  setLanguage: (lang: SupportedLanguage) => void;
  toggleDarkMode: () => void;
  flushSyncQueue: () => Promise<void>;
  inviteCaregiver: (email: string, name: string, role: 'parent' | 'authorized_caregiver' | 'read_only_caregiver') => Promise<void>;
  revokeCaregiver: (memberUid: string) => Promise<void>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  user: null,
  initialized: false,
  demoMode: false,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  children: [],
  selectedChildId: '',
  members: [],
  events: [],
  incidents: [],
  consent: consentService.getConsent(),
  voiceSettings: textToSpeechService.getSettings(),
  monitoringSession: null,
  isTtsSpeaking: false,
  ttsBannerText: undefined,
  darkMode: false,
  pendingSyncCount: syncService.getQueue().length,
  syncError: '',

  initialize: () => {
    const savedDemo = authService.getSavedDemoUser();
    localStorageService.setScope(savedDemo?.activeFamilyId || 'signed-out');
    const existingChildren = childProfileService.getChildren();

    if (savedDemo) {
      const children = existingChildren.length > 0 ? existingChildren : DEMO_CHILDREN;
      if (existingChildren.length === 0) childProfileService.saveChildrenLocally(children);

      const events = careTimelineService.getEvents();
      if (events.length === 0) careTimelineService.saveEventsLocally(DEMO_CARE_EVENTS);

      const incidents = safetyAlertService.getIncidents();
      if (incidents.length === 0) safetyAlertService.saveIncidentsLocally(DEMO_INCIDENTS);

      const members = familyService.getMembers();
      if (members.length === 0) familyService.saveMembersLocally(DEMO_FAMILY_MEMBERS);

      set({
        user: savedDemo,
        demoMode: true,
        initialized: true,
        children,
        selectedChildId: children[0]?.id || '',
        events: careTimelineService.getEvents(),
        incidents: safetyAlertService.getIncidents(),
        members: familyService.getMembers(),
      });
    } else {
      set({
        children: existingChildren,
        selectedChildId: existingChildren[0]?.id || '',
        events: careTimelineService.getEvents(),
        incidents: safetyAlertService.getIncidents(),
        members: familyService.getMembers(),
      });
    }

    let active = true;
    let authRevision = 0;
    const unsubscribeAuth = authService.subscribeAuth((firebaseUser) => {
      const revision = ++authRevision;
      if (get().demoMode) return;
      if (!firebaseUser) {
        get().setUser(null);
        return;
      }
      if (get().user?.uid === firebaseUser.uid) {
        set({ initialized: true });
        return;
      }
      void authService.ensureUserDocument(firebaseUser).then((account) => {
        if (active && revision === authRevision && !get().demoMode) {
          get().setUser(account);
          set({ initialized: true });
        }
      }).catch((error) => {
        console.error('[Auth] Could not restore account:', error);
        if (active && revision === authRevision) set({ initialized: true });
      });
    });

    let stopFamilySync = () => {};
    let subscribedFamily = '';
    const watchFamily = () => {
      const user = get().user;
      const familyId = user && !get().demoMode && user.onboardingCompleted !== false
        ? user.activeFamilyId || `family_${user.uid}` : '';
      if (familyId === subscribedFamily) return;
      stopFamilySync();
      subscribedFamily = familyId;
      if (!familyId) return;
      stopFamilySync = subscribeFamilyData(familyId, () => {
        if (!active || localStorageService.getScope() !== familyId) return;
        const children = childProfileService.getChildren();
        set({ children, events: careTimelineService.getEvents(), incidents: safetyAlertService.getIncidents(),
          members: familyService.getMembers(), selectedChildId: children.some((child) => child.id === get().selectedChildId)
            ? get().selectedChildId : children[0]?.id || '', syncError: '' });
      }, (message) => { if (active && subscribedFamily === familyId) set({ syncError: message }); });
      void get().flushSyncQueue();
    };
    const unsubscribeStore = useAppStore.subscribe(watchFamily);
    watchFamily();

    const unsubscribeSpeech = textToSpeechService.subscribe((speaking, text) => {
      set({ isTtsSpeaking: speaking, ttsBannerText: text });
    });

    const handleOnline = () => {
      set({ isOnline: true });
      if (get().user && !get().demoMode) void get().flushSyncQueue();
    };
    const handleOffline = () => set({ isOnline: false });
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      active = false;
      unsubscribeAuth();
      unsubscribeSpeech();
      unsubscribeStore();
      stopFamilySync();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  },

  enterDemoMode: () => {
    const demoUser = authService.signInDemoUser();
    localStorageService.setScope(demoUser.activeFamilyId!);
    if (!childProfileService.getChildren().length) childProfileService.saveChildrenLocally(DEMO_CHILDREN);
    if (!careTimelineService.getEvents().length) careTimelineService.saveEventsLocally(DEMO_CARE_EVENTS);
    if (!safetyAlertService.getIncidents().length) safetyAlertService.saveIncidentsLocally(DEMO_INCIDENTS);
    if (!familyService.getMembers().length) familyService.saveMembersLocally(DEMO_FAMILY_MEMBERS);

    set({
      user: demoUser,
      initialized: true,
      demoMode: true,
      children: childProfileService.getChildren(),
      selectedChildId: childProfileService.getChildren()[0]?.id || '',
      events: careTimelineService.getEvents(),
      incidents: safetyAlertService.getIncidents(),
      members: familyService.getMembers(),
    });
  },

  setUser: (user) => {
    if (user && !user.uid.startsWith('demo-')) authService.clearDemoSession();
    localStorageService.setScope(user ? user.activeFamilyId || `family_${user.uid}` : 'signed-out');
    const children = childProfileService.getChildren();
    set({ user, demoMode: !!user?.uid.startsWith('demo-'), initialized: true, children,
      selectedChildId: children.some((c) => c.id === get().selectedChildId) ? get().selectedChildId : children[0]?.id || '',
      events: careTimelineService.getEvents(), incidents: safetyAlertService.getIncidents(), members: familyService.getMembers(),
      pendingSyncCount: syncService.getQueue().length,
    });
    // Register FCM token when a real (non-demo) user signs in with push consent
    if (user && !user.uid.startsWith('demo-')) {
      const familyId = user.activeFamilyId || ('family_' + user.uid);
      void notificationService.registerFCMToken(familyId, user.uid);
    }
  },

  logout: async () => {
    await authService.logout(get().demoMode);
    localStorageService.setScope('signed-out');
    textToSpeechService.stopAll();
    set({ user: null, demoMode: false, children: [], selectedChildId: '',
      members: [], events: [], incidents: [], monitoringSession: null, syncError: '', pendingSyncCount: 0 });
  },

  selectChild: (childId) => set({ selectedChildId: childId }),

  upsertChild: async (profile) => {
    const saved = await childProfileService.upsertChild(profile);
    const children = childProfileService.getChildren();
    set({
      children,
      selectedChildId: get().selectedChildId || saved.id,
      pendingSyncCount: syncService.getQueue().length,
    });
    void get().flushSyncQueue();
  },

  addCareEvent: async (event) => {
    const created = await careTimelineService.addEvent(event);
    set({
      events: careTimelineService.getEvents(),
      pendingSyncCount: syncService.getQueue().length,
    });
    void get().flushSyncQueue();
    return created;
  },

  refreshIncidents: () => {
    set({ incidents: safetyAlertService.getIncidents() });
    void get().flushSyncQueue();
  },

  updateIncidentStatus: (incidentId, status) => {
    const name = get().user?.displayName || 'Parent';
    const updated = safetyAlertService.updateIncidentStatus(incidentId, status, name);
    set({ incidents: updated });
    void get().flushSyncQueue();
  },

  updateConsent: (partial) => {
    const updated = consentService.updateConsent(partial);
    if (partial.externalVoiceTranscription === false) speechInputService.stopListening();
    set({ consent: updated });
  },

  updateVoiceSettings: (partial) => {
    const updated = textToSpeechService.updateSettings(partial);
    if (partial.language) {
      void i18n.changeLanguage(partial.language);
    }
    set({ voiceSettings: updated });
  },

  setMonitoringSession: (session) => set({ monitoringSession: session }),

  setLanguage: (lang) => {
    void i18n.changeLanguage(lang);
    const updated = textToSpeechService.updateSettings({ language: lang });
    set({ voiceSettings: updated });
  },

  toggleDarkMode: () => {
    const next = !get().darkMode;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('dark-theme', next);
      document.body.classList.toggle('light-theme', !next);
    }
    set({ darkMode: next });
  },

  flushSyncQueue: async () => {
    if (!get().user || get().demoMode) return;
    const user = get().user!;
    await syncService.flush(user.activeFamilyId || `family_${user.uid}`);
    if (get().user?.uid === user.uid) set({ pendingSyncCount: syncService.getQueue().length, events: careTimelineService.getEvents() });
  },

  inviteCaregiver: async (email, name, role) => {
    const user = get().user;
    const familyId = user?.activeFamilyId || 'demo-family-1';
    await familyService.inviteCaregiver(familyId, user?.uid || 'owner', email, name, role);
    set({ members: familyService.getMembers() });
    void get().flushSyncQueue();
  },

  revokeCaregiver: async (memberUid) => {
    const user = get().user;
    const familyId = user?.activeFamilyId || 'demo-family-1';
    const updated = await familyService.revokeCaregiverAccess(familyId, user?.uid || 'owner', memberUid);
    set({ members: updated });
    void get().flushSyncQueue();
  },
}));

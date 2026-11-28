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
import { notificationService } from '../services/NotificationService';
import {
  DEMO_CARE_EVENTS,
  DEMO_CHILDREN,
  DEMO_FAMILY_MEMBERS,
  DEMO_INCIDENTS,
} from '../data/demoData';
import i18n from '../i18n';

interface AppStore {
  user: UserAccount | null;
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

  initialize: () => void;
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

  initialize: () => {
    const savedDemo = authService.getSavedDemoUser();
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

    textToSpeechService.subscribe((speaking, text) => {
      set({ isTtsSpeaking: speaking, ttsBannerText: text });
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        set({ isOnline: true });
        void get().flushSyncQueue();
      });
      window.addEventListener('offline', () => {
        set({ isOnline: false });
      });
    }
  },

  enterDemoMode: () => {
    const demoUser = authService.signInDemoUser();
    childProfileService.saveChildrenLocally(DEMO_CHILDREN);
    careTimelineService.saveEventsLocally(DEMO_CARE_EVENTS);
    safetyAlertService.saveIncidentsLocally(DEMO_INCIDENTS);
    familyService.saveMembersLocally(DEMO_FAMILY_MEMBERS);

    set({
      user: demoUser,
      demoMode: true,
      children: DEMO_CHILDREN,
      selectedChildId: DEMO_CHILDREN[0].id,
      events: DEMO_CARE_EVENTS,
      incidents: DEMO_INCIDENTS,
      members: DEMO_FAMILY_MEMBERS,
    });
  },

  setUser: (user) => {
    set({ user });
    // Register FCM token when a real (non-demo) user signs in with push consent
    if (user && !user.uid.startsWith('demo-')) {
      const familyId = user.activeFamilyId || ('family_' + user.uid);
      void notificationService.registerFCMToken(familyId, user.uid);
    }
  },

  logout: async () => {
    await authService.logout();
    set({ user: null, demoMode: false });
  },

  selectChild: (childId) => set({ selectedChildId: childId }),

  upsertChild: async (profile) => {
    const saved = await childProfileService.upsertChild(profile);
    const children = childProfileService.getChildren();
    set({
      children,
      selectedChildId: get().selectedChildId || saved.id,
    });
  },

  addCareEvent: async (event) => {
    const created = await careTimelineService.addEvent(event);
    set({
      events: careTimelineService.getEvents(),
      pendingSyncCount: syncService.getQueue().length,
    });
    return created;
  },

  refreshIncidents: () => {
    set({ incidents: safetyAlertService.getIncidents() });
  },

  updateIncidentStatus: (incidentId, status) => {
    const name = get().user?.displayName || 'Parent';
    const updated = safetyAlertService.updateIncidentStatus(incidentId, status, name);
    set({ incidents: updated });
  },

  updateConsent: (partial) => {
    const updated = consentService.updateConsent(partial);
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
    await syncService.flush();
    set({ pendingSyncCount: syncService.getQueue().length });
  },

  inviteCaregiver: async (email, name, role) => {
    const user = get().user;
    const familyId = user?.activeFamilyId || 'demo-family-1';
    await familyService.inviteCaregiver(familyId, user?.uid || 'owner', email, name, role);
    set({ members: familyService.getMembers() });
  },

  revokeCaregiver: async (memberUid) => {
    const user = get().user;
    const familyId = user?.activeFamilyId || 'demo-family-1';
    const updated = await familyService.revokeCaregiverAccess(familyId, user?.uid || 'owner', memberUid);
    set({ members: updated });
  },
}));

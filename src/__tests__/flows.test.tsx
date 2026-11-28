import React from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { Router, useLocation } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import { AppRoutes } from '../App';
import { useAppStore } from '../store/useAppStore';
import { authService } from '../services/AuthService';
import { getFirebaseAuth, getFirebaseDb } from '../config/firebase';
import { DEMO_CHILDREN, DEMO_CARE_EVENTS } from '../data/demoData';
import { familyService } from '../services/FamilyService';
import { syncService } from '../services/SyncService';

vi.mock('../config/firebase', () => ({
  getFirebaseDb: vi.fn(() => null),
  getFirebaseAuth: vi.fn(() => null),
  getFirebaseApp: () => null,
  getFirebaseMessaging: () => null,
  isFirebaseConfigured: () => false,
}));
vi.mock('@ionic/react-router', () => ({ IonReactRouter: ({ children }: React.PropsWithChildren) => <div>{children}</div> }));
vi.mock('@ionic/react', () => ({
  setupIonicReact: () => {},
  IonApp: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  IonRouterOutlet: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  IonTabs: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  IonTabBar: () => null, IonTabButton: () => null, IonIcon: () => null, IonLabel: () => null,
}));
vi.mock('../pages/AuthPage', () => ({ AuthPage: () => <div>Sign-in screen</div> }));
vi.mock('../pages/SettingsHubPage', () => ({ SettingsHubPage: () => <div>Settings screen</div> }));
vi.mock('../pages/HomeDashboardPage', () => ({ HomeDashboardPage: () => <div>Home screen</div> }));
vi.mock('../pages/GuardianMonitorPage', () => ({ GuardianMonitorPage: () => <div>Guardian screen</div> }));
vi.mock('../pages/SpeakAndCarePage', () => ({ SpeakAndCarePage: () => <div>Speak screen</div> }));
vi.mock('../pages/RoutinePage', () => ({ RoutinePage: () => <div>Routine screen</div> }));
vi.mock('../pages/InsightsPage', () => ({ InsightsPage: () => <div>Insights screen</div> }));
vi.mock('../pages/PhotoAssistantPage', () => ({ PhotoAssistantPage: () => <div>Photo screen</div> }));
vi.mock('../pages/OnboardingPage', () => ({ OnboardingPage: () => <div>Onboarding screen</div> }));
vi.mock('../pages/DeviceManagementPage', () => ({ DeviceManagementPage: () => <div>Devices screen</div> }));

const initialState = useAppStore.getState();
function Location() { return <output>{useLocation().pathname}</output>; }
function openPath(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  render(<Router history={history}><AppRoutes /><Location /></Router>);
  return history;
}

beforeEach(() => {
  window.localStorage.clear();
  useAppStore.setState({ ...initialState, initialized: true });
  vi.clearAllMocks();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Navigation and session flows', () => {
  it.each(['/tabs/home', '/settings', '/devices', '/photo-assistant', '/onboarding', '/missing'])(
    'redirects signed-out visits to %s to sign-in', (path) => {
      const history = openPath(path);
      expect(history.location.pathname).toBe('/auth');
      expect(screen.getByText('Sign-in screen')).toBeInTheDocument();
    });

  it('launches demo, signs out from settings, and blocks browser back', async () => {
    const history = openPath('/auth');
    act(() => useAppStore.getState().enterDemoMode());
    expect(screen.getByText('Home screen')).toBeInTheDocument();
    act(() => history.push('/settings'));
    expect(screen.getByText('Settings screen')).toBeInTheDocument();
    await act(() => useAppStore.getState().logout());
    expect(history.location.pathname).toBe('/auth');
    expect(screen.getByText('Sign-in screen')).toBeInTheDocument();
    expect(authService.getSavedDemoUser()).toBeNull();
    expect(useAppStore.getState().children).toEqual([]);
    expect(getFirebaseAuth).not.toHaveBeenCalled();
    act(() => history.goBack());
    expect(history.location.pathname).toBe('/auth');
    expect(screen.queryByText('Home screen')).not.toBeInTheDocument();
  });

  it('preserves a deep link and stays on it after profile updates', () => {
    useAppStore.getState().enterDemoMode();
    const history = openPath('/tabs/insights');
    expect(screen.getByText('Insights screen')).toBeInTheDocument();
    act(() => useAppStore.getState().setUser({ ...useAppStore.getState().user!, displayName: 'Changed' }));
    expect(history.location.pathname).toBe('/tabs/insights');
  });

  it('guards onboarding until the account is updated', () => {
    useAppStore.getState().enterDemoMode();
    useAppStore.setState({ user: { ...useAppStore.getState().user!, onboardingCompleted: false } });
    const history = openPath('/tabs/home');
    expect(screen.getByText('Onboarding screen')).toBeInTheDocument();
    act(() => useAppStore.getState().setUser({ ...useAppStore.getState().user!, onboardingCompleted: true }));
    expect(history.location.pathname).toBe('/tabs/home');
  });

  it('waits for auth restoration before redirecting a deep link', async () => {
    const account = { ...authService.signInDemoUser(), uid: 'real-parent' };
    authService.clearDemoSession();
    let notify!: (user: User | null) => void;
    vi.spyOn(authService, 'subscribeAuth').mockImplementation((callback) => { notify = callback; return () => {}; });
    vi.spyOn(authService, 'ensureUserDocument').mockResolvedValue(account);
    useAppStore.setState({ initialized: false });
    const dispose = useAppStore.getState().initialize();
    const history = openPath('/settings');
    expect(history.location.pathname).toBe('/settings');
    expect(screen.queryByText('Sign-in screen')).not.toBeInTheDocument();
    act(() => notify({ uid: account.uid } as User));
    await waitFor(() => expect(screen.getByText('Settings screen')).toBeInTheDocument());
    dispose();
  });

  it('restores demo after reload and cleans up subscriptions', () => {
    useAppStore.getState().enterDemoMode();
    useAppStore.setState({ user: null, demoMode: false, children: [], initialized: false });
    const remove = vi.spyOn(window, 'removeEventListener');
    const dispose = useAppStore.getState().initialize();
    expect(useAppStore.getState().demoMode).toBe(true);
    expect(useAppStore.getState().children).toHaveLength(DEMO_CHILDREN.length);
    dispose();
    expect(remove).toHaveBeenCalledWith('online', expect.any(Function));
    expect(remove).toHaveBeenCalledWith('offline', expect.any(Function));
  });
});

describe('Demo actions stay local', () => {
  it('adds a child, saves care records, invites and revokes without accessing Firebase', async () => {
    useAppStore.getState().enterDemoMode();
    const child = { ...DEMO_CHILDREN[0], id: 'added-child', displayName: 'Demo child' };
    await useAppStore.getState().upsertChild(child);
    expect(useAppStore.getState().children.some((c) => c.id === child.id)).toBe(true);
    await useAppStore.getState().addCareEvent({ ...DEMO_CARE_EVENTS[0], title: 'New meal' });
    expect(useAppStore.getState().events.some((e) => e.title === 'New meal')).toBe(true);
    await useAppStore.getState().inviteCaregiver('care@example.com', 'Caregiver', 'authorized_caregiver');
    const invite = familyService.getMembers().find((m) => m.email === 'care@example.com')!;
    await useAppStore.getState().revokeCaregiver(invite.uid);
    expect(useAppStore.getState().members.find((m) => m.uid === invite.uid)?.status).toBe('revoked');
    await useAppStore.getState().flushSyncQueue();
    expect(syncService.getQueue()).toEqual([]);
    expect(getFirebaseDb).not.toHaveBeenCalled();
  });

  it('deletes demo data without touching a Firebase account', async () => {
    useAppStore.getState().enterDemoMode();
    await authService.deleteAccountAndLocalData();
    await useAppStore.getState().logout();
    expect(useAppStore.getState().user).toBeNull();
    expect(authService.getSavedDemoUser()).toBeNull();
    expect(getFirebaseAuth).not.toHaveBeenCalled();
    expect(getFirebaseDb).not.toHaveBeenCalled();
  });
});

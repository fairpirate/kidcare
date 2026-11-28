import React, { useEffect } from 'react';
import { Redirect, Route, useLocation } from 'react-router-dom';
import {
  IonApp,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import {
  homeOutline,
  shieldHalfOutline,
  micOutline,
  calendarOutline,
  analyticsOutline,
} from 'ionicons/icons';
import { useAppStore } from './store/useAppStore';
import { AuthPage } from './pages/AuthPage';
import { HomeDashboardPage } from './pages/HomeDashboardPage';
import { GuardianMonitorPage } from './pages/GuardianMonitorPage';
import { SpeakAndCarePage } from './pages/SpeakAndCarePage';
import { RoutinePage } from './pages/RoutinePage';
import { InsightsPage } from './pages/InsightsPage';
import { PhotoAssistantPage } from './pages/PhotoAssistantPage';
import { SettingsHubPage } from './pages/SettingsHubPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DeviceManagementPage } from './pages/DeviceManagementPage';

setupIonicReact({ mode: 'md' });

const MainTabs: React.FC = () => (
  <IonTabs>
    <IonRouterOutlet>
      <Route exact path="/tabs/home" component={HomeDashboardPage} />
      <Route exact path="/tabs/guardian" component={GuardianMonitorPage} />
      <Route exact path="/tabs/speak" component={SpeakAndCarePage} />
      <Route exact path="/tabs/routine" component={RoutinePage} />
      <Route exact path="/tabs/insights" component={InsightsPage} />
      <Route exact path="/tabs">
        <Redirect to="/tabs/home" />
      </Route>
    </IonRouterOutlet>

    <IonTabBar slot="bottom">
      <IonTabButton tab="home" href="/tabs/home">
        <IonIcon icon={homeOutline} />
        <IonLabel>Home</IonLabel>
      </IonTabButton>
      <IonTabButton tab="guardian" href="/tabs/guardian">
        <IonIcon icon={shieldHalfOutline} />
        <IonLabel>Guardian</IonLabel>
      </IonTabButton>
      <IonTabButton tab="speak" href="/tabs/speak">
        <IonIcon icon={micOutline} />
        <IonLabel>Speak & Care</IonLabel>
      </IonTabButton>
      <IonTabButton tab="routine" href="/tabs/routine">
        <IonIcon icon={calendarOutline} />
        <IonLabel>Routine</IonLabel>
      </IonTabButton>
      <IonTabButton tab="insights" href="/tabs/insights">
        <IonIcon icon={analyticsOutline} />
        <IonLabel>Insights</IonLabel>
      </IonTabButton>
    </IonTabBar>
  </IonTabs>
);

// Keep redirects outside Ionic's cached page outlets. Only route components
// belong in an outlet, and changing sessions must discard cached private pages.
export const AppRoutes: React.FC = () => {
  const { user, initialized } = useAppStore();
  const { pathname } = useLocation();
  if (!initialized) return <div className="ion-padding" role="status">Restoring your session…</div>;

  const onboardingComplete = user?.onboardingCompleted ?? true;
  const destination = !user ? '/auth' : onboardingComplete ? '/tabs/home' : '/onboarding';
  const appPaths = ['/tabs/home', '/tabs/guardian', '/tabs/speak', '/tabs/routine',
    '/tabs/insights', '/photo-assistant', '/settings', '/devices'];
  const allowed = !user ? pathname === '/auth'
    : !onboardingComplete ? pathname === '/onboarding' : appPaths.includes(pathname);

  if (!allowed) return <Redirect to={destination} />;

  return (
    <IonRouterOutlet key={`${user?.uid || 'signed-out'}:${onboardingComplete}`}>
      {!user ? (
        <Route exact path="/auth" component={AuthPage} />
      ) : !onboardingComplete ? (
        <Route exact path="/onboarding" component={OnboardingPage} />
      ) : [
        <Route key="tabs" path="/tabs" component={MainTabs} />,
        <Route key="photo" exact path="/photo-assistant" component={PhotoAssistantPage} />,
        <Route key="settings" exact path="/settings" component={SettingsHubPage} />,
        <Route key="devices" exact path="/devices" component={DeviceManagementPage} />,
      ]}
    </IonRouterOutlet>
  );
};

export const App: React.FC = () => {
  const initialize = useAppStore((state) => state.initialize);
  useEffect(() => initialize(), [initialize]);

  return (
    <IonApp>
      <IonReactRouter>
        <AppRoutes />
      </IonReactRouter>
    </IonApp>
  );
};

export default App;

import React, { useEffect } from 'react';
import { Redirect, Route } from 'react-router-dom';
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

export const App: React.FC = () => {
  const { user, initialize } = useAppStore();

  useEffect(() => {
    initialize();
  }, [initialize]);

  // Determine where to send logged-in users
  const onboardingComplete = user?.onboardingCompleted ?? true;

  return (
    <IonApp>
      <IonReactRouter>
        <IonRouterOutlet>
          {!user ? (
            <>
              <Route exact path="/auth" component={AuthPage} />
              <Route>
                <Redirect to="/auth" />
              </Route>
            </>
          ) : (
            <>
              {/* Parent onboarding wizard — shown once after first sign-in */}
              <Route exact path="/onboarding" component={OnboardingPage} />
              <Route path="/tabs" component={MainTabs} />
              <Route exact path="/photo-assistant" component={PhotoAssistantPage} />
              <Route exact path="/settings" component={SettingsHubPage} />
              <Route exact path="/devices" component={DeviceManagementPage} />
              <Route exact path="/auth">
                <Redirect to="/tabs/home" />
              </Route>
              <Route exact path="/">
                <Redirect to={onboardingComplete ? '/tabs/home' : '/onboarding'} />
              </Route>
            </>
          )}
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
};

export default App;

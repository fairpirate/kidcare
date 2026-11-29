import { AIResponse } from '../components/AIResponse';
import { useAIRequest } from '../hooks/useAIRequest';
import { AIRequestStatus } from '../components/AIRequestStatus';
import React, { useEffect, useRef, useState } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonButton,
  IonIcon,
  IonBadge,
  IonInput,
  IonTextarea,
  IonSelect,
  IonSelectOption,
} from '@ionic/react';
import {
  downloadOutline,
  sparklesOutline,
  volumeHighOutline,
  stopOutline,
  heartOutline,
  lockClosedOutline,
} from 'ionicons/icons';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { useAppStore } from '../store/useAppStore';
import { AI_SOURCE_LABELS, HybridAIControls } from '../components/HybridAIControls';
import { EmptyChildPage } from '../components/EmptyChildPage';
import { ChildSelectorBar } from '../components/ChildSelectorBar';
import { careTimelineService } from '../services/CareTimelineService';
import { nutritionService } from '../services/NutritionService';
import { sleepService } from '../services/SleepService';
import { healthJournalService } from '../services/HealthJournalService';
import { learningService, storyService } from '../services/LearningService';
import { hybridAIService } from '../services/HybridAIService';
import { textToSpeechService } from '../services/TextToSpeechService';
import { SPEECH_PRIORITY } from '../services/AudioPriorityQueue';
import type { HealthJournalEntry, StoryItem, SupportedLanguage } from '../types/domain';

type InsightsTab = 'timeline' | 'nutrition_sleep' | 'health' | 'learn_stories' | 'assistant';

export const InsightsPage: React.FC = () => {
  const { children, selectedChildId, events, voiceSettings, addCareEvent, user } = useAppStore();
  const child = children.find((c) => c.id === selectedChildId) || children[0];
  const aiRequest = useAIRequest(child?.id);

  const activeChildRef = useRef(child?.id);
  activeChildRef.current = child?.id;
  const [tab, setTab] = useState<InsightsTab>('timeline');
  const [healthEntries, setHealthEntries] = useState<HealthJournalEntry[]>(() =>
    child ? healthJournalService.getEntries(child.id) : []
  );
  const [healthTitle, setHealthTitle] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [healthType, setHealthType] = useState<HealthJournalEntry['entryType']>('observation');

  const [weeklyPlan, setWeeklyPlan] = useState<string | null>(null);
  const [planSource, setPlanSource] = useState<string | null>(null);
  const [storyTheme, setStoryTheme] = useState('Kindness');
  const [storyLang, setStoryLang] = useState<SupportedLanguage>(voiceSettings.language || 'en');
  const [generatedStory, setGeneratedStory] = useState<StoryItem | null>(null);

  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantReply, setAssistantReply] = useState<{ text: string; source: string; error?: string } | null>(null);
  const [pending, setPending] = useState<'plan' | 'story' | 'assistant' | 'water' | null>(null);
  const [actionError, setActionError] = useState('');
  const busy = pending !== null;

  useEffect(() => {
    setHealthEntries(child ? healthJournalService.getEntries(child.id) : []);
    setHealthTitle('');
    setHealthNotes('');
    setWeeklyPlan(null);
    setPlanSource(null);
    setGeneratedStory(null);
    setAssistantReply(null);
  }, [child?.id]);

  if (!child) return <EmptyChildPage title="Insights & Care" />;

  const childEvents = events.filter((e) => e.childId === child.id);
  const safeMeals = nutritionService.getSafeMealSuggestions(child);
  const sleepChartData = sleepService.computeWeeklySleepPattern(childEvents);
  const learningActivities = learningService.getActivitiesForChild(child);

  const handleExport = () => {
    const json = careTimelineService.exportEventsJson(child.id);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kidscare-${child.displayName.toLowerCase().replace(/\s+/g, '-')}-timeline.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddHealthEntry = () => {
    if (!healthTitle.trim()) return;
    healthJournalService.addEntry({
      childId: child.id,
      entryType: healthType,
      title: healthTitle.trim(),
      notes: healthNotes.trim(),
    });
    setHealthEntries(healthJournalService.getEntries(child.id));
    setHealthTitle('');
    setHealthNotes('');
  };

  const handleGenerateWeeklyPlan = async () => {
    if (busy) return;
    setPending('plan');
    setActionError('');
    try {
      const res = await aiRequest.run(signal => learningService.generateWeeklyPlan(child, signal));
      if (activeChildRef.current !== child.id) return;
      setWeeklyPlan(res.planText);
      setPlanSource(res.source);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not create a learning plan. Please retry.');
    } finally {
      setPending(null);
    }
  };

  const handleGenerateStory = async () => {
    if (busy) return;
    setPending('story');
    setActionError('');
    try {
      const story = await aiRequest.run(signal => storyService.generateStory(child, storyTheme, storyLang, signal));
      if (activeChildRef.current !== child.id) return;
      setGeneratedStory(story);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not create a story. Please retry.');
    } finally {
      setPending(null);
    }
  };

  const handleAskAssistant = async () => {
    if (!assistantQuery.trim() || busy) return;
    setPending('assistant');
    setActionError('');
    setAssistantReply(null);
    try {
      const prompt = [
        `You are KidsCare AI Parenting Assistant for ${child.displayName} (age ${child.ageYears}).`,
        `Known allergies: ${child.allergies.join(', ') || 'None'}.`,
        'Do not diagnose medical conditions or prescribe medications.',
        `Parent question: """${assistantQuery}"""`,
      ].join('\n');

      const res = await aiRequest.run(signal => hybridAIService.generateText({
        prompt,
        mode: 'PREFER_ON_DEVICE',
        signal,
      }));

      if (activeChildRef.current !== child.id) return;
      const replyText =
        res.text && res.source !== 'unavailable'
          ? res.text
          : 'KidsCare could not generate an answer. Check the AI options above, then try your question again.';

      setAssistantReply({
        text: replyText,
        source: res.text ? res.source : 'unavailable',
        error: res.error || (!res.text ? 'The AI returned an empty response.' : undefined),
      });

      if (res.text && voiceSettings.spokenResponsesEnabled) {
        textToSpeechService.speak(replyText, SPEECH_PRIORITY.CONVERSATIONAL, {
          language: voiceSettings.language,
          cooldownMs: 500,
        });
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not get an answer. Please retry.');
    } finally {
      setPending(null);
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Insights & Care</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <ChildSelectorBar />

        <div className="ion-padding" style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <IonSegment
            scrollable
            value={tab}
            onIonChange={(e) => setTab(e.detail.value as InsightsTab)}
            style={{ marginBottom: '14px' }}
          >
            <IonSegmentButton value="timeline">
              <IonLabel>Timeline</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="nutrition_sleep">
              <IonLabel>Food & Sleep</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="health">
              <IonLabel>Private Health</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="learn_stories">
              <IonLabel>Learn & Stories</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="assistant">
              <IonLabel>AI Assistant</IonLabel>
            </IonSegmentButton>
          </IonSegment>

          {actionError && <p role="alert">{actionError}</p>}

          {tab === 'timeline' && (
            <IonCard className="kc-card">
              <IonCardHeader>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <IonCardTitle>Chronological Care Timeline</IonCardTitle>
                    <IonCardSubtitle>Daily care records for {child.displayName}</IonCardSubtitle>
                  </div>
                  <IonButton size="small" fill="outline" onClick={handleExport}>
                    <IonIcon icon={downloadOutline} slot="start" />
                    Export JSON
                  </IonButton>
                </div>
              </IonCardHeader>
              <IonCardContent>
                {childEvents.length === 0 ? (
                  <p>No events recorded yet.</p>
                ) : (
                  childEvents.map((ev) => (
                    <div key={ev.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--kc-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <strong>{ev.title}</strong>
                        <IonBadge color="primary">{ev.category.replace(/_/g, ' ')}</IonBadge>
                      </div>
                      <div style={{ fontSize: '0.86rem' }}>{ev.description}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--kc-text-secondary)' }}>
                        {new Date(ev.occurredAt).toLocaleString()} · By {ev.createdByName} ({ev.source})
                      </div>
                    </div>
                  ))
                )}
              </IonCardContent>
            </IonCard>
          )}

          {tab === 'nutrition_sleep' && (
            <div className="kc-grid-2">
              <IonCard className="kc-card">
                <IonCardHeader>
                  <IonCardTitle>Allergy-Safe Meal Suggestions</IonCardTitle>
                  <IonCardSubtitle>
                    Filtered for {child.foodPreferences.regionalPreference.replace(/_/g, ' ')} · Allergies excluded:{' '}
                    {child.allergies.join(', ') || 'None'}
                  </IonCardSubtitle>
                </IonCardHeader>
                <IonCardContent>
                  {safeMeals.map((meal) => (
                    <div key={meal.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--kc-border)' }}>
                      <strong>{meal.name}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--kc-text-secondary)' }}>
                        {meal.mealTime} · {meal.ingredients.join(', ')}
                      </div>
                    </div>
                  ))}
                  <IonButton
                    size="small"
                    fill="outline"
                    style={{ marginTop: '10px' }}
                    disabled={busy}
                    onClick={async () => {
                      setPending('water');
                      setActionError('');
                      try { await addCareEvent({
                        familyId: child.familyId,
                        childId: child.id,
                        category: 'water',
                        title: 'Water intake',
                        description: 'Drank 1 cup of water',
                        quantity: '1 cup',
                        occurredAt: new Date().toISOString(),
                        createdByUid: user?.uid || 'parent',
                        createdByName: user?.displayName || 'Parent',
                        source: 'manual',
                        isPrivate: false,
                      }); } catch (error) {
                        setActionError(error instanceof Error ? error.message : 'Could not save water intake.');
                      } finally { setPending(null); }
                    }}
                  >
                    {pending === 'water' ? 'Saving Water Intake…' : '+ Quick Log 1 Cup Water'}
                  </IonButton>
                </IonCardContent>
              </IonCard>

              <IonCard className="kc-card">
                <IonCardHeader>
                  <IonCardTitle>Weekly Sleep Pattern (Hours)</IonCardTitle>
                  <IonCardSubtitle>
                    Target Bedtime: {child.sleepSchedule.bedtime} · Wake: {child.sleepSchedule.wakeTime}
                  </IonCardSubtitle>
                </IonCardHeader>
                <IonCardContent>
                  <div style={{ width: '100%', height: 220 }}>
                    <ResponsiveContainer>
                      <BarChart data={sleepChartData}>
                        <XAxis dataKey="day" />
                        <YAxis domain={[0, 14]} />
                        <Tooltip />
                        <Bar dataKey="hours" fill="#4c86c6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </IonCardContent>
              </IonCard>
            </div>
          )}

          {tab === 'health' && (
            <IonCard className="kc-card">
              <IonCardHeader>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <IonCardTitle>Private Health & Observation Journal</IonCardTitle>
                    <IonCardSubtitle>
                      Stored locally on-device only. Never synced to cloud AI or analytics.
                    </IonCardSubtitle>
                  </div>
                  <IonBadge color="success">
                    <IonIcon icon={lockClosedOutline} style={{ marginRight: '4px' }} />
                    Local Only
                  </IonBadge>
                </div>
              </IonCardHeader>
              <IonCardContent>
                <IonSelect
                  label="Entry Type"
                  labelPlacement="stacked"
                  value={healthType}
                  interface="popover"
                  onIonChange={(e) => setHealthType(e.detail.value as HealthJournalEntry['entryType'])}
                >
                  <IonSelectOption value="observation">General Observation</IonSelectOption>
                  <IonSelectOption value="symptom">Caregiver-Reported Symptom</IonSelectOption>
                  <IonSelectOption value="temperature">Manual Temperature</IonSelectOption>
                  <IonSelectOption value="appointment">Doctor Appointment</IonSelectOption>
                  <IonSelectOption value="vaccination">Vaccination Reminder</IonSelectOption>
                  <IonSelectOption value="medication">Medication Record</IonSelectOption>
                  <IonSelectOption value="doctor_question">Question for Pediatrician</IonSelectOption>
                </IonSelect>

                <IonInput
                  label="Title"
                  labelPlacement="stacked"
                  value={healthTitle}
                  onIonInput={(e) => setHealthTitle(String(e.detail.value || ''))}
                  placeholder="e.g. Pediatric checkup question or mild cough note"
                />
                <IonTextarea
                  label="Private Notes"
                  labelPlacement="stacked"
                  value={healthNotes}
                  onIonInput={(e) => setHealthNotes(String(e.detail.value || ''))}
                />
                <IonButton onClick={handleAddHealthEntry} style={{ marginTop: '10px' }}>
                  Save Private Entry Locally
                </IonButton>

                <div style={{ marginTop: '14px' }}>
                  {healthEntries.map((entry) => (
                    <div key={entry.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--kc-border)' }}>
                      <strong>{entry.title}</strong> <IonBadge color="medium">{entry.entryType}</IonBadge>
                      <div style={{ fontSize: '0.85rem' }}>{entry.notes}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--kc-text-secondary)' }}>
                        {new Date(entry.recordedAt).toLocaleString()} · Local-Only
                      </div>
                    </div>
                  ))}
                </div>
              </IonCardContent>
            </IonCard>
          )}

          {tab === 'learn_stories' && (
            <div className="kc-grid-2">
              <IonCard className="kc-card">
                <IonCardHeader>
                  <IonCardTitle>Screen-Free Learning & Wellness</IonCardTitle>
                  <IonCardSubtitle>Age Group: {child.ageGroup} yrs</IonCardSubtitle>
                </IonCardHeader>
                <IonCardContent>
                  {learningActivities.map((act) => (
                    <div key={act.id} style={{ marginBottom: '10px' }}>
                      <strong>{act.title}</strong> ({act.durationMinutes} min)
                      <p style={{ margin: '4px 0', fontSize: '0.86rem' }}>{act.description}</p>
                    </div>
                  ))}
                  <IonButton size="small" color="primary" disabled={busy} onClick={handleGenerateWeeklyPlan}>
                    <IonIcon icon={sparklesOutline} slot="start" />
                    {pending === 'plan' ? 'Creating Plan…' : 'Generate Weekly Learning Plan'}
                  </IonButton>
                  {pending === 'plan' && <AIRequestStatus message="Creating a weekly learning plan…" onCancel={aiRequest.cancel} />}
                  {weeklyPlan && (
                    <div style={{ marginTop: '12px', whiteSpace: 'pre-wrap', fontSize: '0.86rem', background: 'var(--kc-bg-mint-soft)', padding: '10px', borderRadius: '10px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '4px' }}>Source: {AI_SOURCE_LABELS[planSource || 'unavailable']}</div>
                      <AIResponse text={weeklyPlan} />
                    </div>
                  )}
                  <div style={{ marginTop: '14px', padding: '10px', borderRadius: '10px', background: 'var(--kc-bg-lavender-soft)' }}>
                    <IonIcon icon={heartOutline} /> <strong>Calm Breathing Break:</strong> Breathe in slowly for 3 seconds like smelling a flower, breathe out for 3 seconds like blowing a bubble.
                  </div>
                </IonCardContent>
              </IonCard>

              <IonCard className="kc-card">
                <IonCardHeader>
                  <IonCardTitle>Positive Bedtime Stories</IonCardTitle>
                  <IonCardSubtitle>English, Tamil & Hindi with TTS Playback</IonCardSubtitle>
                </IonCardHeader>
                <IonCardContent>
                  <IonSelect
                    label="Theme"
                    labelPlacement="stacked"
                    value={storyTheme}
                    interface="popover"
                    onIonChange={(e) => setStoryTheme(String(e.detail.value))}
                  >
                    {['Kindness', 'Friendship', 'Courage', 'Curiosity', 'Nature', 'Teamwork'].map((t) => (
                      <IonSelectOption key={t} value={t}>
                        {t}
                      </IonSelectOption>
                    ))}
                  </IonSelect>

                  <IonSelect
                    label="Story Language"
                    labelPlacement="stacked"
                    value={storyLang}
                    interface="popover"
                    onIonChange={(e) => setStoryLang(e.detail.value as SupportedLanguage)}
                  >
                    <IonSelectOption value="en">English</IonSelectOption>
                    <IonSelectOption value="ta">Tamil (தமிழ்)</IonSelectOption>
                    <IonSelectOption value="hi">Hindi (हिन्दी)</IonSelectOption>
                  </IonSelect>

                  <IonButton expand="block" color="tertiary" disabled={busy} onClick={handleGenerateStory} style={{ marginTop: '10px' }}>
                    {pending === 'story' ? 'Writing Story…' : 'Generate Positive Story'}
                  </IonButton>

                  {pending === 'story' && <AIRequestStatus message="Writing your bedtime story…" onCancel={aiRequest.cancel} />}
                  {generatedStory && (
                    <div style={{ marginTop: '12px', padding: '12px', borderRadius: '12px', background: 'var(--kc-bg-cream)' }}>
                      <h4 style={{ margin: '0 0 6px' }}>{generatedStory.title}</h4>
                      <AIResponse text={generatedStory.content} />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <IonButton
                          size="small"
                          onClick={() =>
                            textToSpeechService.speak(generatedStory.content, SPEECH_PRIORITY.CONVERSATIONAL, {
                              language: generatedStory.language,
                              cooldownMs: 300,
                            })
                          }
                        >
                          <IonIcon icon={volumeHighOutline} slot="start" />
                          Read Aloud
                        </IonButton>
                        <IonButton size="small" fill="outline" color="danger" onClick={() => textToSpeechService.stopAll()}>
                          <IonIcon icon={stopOutline} slot="start" />
                          Stop
                        </IonButton>
                      </div>
                    </div>
                  )}
                </IonCardContent>
              </IonCard>
            </div>
          )}

          {tab === 'assistant' && (
            <IonCard className="kc-card">
              <IonCardHeader>
                <IonCardTitle>Conversational Parenting Assistant</IonCardTitle>
                <IonCardSubtitle>
                  Ask age-adapted parenting, routine, or activity questions with automatic voice playback.
                </IonCardSubtitle>
              </IonCardHeader>
              <IonCardContent>
                <HybridAIControls />
                <IonTextarea
                  disabled={pending === 'assistant'}
                  label="Your Question"
                  labelPlacement="stacked"
                  fill="outline"
                  rows={3}
                  value={assistantQuery}
                  placeholder="e.g. Suggest a 15-minute calming evening activity before bedtime."
                  onIonInput={(e) => setAssistantQuery(String(e.detail.value || ''))}
                />
                <IonButton expand="block" disabled={busy || !assistantQuery.trim()} onClick={handleAskAssistant} style={{ marginTop: '10px' }}>
                  <IonIcon icon={sparklesOutline} slot="start" />
                  {pending === 'assistant' ? 'Thinking…' : 'Ask KidsCare AI'}
                </IonButton>

                {pending === 'assistant' && <AIRequestStatus message="Thinking about your question…" onCancel={aiRequest.cancel} />}

                {assistantReply && (
                  <div style={{ marginTop: '14px', padding: '12px', borderRadius: '12px', background: 'var(--kc-bg-blue-soft)' }}>
                    <IonBadge color="secondary" style={{ marginBottom: '6px' }}>
                      Source: {AI_SOURCE_LABELS[assistantReply.source]}
                    </IonBadge>
                    <AIResponse text={assistantReply.text} />
                    {assistantReply.error && <p role="status">{assistantReply.error}</p>}
                  </div>
                )}
              </IonCardContent>
            </IonCard>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
};

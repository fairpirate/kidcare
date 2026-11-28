import { describe, it, expect, beforeEach, vi } from 'vitest';
import { computeAgeGroup } from '../services/ChildProfileService';
import { hybridAIService } from '../services/HybridAIService';
import { wisprFlowAdapter } from '../services/WisprFlowAdapter';
import { AudioPriorityQueue, SPEECH_PRIORITY } from '../services/AudioPriorityQueue';
import { textToSpeechService } from '../services/TextToSpeechService';
import { hazardDetectionService, isPointInPolygon } from '../services/HazardDetectionService';
import { nutritionService } from '../services/NutritionService';
import { syncService } from '../services/SyncService';
import { familyService } from '../services/FamilyService';
import { consentService } from '../services/ConsentService';
import { DEMO_CHILDREN } from '../data/demoData';

// Core service tests run locally, regardless of the developer's Firebase config.
vi.mock('../config/firebase', () => ({
  getFirebaseDb: () => null,
  getFirebaseApp: () => null,
  isFirebaseConfigured: () => false,
}));

describe('KidsCare AI Core Services', () => {
  beforeEach(() => {
    window.localStorage.clear();
    consentService.resetConsent();
  });

  it('computes correct age groups for ages 1-10', () => {
    expect(computeAgeGroup(1)).toBe('1-2');
    expect(computeAgeGroup(2)).toBe('1-2');
    expect(computeAgeGroup(4)).toBe('3-5');
    expect(computeAgeGroup(7)).toBe('6-8');
    expect(computeAgeGroup(10)).toBe('9-10');
  });

  it('enforces ONLY_ON_DEVICE for private journals and never falls back to cloud', () => {
    consentService.updateConsent({ cloudAiFallback: true });
    const resolved = hybridAIService.resolveEffectiveMode({
      prompt: 'Private symptom note',
      mode: 'PREFER_IN_CLOUD',
      isPrivateJournal: true,
    });
    expect(resolved.mode).toBe('ONLY_ON_DEVICE');
  });

  it('extracts structured care events from natural parent sentence without inventing data', async () => {
    const res = await hybridAIService.extractCareEvents(
      'My daughter woke up at seven, ate two idlis, played outside for thirty minutes and slept at one.',
      'Ananya',
      'en'
    );

    expect(res.records.length).toBeGreaterThanOrEqual(4);
    const categories = res.records.map((r) => r.category);
    expect(categories).toContain('wake_up');
    expect(categories).toContain('food');
    expect(categories).toContain('physical_activity');
    expect(categories).toContain('sleep');

    const food = res.records.find((r) => r.category === 'food');
    expect(food?.quantity).toBe('two idlis');
    const play = res.records.find((r) => r.category === 'physical_activity');
    expect(play?.durationMinutes).toBe(30);
  });

  it('reports Wispr Flow integration honestly without mislabeling browser STT', () => {
    const status = wisprFlowAdapter.getStatus();
    expect(status.mode).toBe('external_dictation');
    expect(status.apiConfigured).toBe(false);
    expect(status.label).toContain('Wispr Flow');
  });

  it('orders TTS speech by priority and suppresses duplicates within cooldown', () => {
    const queue = new AudioPriorityQueue();
    const low = queue.enqueue({
      text: 'Weekly summary ready.',
      language: 'en',
      priority: SPEECH_PRIORITY.GENERAL_SUMMARY,
    });
    const urgent = queue.enqueue({
      text: 'Sharp object detected near child.',
      language: 'en',
      priority: SPEECH_PRIORITY.CRITICAL_SAFETY,
    });
    const duplicate = queue.enqueue({
      text: 'Sharp object detected near child.',
      language: 'en',
      priority: SPEECH_PRIORITY.CRITICAL_SAFETY,
      cooldownMs: 10000,
    });

    expect(low.accepted).toBe(true);
    expect(urgent.accepted).toBe(true);
    expect(urgent.shouldInterrupt).toBe(true);
    expect(duplicate.accepted).toBe(false);
    expect(queue.dequeue()?.priority).toBe(SPEECH_PRIORITY.CRITICAL_SAFETY);
  });

  it('allows critical safety override during quiet hours', () => {
    const settings = textToSpeechService.updateSettings({
      voiceMode: 'proactive',
      quietHoursEnabled: true,
      quietHoursStart: '00:00',
      quietHoursEnd: '23:59',
      criticalAlertOverride: true,
    });

    expect(textToSpeechService.shouldSpeakForPriority(SPEECH_PRIORITY.ROUTINE_REMINDER, settings)).toBe(false);
    expect(textToSpeechService.shouldSpeakForPriority(SPEECH_PRIORITY.CRITICAL_SAFETY, settings)).toBe(true);
  });

  it('evaluates polygon restricted zones and escalates sharp objects near child', () => {
    const square = [
      { x: 0.5, y: 0.5 },
      { x: 0.9, y: 0.5 },
      { x: 0.9, y: 0.9 },
      { x: 0.5, y: 0.9 },
    ];
    expect(isPointInPolygon({ x: 0.7, y: 0.7 }, square)).toBe(true);
    expect(isPointInPolygon({ x: 0.1, y: 0.1 }, square)).toBe(false);

    const { hazards } = hazardDetectionService.evaluateDetections(
      [
        { label: 'person', confidence: 0.9, box: { x: 0.2, y: 0.2, width: 0.2, height: 0.4 } },
        { label: 'scissors', confidence: 0.75, box: { x: 0.25, y: 0.3, width: 0.1, height: 0.1 } },
      ],
      []
    );

    expect(hazards.length).toBe(1);
    expect(hazards[0].category).toBe('scissors');
    expect(hazards[0].alertLevel).toBe('URGENT');
  });

  it('filters known allergens before displaying meal suggestions', () => {
    const ananya = DEMO_CHILDREN[0]; // allergic to peanuts
    const meals = nutritionService.getSafeMealSuggestions(ananya);
    const hasPeanutMeal = meals.some((m) =>
      m.ingredients.some((ing) => ing.toLowerCase().includes('peanut'))
    );
    expect(hasPeanutMeal).toBe(false);
    expect(meals.length).toBeGreaterThan(0);
  });

  it('deduplicates offline sync queue items by collection and docId', () => {
    syncService.clearQueue();
    syncService.enqueue('families/f1/careEvents', 'ev1', { title: 'First' });
    syncService.enqueue('families/f1/careEvents', 'ev1', { title: 'Updated' });

    const queue = syncService.getQueue();
    expect(queue.length).toBe(1);
    expect(queue[0].payload.title).toBe('Updated');
  });

  it('enforces role-based permissions and caregiver revocation', async () => {
    const { family } = await familyService.createFamily('Test Family', 'u1', 'u1@test.com', 'Owner');
    const invited = await familyService.inviteCaregiver(
      family.id,
      'u1',
      'cg@test.com',
      'Caregiver',
      'authorized_caregiver'
    );
    expect(invited.status).toBe('invited');
    expect(familyService.canWriteCareRecords('read_only_caregiver')).toBe(false);
    expect(familyService.canWriteCareRecords('authorized_caregiver')).toBe(true);

    const updated = await familyService.revokeCaregiverAccess(family.id, 'u1', invited.uid);
    const revoked = updated.find((m) => m.uid === invited.uid);
    expect(revoked?.status).toBe('revoked');
  });
});

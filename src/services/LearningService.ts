import type { ChildProfile, LearningActivity, StoryItem, SupportedLanguage } from '../types/domain';
import { AGE_LEARNING_LIBRARY } from '../data/demoData';
import { hybridAIService } from './HybridAIService';

export class LearningService {
  getActivitiesForChild(child: ChildProfile): LearningActivity[] {
    return AGE_LEARNING_LIBRARY.filter((a) => a.ageGroup === child.ageGroup);
  }

  async generateWeeklyPlan(child: ChildProfile, signal?: AbortSignal): Promise<{
    planText: string;
    source: string;
  }> {
    const prompt = [
      `Create a screen-free 5-day learning & play plan for ${child.displayName}, age ${child.ageYears} (${child.ageGroup}).`,
      `Interests: ${child.interests.join(', ') || 'music, drawing, outdoor play'}.`,
      'Focus on real-world parent-child activities, short sessions, and healthy breaks. Do not include medical claims.',
    ].join('\n');

    const res = await hybridAIService.generateText({
      prompt,
      mode: 'PREFER_IN_CLOUD',
      signal,
    });

    signal?.throwIfAborted();
    if (res.text && res.source !== 'unavailable') {
      return { planText: res.text, source: res.source };
    }

    const base = this.getActivitiesForChild(child)
      .map((a) => `• ${a.title} (${a.durationMinutes} min): ${a.description}`)
      .join('\n');
    return {
      planText: `Offline Age-Adapted Plan (${child.ageGroup} yrs):\n${base}`,
      source: 'deterministic_local',
    };
  }
}

export class StoryService {
  async generateStory(
    child: ChildProfile,
    theme: string,
    language: SupportedLanguage,
    signal?: AbortSignal
  ): Promise<StoryItem> {
    const prompt = [
      `Write a gentle, positive, age-appropriate bedtime story (120-160 words) for a ${child.ageYears}-year-old named ${child.nickname || child.displayName}.`,
      `Theme: ${theme}. Interests: ${child.interests.join(', ') || 'nature'}.`,
      `Language: ${language === 'ta' ? 'Tamil' : language === 'hi' ? 'Hindi' : 'English'}.`,
      'Strictly avoid frightening, violent, or manipulative themes.',
    ].join('\n');

    const res = await hybridAIService.generateText({
      prompt,
      mode: 'PREFER_ON_DEVICE',
      signal,
    });

    signal?.throwIfAborted();
    const fallbackContent: Record<SupportedLanguage, string> = {
      en: `Once upon a time, ${child.nickname || child.displayName} found a tiny paper boat by the garden stream. With kindness and teamwork, the little boat carried a ladybug safely across to a sunny leaf.`,
      ta: `ஒரு சிறிய தோட்டத்தில் ${child.nickname || child.displayName} ஒரு காகிதக் கப்பலைக் கண்டார். அன்பும் உதவியும் சேர்ந்து ஒரு சிறிய வண்டு பாதுகாப்பாக இலையை அடைய உதவியது.`,
      hi: `एक छोटे से बगीचे में ${child.nickname || child.displayName} को एक कागज़ की नाव मिली। दया और सहयोग से वह नन्ही नाव एक छोटे से कीड़े को सुरक्षित पत्ते तक ले गई।`,
    };

    return {
      id: `story_${Date.now()}`,
      childId: child.id,
      title: `${theme} Tale for ${child.nickname || child.displayName}`,
      theme,
      language,
      content: res.text && res.source !== 'unavailable' ? res.text : fallbackContent[language],
      createdAt: new Date().toISOString(),
      source: res.text && res.source !== 'unavailable' ? res.source : 'deterministic_local',
    };
  }
}

export const learningService = new LearningService();
export const storyService = new StoryService();

export const MANDATORY_SAFETY_DISCLAIMER =
  "KidsCare AI is an assistive childcare tool, not a replacement for responsible adult supervision. AI may miss hazards, misidentify objects or produce inaccurate observations. Camera monitoring cannot guarantee a child's safety. Do not rely on this application as a medical device or emergency response system.";

export const SAFETY_DISCLAIMER_TEXT = MANDATORY_SAFETY_DISCLAIMER;

export const EMERGENCY_CONTACTS = [
  { region: 'India (Emergency)', number: '112', description: 'National Emergency Number' },
  { region: 'India (Childline)', number: '1098', description: 'Child Helpline India' },
  { region: 'India (Ambulance)', number: '108', description: 'Medical Emergency' },
  { region: 'US / Canada', number: '911', description: 'Emergency Services' },
  { region: 'UK / EU', number: '999 / 112', description: 'Emergency Services' },
];

export const AGE_GROUP_LABELS: Record<'1-2' | '3-5' | '6-8' | '9-10', string> = {
  '1-2': '1–2 years · Toddler Care',
  '3-5': '3–5 years · Early Childhood Development',
  '6-8': '6–8 years · Foundational Learning',
  '9-10': '9–10 years · Independence & Responsibility',
};

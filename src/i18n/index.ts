import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      appName: 'KidsCare AI',
      tagline: 'Intelligent care. Safer surroundings. Happier childhood.',
      nav: {
        home: 'Home',
        guardian: 'Guardian',
        speakCare: 'Speak & Care',
        routine: 'Routine',
        insights: 'Insights',
      },
      common: {
        offline: 'Offline Mode',
        online: 'Online',
        save: 'Save',
        cancel: 'Cancel',
        confirm: 'Confirm',
        acknowledge: 'Acknowledge',
        resolve: 'Resolve',
        falsePositive: 'False Positive',
        demoMode: 'Hackathon Demo Mode',
      },
      announcements: {
        napRecorded: "Your child's afternoon nap has been recorded.",
        eveningActivity: 'It is time for the planned evening activity.',
        sharpDetected: 'A possible sharp object has been detected. Please check the area.',
        cameraStopped: 'Camera monitoring has stopped. Please check your device.',
        weeklyReady: "Your child's weekly activity summary is ready.",
      },
    },
  },
  ta: {
    translation: {
      appName: 'கிட்ஸ்கேர் AI',
      tagline: 'அறிவார்ந்த பராமரிப்பு. பாதுகாப்பான சூழல். மகிழ்ச்சியான குழந்தைப் பருவம்.',
      nav: {
        home: 'முகப்பு',
        guardian: 'காவலன்',
        speakCare: 'பேசிப் பதிவிடு',
        routine: 'தினசரி',
        insights: 'தகவல்கள்',
      },
      common: {
        offline: 'இணையம் இல்லாத நிலை',
        online: 'இணையத்தில்',
        save: 'சேமி',
        cancel: 'ரத்து செய்',
        confirm: 'உறுதி செய்',
        acknowledge: 'கவனித்தேன்',
        resolve: 'தீர்க்கப்பட்டது',
        falsePositive: 'தவறான எச்சரிக்கை',
        demoMode: 'டெமோ முறை',
      },
      announcements: {
        napRecorded: 'உங்கள் குழந்தையின் மதியத் தூக்கம் பதிவு செய்யப்பட்டது.',
        eveningActivity: 'திட்டமிடப்பட்ட மாலை செயல்பாட்டிற்கான நேரம் வந்துவிட்டது.',
        sharpDetected: 'கூர்மையான பொருள் கண்டறியப்பட்டுள்ளது. தயவுசெய்து இடத்தைச் சரிபார்க்கவும்.',
        cameraStopped: 'கேமரா கண்காணிப்பு நின்றுவிட்டது. உங்கள் சாதனத்தைச் சரிபார்க்கவும்.',
        weeklyReady: 'உங்கள் குழந்தையின் வாராந்திர செயல்பாட்டுச் சுருக்கம் தயாராக உள்ளது.',
      },
    },
  },
  hi: {
    translation: {
      appName: 'किड्सकेयर AI',
      tagline: 'समझदार देखभाल। सुरक्षित वातावरण। खुशहाल बचपन।',
      nav: {
        home: 'होम',
        guardian: 'गार्जियन',
        speakCare: 'बोलें और देखभाल',
        routine: 'दिनचर्या',
        insights: 'इनसाइट्स',
      },
      common: {
        offline: 'ऑफ़लाइन मोड',
        online: 'ऑनलाइन',
        save: 'सहेजें',
        cancel: 'रद्द करें',
        confirm: 'पुष्टि करें',
        acknowledge: 'स्वीकार करें',
        resolve: 'समाधान हो गया',
        falsePositive: 'गलत अलर्ट',
        demoMode: 'डेमो मोड',
      },
      announcements: {
        napRecorded: 'आपके बच्चे की दोपहर की झपकी दर्ज कर ली गई है।',
        eveningActivity: 'नियोजित शाम की गतिविधि का समय हो गया है।',
        sharpDetected: 'एक संभावित नुकीली वस्तु का पता चला है। कृपया क्षेत्र की जांच करें।',
        cameraStopped: 'कैमरा निगरानी बंद हो गई है। कृपया अपना डिवाइस जांचें।',
        weeklyReady: 'आपके बच्चे का साप्ताहिक गतिविधि सारांश तैयार है।',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;

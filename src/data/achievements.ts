import { AchievementDef } from '../types/game';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    category: 'combat',
    xp: 150,
    title: { en: 'Mavala Blade', mr: 'मावळ्याची तलवार', hi: 'मावला की तलवार' },
    description: {
      en: 'Defeat 10 hostile soldiers in real-time combat.',
      mr: 'प्रत्यक्ष लढाईत १० शत्रू सैनिकांना पराभूत करा.',
      hi: 'प्रत्यक्ष युद्ध में 10 शत्रु सैनिकों को परास्त करें।',
    },
  },
  {
    id: 'torna_conqueror',
    category: 'campaign',
    xp: 300,
    title: { en: 'First Garland of Swarajya', mr: 'स्वराज्याचे पहिले तोरण', hi: 'स्वराज्य का प्रथम दुर्ग' },
    description: {
      en: 'Complete Chapter 3: Torna Fort.',
      mr: 'प्रकरण ३: किल्ले तोरणा पूर्ण करा.',
      hi: 'अध्याय 3: तोरणा दुर्ग पूर्ण करें।',
    },
  },
  {
    id: 'bhimthadi_rider',
    category: 'riding',
    xp: 200,
    title: { en: 'Bhimthadi Rider', mr: 'भीमथडी स्वार', hi: 'भीमथड़ी घुड़सवार' },
    description: {
      en: 'Mount a horse and gallop across 500 meters of Maharashtra terrain.',
      mr: 'घोड्यावर स्वार होऊन ५०० मीटर अंतर पार करा.',
      hi: 'घोड़े पर सवार होकर 500 मीटर की दूरी तय करें।',
    },
  },
  {
    id: 'sahyadri_explorer',
    category: 'exploration',
    xp: 400,
    title: { en: 'Master of Sahyadri', mr: 'सह्याद्रीचा वेधक', hi: 'सह्याद्रि अन्वेषक' },
    description: {
      en: 'Discover 4 or more historical forts & regions in Open World.',
      mr: 'मुक्त संचारात ४ किंवा अधिक गडकिल्ले शोधा.',
      hi: 'मुक्त विश्व में 4 या अधिक ऐतिहासिक किलों की खोज करें।',
    },
  },
  {
    id: 'royal_artisan',
    category: 'customization',
    xp: 150,
    title: { en: 'Royal Tailor & Armourer', mr: 'राजेशाही वेषभूषाकार', hi: 'राजसी शिल्पकार' },
    description: {
      en: 'Create and save a custom warrior appearance in the Character Studio.',
      mr: 'व्यक्तिरेखा स्टुडिओमध्ये स्वतःचे रूप तयार करून जतन करा.',
      hi: 'पात्र निर्माण स्टूडियो में एक कस्टम रूप बनाकर सहेजें।',
    },
  },
  {
    id: 'pawan_khind_stand',
    category: 'campaign',
    xp: 450,
    title: { en: 'Guard of Pawan Khind', mr: 'पावनखिंडीचा रक्षक', hi: 'पावनखिंड का रक्षक' },
    description: {
      en: 'Complete Chapter 6: Panhala and Pawan Khind.',
      mr: 'प्रकरण ६: पन्हाळा व पावनखिंड पूर्ण करा.',
      hi: 'अध्याय 6: पन्हाला और पावनखिंड पूर्ण करें।',
    },
  },
  {
    id: 'coronation_1674',
    category: 'campaign',
    xp: 750,
    title: { en: 'Chhatrapati of Swarajya', mr: 'स्वराज्याचे छत्रपती', hi: 'स्वराज्य के छत्रपति' },
    description: {
      en: 'Complete Chapter 11: Coronation at Raigad (1674).',
      mr: 'प्रकरण ११: रायगडावर राज्याभिषेक (१६७४) पूर्ण करा.',
      hi: 'अध्याय 11: रायगढ़ में राज्याभिषेक (1674) पूर्ण करें।',
    },
  },
  {
    id: 'naval_guardian',
    category: 'campaign',
    xp: 350,
    title: { en: 'Guardian of Konkan Seas', mr: 'कोकण सागराचे रक्षक', hi: 'कोंकण सागर के रक्षक' },
    description: {
      en: 'Complete Chapter 9: Maratha Navy at Sindhudurg.',
      mr: 'प्रकरण ९: सिंधुदुर्ग व मराठा आरमार पूर्ण करा.',
      hi: 'अध्याय 9: सिंधुदुर्ग में मराठा नौसेना अध्याय पूर्ण करें।',
    },
  },
];

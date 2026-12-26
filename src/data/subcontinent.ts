import {
  HistoricalEra,
  KingdomId,
  KingdomState,
  Language,
  SubcontinentNode,
} from '../types/game';
import {
  EXPANSION_SUBCONTINENT_NODES,
  HISTORICAL_NODE_ALIAS_PATCHES,
} from './historicalExpansionNodes';

export interface SubcontinentGeographyFeature {
  id: string;
  label: Record<Language, string>;
  kind: 'ocean' | 'sea' | 'gulf' | 'mountain' | 'river' | 'plateau' | 'desert' | 'region_border';
  x: number;
  y: number;
  svgPath?: string;
}

export const SUBCONTINENT_FEATURES: SubcontinentGeographyFeature[] = [
  // Surrounding Seas & Gulfs
  { id: 'arabian_sea', label: { en: 'Arabian Sea', mr: 'अरबी समुद्र', hi: 'अरब सागर' }, kind: 'sea', x: 11, y: 74 },
  { id: 'bay_of_bengal', label: { en: 'Bay of Bengal', mr: 'बंगालचा उपसागर', hi: 'बंगाल की खाड़ी' }, kind: 'sea', x: 80, y: 74 },
  { id: 'indian_ocean', label: { en: 'Indian Ocean', mr: 'हिंदी महासागर', hi: 'हिंद महासागर' }, kind: 'ocean', x: 48, y: 96 },
  { id: 'gulf_kutch', label: { en: 'Gulf of Kutch', mr: 'कच्छचे आखात', hi: 'कच्छ की खाड़ी' }, kind: 'gulf', x: 16, y: 45 },
  { id: 'gulf_khambhat', label: { en: 'Gulf of Khambhat', mr: 'खंभातचे आखात', hi: 'खंभात की खाड़ी' }, kind: 'gulf', x: 25, y: 53 },

  // Major Mountains, Desert & Plateaus
  { id: 'himalayas', label: { en: 'Himalayas', mr: 'हिमालय पर्वतरांग', hi: 'हिमालय पर्वत' }, kind: 'mountain', x: 56, y: 18 },
  { id: 'western_ghats', label: { en: 'Western Ghats (Sahyadri)', mr: 'पश्चिम घाट (सह्याद्री)', hi: 'पश्चिमी घाट (सह्याद्रि)' }, kind: 'mountain', x: 30, y: 69 },
  { id: 'eastern_ghats', label: { en: 'Eastern Ghats', mr: 'पूर्व घाट', hi: 'पूर्वी घाट' }, kind: 'mountain', x: 58, y: 71 },
  { id: 'deccan_plateau', label: { en: 'Deccan Plateau', mr: 'दख्खनचे पठार', hi: 'दक्कन का पठार' }, kind: 'plateau', x: 46, y: 63 },
  { id: 'thar_desert', label: { en: 'Thar Desert', mr: 'थारचे वाळवंट', hi: 'थार मरुस्थल' }, kind: 'desert', x: 25, y: 31 },

  // Major Rivers
  { id: 'river_indus', label: { en: 'Indus River', mr: 'सिंधू नदी', hi: 'सिंधु नदी' }, kind: 'river', x: 23, y: 20, svgPath: 'M 33 8 Q 25 22 17 40' },
  { id: 'river_ganga', label: { en: 'Ganga River', mr: 'गंगा नदी', hi: 'गंगा नदी' }, kind: 'river', x: 56, y: 32, svgPath: 'M 44 21 Q 57 31 74 39' },
  { id: 'river_brahmaputra', label: { en: 'Brahmaputra', mr: 'ब्रह्मपुत्रा नदी', hi: 'ब्रह्मपुत्र नदी' }, kind: 'river', x: 84, y: 29, svgPath: 'M 94 23 Q 84 29 77 38' },
  { id: 'river_narmada', label: { en: 'Narmada River', mr: 'नर्मदा नदी', hi: 'नर्मदा नदी' }, kind: 'river', x: 40, y: 47, svgPath: 'M 55 46 Q 40 48 27 50' },
  { id: 'river_godavari', label: { en: 'Godavari River', mr: 'गोदावरी नदी', hi: 'गोदावरी नदी' }, kind: 'river', x: 48, y: 58, svgPath: 'M 34 57 Q 49 58 62 63' },
  { id: 'river_krishna', label: { en: 'Krishna River', mr: 'कृष्णा नदी', hi: 'कृष्णा नदी' }, kind: 'river', x: 44, y: 67, svgPath: 'M 33 66 Q 46 68 57 70' },
  { id: 'river_kaveri', label: { en: 'Kaveri River', mr: 'कावेरी नदी', hi: 'कावेरी नदी' }, kind: 'river', x: 45, y: 84, svgPath: 'M 37 81 Q 46 84 52 86' },
];

export const KINGDOM_BASE_DEFS: Record<KingdomId, KingdomState> = {
  maratha: {
    id: 'maratha',
    name: { en: 'Maratha Swarajya', mr: 'मराठा स्वराज्य', hi: 'मराठा स्वराज्य' },
    rulerByEra: {
      1646: 'Rajkumar Shivaji Raje (Torna Oath)',
      1659: 'Maharaj Shivaji Raje Bhosale',
      1674: 'Chhatrapati Shivaji Maharaj',
    },
    capitalNodeId: 'sc_raigad',
    color: '#D96B27',
    treasury: 4800,
    foodReserve: 3400,
    horsesReserve: 620,
    ironReserve: 740,
    stability: 86,
    armyPower: 1450,
  },
  mughal: {
    id: 'mughal',
    name: { en: 'Mughal Empire', mr: 'मुघल साम्राज्य', hi: 'मुगल साम्राज्य' },
    rulerByEra: {
      1646: 'Emperor Shah Jahan',
      1659: 'Emperor Aurangzeb (Alamgir)',
      1674: 'Emperor Aurangzeb (Alamgir)',
    },
    capitalNodeId: 'sc_delhi',
    color: '#2C6E49',
    treasury: 14500,
    foodReserve: 9600,
    horsesReserve: 2400,
    ironReserve: 2200,
    stability: 78,
    armyPower: 4200,
  },
  bijapur: {
    id: 'bijapur',
    name: { en: 'Bijapur Sultanate (Adil Shahi)', mr: 'आदिलशाही (विजापूर)', hi: 'बीजापुर सल्तनत (आदिलशाही)' },
    rulerByEra: {
      1646: 'Mohammed Adil Shah',
      1659: 'Ali Adil Shah II (Badi Begum Regency)',
      1674: 'Sikandar Adil Shah',
    },
    capitalNodeId: 'sc_bijapur',
    color: '#7C4D8B',
    treasury: 6400,
    foodReserve: 4200,
    horsesReserve: 950,
    ironReserve: 880,
    stability: 68,
    armyPower: 2100,
  },
  golconda: {
    id: 'golconda',
    name: { en: 'Golconda Sultanate (Qutb Shahi)', mr: 'कुतुबशाही (गोवळकोंडा)', hi: 'गोलकुंडा सल्तनत (कुतुबशाही)' },
    rulerByEra: {
      1646: 'Abdullah Qutb Shah',
      1659: 'Abdullah Qutb Shah',
      1674: 'Abul Hasan Qutb Shah (Madanna Diwan)',
    },
    capitalNodeId: 'sc_golconda',
    color: '#1F7A8C',
    treasury: 7200,
    foodReserve: 4600,
    horsesReserve: 780,
    ironReserve: 920,
    stability: 76,
    armyPower: 1850,
  },
  rajput: {
    id: 'rajput',
    name: { en: 'Rajput Kingdoms (Mewar & Marwar)', mr: 'राजपूत राज्ये (मेवाड व मारवाड)', hi: 'राजपूत राज्य (मेवाड़ व मारवाड़)' },
    rulerByEra: {
      1646: 'Maharana Jagat Singh I & Jaswant Singh',
      1659: 'Maharana Raj Singh I',
      1674: 'Maharana Raj Singh I',
    },
    capitalNodeId: 'sc_chittor',
    color: '#C99A2E',
    treasury: 5100,
    foodReserve: 3600,
    horsesReserve: 1250,
    ironReserve: 840,
    stability: 81,
    armyPower: 1750,
  },
  ahom: {
    id: 'ahom',
    name: { en: 'Ahom Kingdom (Assam)', mr: 'अहोम राज्य (आसाम)', hi: 'अहोम साम्राज्य (असम)' },
    rulerByEra: {
      1646: 'Sutyinphaa (Nariya Raja)',
      1659: 'Jayadhwaj Singha',
      1674: 'Chakradhwaj / Udayaditya Legacy (Lachit Era)',
    },
    capitalNodeId: 'sc_guwahati',
    color: '#2A9D8F',
    treasury: 3900,
    foodReserve: 4100,
    horsesReserve: 420,
    ironReserve: 610,
    stability: 84,
    armyPower: 1380,
  },
  mysore: {
    id: 'mysore',
    name: { en: 'Kingdom of Mysore (Wodeyars)', mr: 'म्हैसूर राज्य (वोडेयार)', hi: 'मैसूर राज्य (वोडेयार)' },
    rulerByEra: {
      1646: 'Kanthirava Narasaraja I',
      1659: 'Dodda Devaraja Wodeyar',
      1674: 'Chikka Devaraja Wodeyar',
    },
    capitalNodeId: 'sc_mysore',
    color: '#A44A3F',
    treasury: 4600,
    foodReserve: 3500,
    horsesReserve: 560,
    ironReserve: 720,
    stability: 82,
    armyPower: 1320,
  },
  travancore: {
    id: 'travancore',
    name: { en: 'Venad / Travancore & Malabar', mr: 'वेणाड / त्रावणकोर', hi: 'वेणाड / त्रावणकोर' },
    rulerByEra: {
      1646: 'Rama Varma of Venad',
      1659: 'Aditya Varma of Venad',
      1674: 'Ravi Varma & Umayamma Rani',
    },
    capitalNodeId: 'sc_kochi',
    color: '#3D5A80',
    treasury: 3800,
    foodReserve: 3200,
    horsesReserve: 260,
    ironReserve: 540,
    stability: 80,
    armyPower: 980,
  },
  bengal: {
    id: 'bengal',
    name: { en: 'Eastern Bengal Subah (Dhaka)', mr: 'बंगाल प्रांत (ढाका)', hi: 'बंगाल सूबा (ढाका)' },
    rulerByEra: {
      1646: 'Shah Shuja (Governor of Bengal)',
      1659: 'Mir Jumla II',
      1674: 'Shaista Khan (Subahdar)',
    },
    capitalNodeId: 'sc_dhaka',
    color: '#4F772D',
    treasury: 7800,
    foodReserve: 6200,
    horsesReserve: 640,
    ironReserve: 760,
    stability: 73,
    armyPower: 1900,
  },
  portuguese: {
    id: 'portuguese',
    name: { en: 'Portuguese Coastal Possessions', mr: 'पोर्तुगीज किनारपट्टी सत्ता', hi: 'पुर्तगाली तटीय क्षेत्र' },
    rulerByEra: {
      1646: 'Viceroy Filipe Mascarenhas (Goa)',
      1659: 'Governor António de Melo e Castro',
      1674: 'Viceroy Luís de Mendonça Furtado',
    },
    capitalNodeId: 'sc_goa',
    color: '#5C6B73',
    treasury: 4400,
    foodReserve: 2100,
    horsesReserve: 210,
    ironReserve: 850,
    stability: 74,
    armyPower: 1120,
  },
};

export const SUBCONTINENT_NODES: SubcontinentNode[] = [
  // Core Maharashtra & Swarajya Open-World Hubs
  {
    id: 'sc_rajgad',
    name: { en: 'Rajgad & Gunjavane', mr: 'राजगड व गुंजवणे', hi: 'राजगढ़ व गुंजवणे' },
    kind: 'fort',
    modernRegion: 'Maharashtra (Western Deccan)',
    mapX: 33,
    mapY: 61,
    linkedHubId: 'rajgad',
    defaultOwnerByEra: { 1646: 'maratha', 1659: 'maratha', 1674: 'maratha' },
    terrain: 'mountain',
    garrisonStrength: 550,
    hasPort: false,
    baseIncome: 460,
    baseFoodYield: 420,
    baseHorses: 85,
    basePopulation: 18500,
    roadNeighbors: ['sc_pune', 'sc_raigad', 'sc_pratapgad', 'sc_bijapur'],
    seaNeighbors: [],
  },
  {
    id: 'sc_raigad',
    name: { en: 'Raigad & Pachad Capital', mr: 'रायगड राजधानी व पाचाड', hi: 'रायगढ़ राजधानी व पाचाड' },
    kind: 'fort',
    modernRegion: 'Maharashtra (Konkan Sahyadri)',
    mapX: 30,
    mapY: 60,
    linkedHubId: 'raigad',
    defaultOwnerByEra: { 1646: 'bijapur', 1659: 'maratha', 1674: 'maratha' },
    terrain: 'mountain',
    garrisonStrength: 680,
    hasPort: false,
    baseIncome: 580,
    baseFoodYield: 360,
    baseHorses: 70,
    basePopulation: 22000,
    roadNeighbors: ['sc_rajgad', 'sc_pune', 'sc_sindhudurg', 'sc_surat'],
    seaNeighbors: [],
  },
  {
    id: 'sc_pune',
    name: { en: 'Pune & Shivneri (Sahyadri)', mr: 'पुणे व शिवनेरी', hi: 'पुणे व शिवनेरी' },
    kind: 'city',
    modernRegion: 'Maharashtra (Pune Valley)',
    mapX: 34,
    mapY: 57,
    linkedHubId: 'pune',
    defaultOwnerByEra: { 1646: 'maratha', 1659: 'maratha', 1674: 'maratha' },
    terrain: 'plain',
    garrisonStrength: 520,
    hasPort: false,
    baseIncome: 620,
    baseFoodYield: 560,
    baseHorses: 110,
    basePopulation: 34000,
    roadNeighbors: ['sc_rajgad', 'sc_raigad', 'sc_surat', 'sc_aurangabad'],
    seaNeighbors: [],
  },
  {
    id: 'sc_pratapgad',
    name: { en: 'Pratapgad & Javali', mr: 'प्रतापगड व जावळी', hi: 'प्रतापगढ़ व जावली' },
    kind: 'fort',
    modernRegion: 'Maharashtra (Satara Hills)',
    mapX: 32,
    mapY: 64,
    linkedHubId: 'pratapgad',
    defaultOwnerByEra: { 1646: 'bijapur', 1659: 'maratha', 1674: 'maratha' },
    terrain: 'mountain',
    garrisonStrength: 480,
    hasPort: false,
    baseIncome: 380,
    baseFoodYield: 340,
    baseHorses: 65,
    basePopulation: 14200,
    roadNeighbors: ['sc_rajgad', 'sc_panhala', 'sc_sindhudurg'],
    seaNeighbors: [],
  },
  {
    id: 'sc_panhala',
    name: { en: 'Panhala & Kolhapur', mr: 'पन्हाळा व कोल्हापूर', hi: 'पन्हाला व कोल्हापुर' },
    kind: 'fort',
    modernRegion: 'Maharashtra (Southern Desh)',
    mapX: 35,
    mapY: 67,
    linkedHubId: 'panhala',
    defaultOwnerByEra: { 1646: 'bijapur', 1659: 'bijapur', 1674: 'maratha' },
    terrain: 'mountain',
    garrisonStrength: 540,
    hasPort: false,
    baseIncome: 470,
    baseFoodYield: 440,
    baseHorses: 90,
    basePopulation: 21000,
    roadNeighbors: ['sc_pratapgad', 'sc_bijapur', 'sc_goa', 'sc_mysore'],
    seaNeighbors: [],
  },
  {
    id: 'sc_sindhudurg',
    name: { en: 'Sindhudurg & Malvan Port', mr: 'सिंधुदुर्ग व मालवण बंदर', hi: 'सिंधुदुर्ग व मालवण बंदरगाह' },
    kind: 'port',
    modernRegion: 'Maharashtra (Konkan Coast)',
    mapX: 30,
    mapY: 69,
    linkedHubId: 'sindhudurg',
    defaultOwnerByEra: { 1646: 'bijapur', 1659: 'bijapur', 1674: 'maratha' },
    terrain: 'coast',
    garrisonStrength: 490,
    hasPort: true,
    baseIncome: 690,
    baseFoodYield: 310,
    baseHorses: 30,
    basePopulation: 19500,
    roadNeighbors: ['sc_raigad', 'sc_pratapgad', 'sc_goa'],
    seaNeighbors: ['sc_surat', 'sc_goa', 'sc_kochi'],
  },

  // Western Coast, Gujarat, Karnataka & South India
  {
    id: 'sc_surat',
    name: { en: 'Surat Port', mr: 'सुरत बंदर', hi: 'सूरत बंदरगाह' },
    kind: 'port',
    modernRegion: 'Gujarat Coast',
    mapX: 28,
    mapY: 51,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'coast',
    garrisonStrength: 620,
    hasPort: true,
    baseIncome: 1150,
    baseFoodYield: 480,
    baseHorses: 95,
    basePopulation: 68000,
    roadNeighbors: ['sc_pune', 'sc_raigad', 'sc_chittor', 'sc_aurangabad'],
    seaNeighbors: ['sc_sindhudurg', 'sc_goa', 'sc_karachi'],
  },
  {
    id: 'sc_goa',
    name: { en: 'Goa (Velha Goa Port)', mr: 'गोवा बंदर', hi: 'गोवा बंदरगाह' },
    kind: 'port',
    modernRegion: 'Goa Coast',
    mapX: 32,
    mapY: 72,
    defaultOwnerByEra: { 1646: 'portuguese', 1659: 'portuguese', 1674: 'portuguese' },
    terrain: 'coast',
    garrisonStrength: 580,
    hasPort: true,
    baseIncome: 820,
    baseFoodYield: 290,
    baseHorses: 40,
    basePopulation: 42000,
    roadNeighbors: ['sc_sindhudurg', 'sc_panhala', 'sc_mysore'],
    seaNeighbors: ['sc_sindhudurg', 'sc_surat', 'sc_kochi'],
  },
  {
    id: 'sc_bijapur',
    name: { en: 'Bijapur Citadel', mr: 'विजापूर शहर', hi: 'बीजापुर दुर्ग' },
    kind: 'city',
    modernRegion: 'Northern Karnataka',
    mapX: 40,
    mapY: 67,
    defaultOwnerByEra: { 1646: 'bijapur', 1659: 'bijapur', 1674: 'bijapur' },
    terrain: 'plain',
    garrisonStrength: 780,
    hasPort: false,
    baseIncome: 740,
    baseFoodYield: 590,
    baseHorses: 170,
    basePopulation: 58000,
    roadNeighbors: ['sc_rajgad', 'sc_panhala', 'sc_golconda', 'sc_aurangabad', 'sc_mysore'],
    seaNeighbors: [],
  },
  {
    id: 'sc_golconda',
    name: { en: 'Golconda & Hyderabad', mr: 'गोवळकोंडा व हैदराबाद', hi: 'गोलकुंडा व हैदराबाद' },
    kind: 'fort',
    modernRegion: 'Telangana (Deccan)',
    mapX: 49,
    mapY: 64,
    defaultOwnerByEra: { 1646: 'golconda', 1659: 'golconda', 1674: 'golconda' },
    terrain: 'plain',
    garrisonStrength: 760,
    hasPort: false,
    baseIncome: 940,
    baseFoodYield: 640,
    baseHorses: 140,
    basePopulation: 72000,
    roadNeighbors: ['sc_bijapur', 'sc_aurangabad', 'sc_masulipatnam', 'sc_gingee', 'sc_nagpur'],
    seaNeighbors: [],
  },
  {
    id: 'sc_aurangabad',
    name: { en: 'Aurangabad & Daulatabad', mr: 'दौलताबाद व छ. संभाजीनगर', hi: 'औरंगाबाद व दौलताबाद' },
    kind: 'fort',
    modernRegion: 'Marathwada (Deccan)',
    mapX: 39,
    mapY: 55,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'plain',
    garrisonStrength: 820,
    hasPort: false,
    baseIncome: 720,
    baseFoodYield: 560,
    baseHorses: 190,
    basePopulation: 54000,
    roadNeighbors: ['sc_pune', 'sc_surat', 'sc_bijapur', 'sc_golconda', 'sc_nagpur', 'sc_agra'],
    seaNeighbors: [],
  },
  {
    id: 'sc_mysore',
    name: { en: 'Srirangapatna & Mysore', mr: 'श्रीरंगपट्टण व म्हैसूर', hi: 'श्रीरंगपट्टण व मैसूर' },
    kind: 'city',
    modernRegion: 'Southern Karnataka',
    mapX: 41,
    mapY: 80,
    defaultOwnerByEra: { 1646: 'mysore', 1659: 'mysore', 1674: 'mysore' },
    terrain: 'plain',
    garrisonStrength: 590,
    hasPort: false,
    baseIncome: 680,
    baseFoodYield: 570,
    baseHorses: 95,
    basePopulation: 46000,
    roadNeighbors: ['sc_panhala', 'sc_goa', 'sc_bijapur', 'sc_kochi', 'sc_gingee'],
    seaNeighbors: [],
  },
  {
    id: 'sc_kochi',
    name: { en: 'Kochi & Travancore Port', mr: 'कोची व त्रावणकोर बंदर', hi: 'कोच्चि व त्रावणकोर बंदरगाह' },
    kind: 'port',
    modernRegion: 'Kerala Malabar Coast',
    mapX: 40,
    mapY: 89,
    defaultOwnerByEra: { 1646: 'travancore', 1659: 'travancore', 1674: 'travancore' },
    terrain: 'coast',
    garrisonStrength: 470,
    hasPort: true,
    baseIncome: 760,
    baseFoodYield: 490,
    baseHorses: 25,
    basePopulation: 39000,
    roadNeighbors: ['sc_mysore', 'sc_gingee'],
    seaNeighbors: ['sc_sindhudurg', 'sc_goa', 'sc_masulipatnam'],
  },
  {
    id: 'sc_gingee',
    name: { en: 'Gingee & Thanjavur', mr: 'जिंजी व तंजावर', hi: 'जिंजी व तंजावुर' },
    kind: 'fort',
    modernRegion: 'Tamil Nadu Coast',
    mapX: 50,
    mapY: 84,
    defaultOwnerByEra: { 1646: 'bijapur', 1659: 'bijapur', 1674: 'bijapur' },
    terrain: 'plain',
    garrisonStrength: 610,
    hasPort: false,
    baseIncome: 730,
    baseFoodYield: 610,
    baseHorses: 80,
    basePopulation: 48000,
    roadNeighbors: ['sc_mysore', 'sc_kochi', 'sc_golconda', 'sc_masulipatnam'],
    seaNeighbors: [],
  },
  {
    id: 'sc_masulipatnam',
    name: { en: 'Machilipatnam Port', mr: 'मच्छलीपट्टणम बंदर', hi: 'मछलीपट्टनम बंदरगाह' },
    kind: 'port',
    modernRegion: 'Andhra Coast',
    mapX: 56,
    mapY: 67,
    defaultOwnerByEra: { 1646: 'golconda', 1659: 'golconda', 1674: 'golconda' },
    terrain: 'coast',
    garrisonStrength: 510,
    hasPort: true,
    baseIncome: 840,
    baseFoodYield: 530,
    baseHorses: 45,
    basePopulation: 41000,
    roadNeighbors: ['sc_golconda', 'sc_gingee', 'sc_cuttack'],
    seaNeighbors: ['sc_kochi', 'sc_dhaka'],
  },

  // Central, North, Northwest (Pakistan), Himalayas (Nepal/Bhutan), and East (Bengal/Assam)
  {
    id: 'sc_nagpur',
    name: { en: 'Nagpur & Gondwana', mr: 'नागपूर व गोंडवन', hi: 'नागपुर व गोंडवाना' },
    kind: 'village',
    modernRegion: 'Central India (Vidarbha)',
    mapX: 50,
    mapY: 50,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'plain',
    garrisonStrength: 430,
    hasPort: false,
    baseIncome: 490,
    baseFoodYield: 540,
    baseHorses: 85,
    basePopulation: 31000,
    roadNeighbors: ['sc_aurangabad', 'sc_golconda', 'sc_agra', 'sc_patna', 'sc_cuttack'],
    seaNeighbors: [],
  },
  {
    id: 'sc_chittor',
    name: { en: 'Udaipur & Chittorgarh', mr: 'उदयपूर व चित्तोडगड', hi: 'उदयपुर व चित्तौड़गढ़' },
    kind: 'fort',
    modernRegion: 'Rajasthan (Mewar)',
    mapX: 33,
    mapY: 37,
    defaultOwnerByEra: { 1646: 'rajput', 1659: 'rajput', 1674: 'rajput' },
    terrain: 'desert',
    garrisonStrength: 740,
    hasPort: false,
    baseIncome: 630,
    baseFoodYield: 420,
    baseHorses: 280,
    basePopulation: 49000,
    roadNeighbors: ['sc_surat', 'sc_delhi', 'sc_agra', 'sc_karachi'],
    seaNeighbors: [],
  },
  {
    id: 'sc_delhi',
    name: { en: 'Shahjahanabad (Delhi)', mr: 'दिल्ली', hi: 'शाहजहानाबाद (दिल्ली)' },
    kind: 'city',
    modernRegion: 'Northern Plains',
    mapX: 43,
    mapY: 25,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'plain',
    garrisonStrength: 1050,
    hasPort: false,
    baseIncome: 1380,
    baseFoodYield: 780,
    baseHorses: 320,
    basePopulation: 120000,
    roadNeighbors: ['sc_lahore', 'sc_chittor', 'sc_agra', 'sc_kathmandu'],
    seaNeighbors: [],
  },
  {
    id: 'sc_agra',
    name: { en: 'Agra Fort', mr: 'आग्रा किल्ला', hi: 'आगरा दुर्ग' },
    kind: 'fort',
    modernRegion: 'Yamuna Plains',
    mapX: 47,
    mapY: 31,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'plain',
    garrisonStrength: 940,
    hasPort: false,
    baseIncome: 1120,
    baseFoodYield: 720,
    baseHorses: 260,
    basePopulation: 95000,
    roadNeighbors: ['sc_delhi', 'sc_chittor', 'sc_aurangabad', 'sc_nagpur', 'sc_patna'],
    seaNeighbors: [],
  },
  {
    id: 'sc_lahore',
    name: { en: 'Lahore Citadel', mr: 'लाहोर', hi: 'लाहौर दुर्ग' },
    kind: 'city',
    modernRegion: 'Punjab (Modern Pakistan)',
    mapX: 31,
    mapY: 16,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'plain',
    garrisonStrength: 820,
    hasPort: false,
    baseIncome: 920,
    baseFoodYield: 690,
    baseHorses: 290,
    basePopulation: 86000,
    roadNeighbors: ['sc_delhi', 'sc_karachi'],
    seaNeighbors: [],
  },
  {
    id: 'sc_karachi',
    name: { en: 'Thatta & Sindh Port', mr: 'सिंधु बंदर (थट्टा)', hi: 'थट्टा व सिंध बंदरगाह' },
    kind: 'port',
    modernRegion: 'Sindh (Modern Pakistan)',
    mapX: 16,
    mapY: 38,
    defaultOwnerByEra: { 1646: 'mughal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'coast',
    garrisonStrength: 510,
    hasPort: true,
    baseIncome: 680,
    baseFoodYield: 390,
    baseHorses: 130,
    basePopulation: 37000,
    roadNeighbors: ['sc_lahore', 'sc_chittor'],
    seaNeighbors: ['sc_surat'],
  },
  {
    id: 'sc_kathmandu',
    name: { en: 'Kathmandu Valley', mr: 'काठमांडू (हिमालय)', hi: 'काठमांडू (नेपाल)' },
    kind: 'city',
    modernRegion: 'Nepal Himalayas',
    mapX: 62,
    mapY: 24,
    defaultOwnerByEra: { 1646: 'rajput', 1659: 'rajput', 1674: 'rajput' },
    terrain: 'mountain',
    garrisonStrength: 450,
    hasPort: false,
    baseIncome: 520,
    baseFoodYield: 440,
    baseHorses: 60,
    basePopulation: 34000,
    roadNeighbors: ['sc_delhi', 'sc_patna', 'sc_thimphu'],
    seaNeighbors: [],
  },
  {
    id: 'sc_patna',
    name: { en: 'Patna & Varanasi', mr: 'पटना व वाराणसी', hi: 'पटना व वाराणसी' },
    kind: 'city',
    modernRegion: 'Ganga Plains',
    mapX: 64,
    mapY: 36,
    defaultOwnerByEra: { 1646: 'bengal', 1659: 'mughal', 1674: 'mughal' },
    terrain: 'plain',
    garrisonStrength: 680,
    hasPort: false,
    baseIncome: 890,
    baseFoodYield: 740,
    baseHorses: 140,
    basePopulation: 78000,
    roadNeighbors: ['sc_agra', 'sc_nagpur', 'sc_kathmandu', 'sc_dhaka', 'sc_cuttack'],
    seaNeighbors: [],
  },
  {
    id: 'sc_cuttack',
    name: { en: 'Cuttack & Puri', mr: 'कटक व पुरी', hi: 'कटक व पुरी' },
    kind: 'village',
    modernRegion: 'Odisha Coast',
    mapX: 65,
    mapY: 54,
    defaultOwnerByEra: { 1646: 'bengal', 1659: 'bengal', 1674: 'bengal' },
    terrain: 'coast',
    garrisonStrength: 440,
    hasPort: false,
    baseIncome: 560,
    baseFoodYield: 590,
    baseHorses: 50,
    basePopulation: 38000,
    roadNeighbors: ['sc_nagpur', 'sc_patna', 'sc_dhaka', 'sc_masulipatnam'],
    seaNeighbors: [],
  },
  {
    id: 'sc_dhaka',
    name: { en: 'Dhaka & Chittagong Port', mr: 'ढाका व बंगाल बंदर', hi: 'ढाका व चटगाँव बंदरगाह' },
    kind: 'port',
    modernRegion: 'Bengal Delta (Modern Bangladesh)',
    mapX: 77,
    mapY: 40,
    defaultOwnerByEra: { 1646: 'bengal', 1659: 'bengal', 1674: 'bengal' },
    terrain: 'river_delta',
    garrisonStrength: 740,
    hasPort: true,
    baseIncome: 1090,
    baseFoodYield: 850,
    baseHorses: 90,
    basePopulation: 88000,
    roadNeighbors: ['sc_patna', 'sc_cuttack', 'sc_guwahati', 'sc_thimphu'],
    seaNeighbors: ['sc_masulipatnam'],
  },
  {
    id: 'sc_thimphu',
    name: { en: 'Punakha & Thimphu', mr: 'थिंपू (भूतान)', hi: 'थिम्पू (भूटान)' },
    kind: 'fort',
    modernRegion: 'Bhutan Eastern Himalayas',
    mapX: 76,
    mapY: 25,
    defaultOwnerByEra: { 1646: 'ahom', 1659: 'ahom', 1674: 'ahom' },
    terrain: 'mountain',
    garrisonStrength: 390,
    hasPort: false,
    baseIncome: 380,
    baseFoodYield: 360,
    baseHorses: 40,
    basePopulation: 19000,
    roadNeighbors: ['sc_kathmandu', 'sc_dhaka', 'sc_guwahati'],
    seaNeighbors: [],
  },
  {
    id: 'sc_guwahati',
    name: { en: 'Guwahati & Saraighat', mr: 'गुवाहाटी व सरायघाट (अहोम)', hi: 'गुवाहाटी व सरायघाट (अहोम)' },
    kind: 'fort',
    modernRegion: 'Brahmaputra Valley (Assam)',
    mapX: 84,
    mapY: 31,
    defaultOwnerByEra: { 1646: 'ahom', 1659: 'ahom', 1674: 'ahom' },
    terrain: 'mountain',
    garrisonStrength: 680,
    hasPort: false,
    baseIncome: 610,
    baseFoodYield: 620,
    baseHorses: 80,
    basePopulation: 44000,
    roadNeighbors: ['sc_dhaka', 'sc_thimphu'],
    seaNeighbors: [],
  },
];

// Merge historical expansion nodes non-destructively and make all road/sea edges bidirectional
(() => {
  const byId = new Map<string, SubcontinentNode>();
  for (const node of SUBCONTINENT_NODES) {
    const patch = HISTORICAL_NODE_ALIAS_PATCHES[node.id];
    if (patch) {
      Object.assign(node, patch);
    }
    byId.set(node.id, node);
  }
  for (const extra of EXPANSION_SUBCONTINENT_NODES) {
    if (!byId.has(extra.id)) {
      SUBCONTINENT_NODES.push(extra);
      byId.set(extra.id, extra);
    }
  }
  for (const node of SUBCONTINENT_NODES) {
    for (const rId of node.roadNeighbors) {
      const nb = byId.get(rId);
      if (nb && !nb.roadNeighbors.includes(node.id)) {
        nb.roadNeighbors.push(node.id);
      }
    }
    for (const sId of node.seaNeighbors) {
      const nb = byId.get(sId);
      if (nb && !nb.seaNeighbors.includes(node.id)) {
        nb.seaNeighbors.push(node.id);
      }
    }
  }
})();

// A* Strategic Pathfinding across Indian Subcontinent Land Roads or Naval Sea Lanes
export function computeStrategicRoute(
  startNodeId: string,
  goalNodeId: string,
  isNaval: boolean
): string[] {
  if (startNodeId === goalNodeId) return [startNodeId];
  const nodeMap = new Map(SUBCONTINENT_NODES.map((n) => [n.id, n]));
  const start = nodeMap.get(startNodeId);
  const goal = nodeMap.get(goalNodeId);
  if (!start || !goal) return [startNodeId];

  const open = new Set<string>([startNodeId]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([
    [startNodeId, Math.hypot(goal.mapX - start.mapX, goal.mapY - start.mapY)],
  ]);

  while (open.size > 0) {
    let curr = '';
    let bestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        curr = id;
      }
    }

    if (curr === goalNodeId) {
      const route: string[] = [];
      let p: string | undefined = curr;
      while (p) {
        route.unshift(p);
        p = cameFrom.get(p);
      }
      return route;
    }

    open.delete(curr);
    const node = nodeMap.get(curr)!;
    const neighbors = isNaval
      ? [...node.seaNeighbors, ...(node.hasPort ? [] : node.roadNeighbors)]
      : node.roadNeighbors;

    for (const nbId of neighbors) {
      const nb = nodeMap.get(nbId);
      if (!nb) continue;
      if (isNaval && !nb.hasPort) continue;
      const stepCost = Math.hypot(nb.mapX - node.mapX, nb.mapY - node.mapY);
      const tentG = (gScore.get(curr) ?? Infinity) + stepCost;
      if (tentG < (gScore.get(nbId) ?? Infinity)) {
        cameFrom.set(nbId, curr);
        gScore.set(nbId, tentG);
        fScore.set(nbId, tentG + Math.hypot(goal.mapX - nb.mapX, goal.mapY - nb.mapY));
        open.add(nbId);
      }
    }
  }

  // Fallback if sea lane wasn't directly connected without intermediate port
  return [startNodeId, goalNodeId];
}

export function getKingdomRuler(kingdomId: KingdomId, era: HistoricalEra): string {
  return KINGDOM_BASE_DEFS[kingdomId]?.rulerByEra[era] || 'Regional Ruler';
}

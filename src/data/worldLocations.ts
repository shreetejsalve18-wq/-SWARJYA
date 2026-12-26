import { Language, RegionId, WeatherType } from '../types/game';

export interface RegionInfoBoard {
  id: string;
  x: number;
  z: number;
  title: Record<Language, string>;
  body: Record<Language, string>;
}

export interface RegionConfig {
  id: RegionId;
  name: Record<Language, string>;
  subtitle: Record<Language, string>;
  eraNote: string;
  mapCoords: { x: number; y: number }; // 0-100 percent on map
  defaultWeather: WeatherType;
  elevationProfile: 'hill_fort' | 'plateau_city' | 'valley_pass' | 'coastal_fort';
  primaryStoneColor: number;
  groundColor: number;
  foliageDensity: number;
  hasCoastline: boolean;
  hasRiver: boolean;
  fortCenter: { x: number; z: number; radius: number; wallHeight: number };
  spawnPoint: { x: number; z: number };
  stablePoint: { x: number; z: number };
  npcId: string;
  npcPoint: { x: number; z: number };
  infoBoards: RegionInfoBoard[];
  collectiblePoints: { id: string; x: number; z: number; title: string }[];
  historicalSummary: Record<Language, string>;
}

export const REGIONS: Record<RegionId, RegionConfig> = {
  shivneri: {
    id: 'shivneri',
    name: { en: 'Shivneri Fort', mr: 'किल्ले शिवनेरी', hi: 'शिवनेरी दुर्ग' },
    subtitle: { en: 'Birthplace of Chhatrapati Shivaji Maharaj (1630)', mr: 'छत्रपती शिवाजी महाराजांचे जन्मस्थान (१६३०)', hi: 'छत्रपति शिवाजी महाराज की जन्मस्थली (1630)' },
    eraNote: 'Junnar Region · Hill Fort',
    mapCoords: { x: 46, y: 24 },
    defaultWeather: 'golden',
    elevationProfile: 'hill_fort',
    primaryStoneColor: 0x7b6a58,
    groundColor: 0x566b3c,
    foliageDensity: 45,
    hasCoastline: false,
    hasRiver: false,
    fortCenter: { x: 0, z: -18, radius: 24, wallHeight: 5.5 },
    spawnPoint: { x: 0, z: 22 },
    stablePoint: { x: -16, z: 16 },
    npcId: 'jijamata',
    npcPoint: { x: 0, z: -16 },
    collectiblePoints: [
      { id: 'shivneri_seal', x: 14, z: -20, title: 'Shivai Devi Shrine Lamp' },
      { id: 'shivneri_scroll', x: -18, z: -12, title: 'Junnar Hills Watchtower Scroll' },
    ],
    infoBoards: [
      {
        id: 'shivneri_birth',
        x: 6,
        z: -8,
        title: { en: 'Birthplace Monument (19 Feb 1630)', mr: 'शिवजन्मस्थान (१९ फेब्रुवारी १६३०)', hi: 'शिवजन्मस्थान (19 फरवरी 1630)' },
        body: {
          en: 'Shivaji Maharaj was born on Shivneri Fort on Phalgun Vadya Tritiya, Shake 1551 (19 February 1630), named after Goddess Shivai Devi.',
          mr: 'फाल्गुन वद्य तृतीया शके १५५१ (१९ फेब्रुवारी १६३०) रोजी शिवाई देवीच्या कृपेने शिवनेरी किल्ल्यावर शिवरायांचा जन्म झाला.',
          hi: 'फाल्गुन वद्य तृतीया शक 1551 (19 फरवरी 1630) को शिवाई देवी के आशीर्वाद से शिवनेरी दुर्ग पर शिवाजी महाराज का जन्म हुआ।',
        },
      },
    ],
    historicalSummary: {
      en: 'A triangular hill fort near Junnar featuring seven protective gates, rock-cut water cisterns (Badami Talav), and the Shivai Devi shrine.',
      mr: 'जुन्नर जवळील सात दरवाजे, बदामी तलाव व शिवाई देवीचे मंदिर असलेला अभेद्य गिरीदुर्ग.',
      hi: 'जुन्नर के निकट सात द्वारों, बदामी तालाब और शिवाई देवी मंदिर से सुसज्जित एक अजेय गिरि दुर्ग।',
    },
  },
  pune: {
    id: 'pune',
    name: { en: 'Pune & Lal Mahal', mr: 'पुणे व लाल महाल', hi: 'पुणे व लाल महल' },
    subtitle: { en: 'Early Governance & Maval Heartland', mr: 'सुरुवातीचा कारभार व मावळ प्रांत', hi: 'प्रारंभिक प्रशासन व मावल क्षेत्र' },
    eraNote: 'Mutha River Valley · Administrative Town',
    mapCoords: { x: 48, y: 42 },
    defaultWeather: 'clear',
    elevationProfile: 'plateau_city',
    primaryStoneColor: 0x8a5442,
    groundColor: 0x627341,
    foliageDensity: 50,
    hasCoastline: false,
    hasRiver: true,
    fortCenter: { x: 0, z: -14, radius: 22, wallHeight: 4.5 },
    spawnPoint: { x: 0, z: 26 },
    stablePoint: { x: 18, z: 18 },
    npcId: 'shahaji',
    npcPoint: { x: 2, z: -12 },
    collectiblePoints: [
      { id: 'pune_plough', x: -16, z: 4, title: 'Golden Plough Symbol' },
      { id: 'pune_mudra', x: 12, z: -18, title: 'Rajmudra Copper Replica' },
    ],
    infoBoards: [
      {
        id: 'pune_lalmahal',
        x: -6,
        z: -4,
        title: { en: 'Lal Mahal & Pune Jagir', mr: 'लाल महाल व पुणे जहागीर', hi: 'लाल महल व पुणे जागीर' },
        body: {
          en: 'Built by Shahaji Maharaj for Jijamata and young Shivaji, Lal Mahal served as the administrative heart of the Pune Jagir and site of the 1663 night raid against Shaista Khan.',
          mr: 'शहाजी महाराजांनी जिजामाता व शिवरायांसाठी उभारलेला लाल महाल हा पुणे जहागिरीचा केंद्रबिंदू व १६६३ मधील शाहिस्तेखान मोहिमेचे ठिकाण होता.',
          hi: 'शाहजी महाराज द्वारा निर्मित लाल महल पुणे जागीर का प्रशासनिक केंद्र था और 1663 में शाइस्ता खान के विरुद्ध अभियान का स्थल बना।',
        },
      },
    ],
    historicalSummary: {
      en: 'Revived from devastation under Jijamata’s guidance, Pune became the cradle of Swarajya’s agrarian recovery and early Mavala alliance.',
      mr: 'जिजामातांच्या मार्गदर्शनाखाली पुन्हा उभारलेले पुणे हे स्वराज्याच्या पहिल्या कारभाराचे केंद्र ठरले.',
      hi: 'जीजामाता के मार्गदर्शन में पुनर्जीवित पुणे स्वराज्य के प्रारंभिक सुशासन और मावला एकता का केंद्र बना।',
    },
  },
  torna: {
    id: 'torna',
    name: { en: 'Torna Fort (Prachandagad)', mr: 'किल्ले तोरणा (प्रचंडगड)', hi: 'तोरणा दुर्ग (प्रचंडगड)' },
    subtitle: { en: 'First Fort Captured for Swarajya (1646)', mr: 'स्वराज्याचे पहिले तोरण (१६४६)', hi: 'स्वराज्य का प्रथम दुर्ग (1646)' },
    eraNote: 'Highest Hill Fort in Pune District (1,403 m)',
    mapCoords: { x: 38, y: 50 },
    defaultWeather: 'mist',
    elevationProfile: 'hill_fort',
    primaryStoneColor: 0x676561,
    groundColor: 0x4b6337,
    foliageDensity: 55,
    hasCoastline: false,
    hasRiver: false,
    fortCenter: { x: 0, z: -18, radius: 26, wallHeight: 6.0 },
    spawnPoint: { x: 0, z: 24 },
    stablePoint: { x: -18, z: 20 },
    npcId: 'tanaji',
    npcPoint: { x: -3, z: -14 },
    collectiblePoints: [
      { id: 'torna_treasure', x: 14, z: -22, title: 'Menghai Devi Shrine Offering' },
      { id: 'torna_banner', x: -16, z: -20, title: 'Zunjar Machi Banner' },
    ],
    infoBoards: [
      {
        id: 'torna_1646',
        x: 6,
        z: 4,
        title: { en: 'Capture of Torna (1646)', mr: 'तोरणा गड विजय (१६४६)', hi: 'तोरणा विजय (1646)' },
        body: {
          en: 'At age sixteen, Shivaji Maharaj took control of Torna Fort with his Mavala companions, naming it Prachandagad and using discovered wealth to fortify neighbouring Murumbdev (Rajgad).',
          mr: 'वयाच्या सोळाव्या वर्षी शिवरायांनी मावळ्यांच्या मदतीने तोरणा जिंकून ‘प्रचंडगड’ नामकरण केले व तेथील धनाचा उपयोग राजगड बांधणीसाठी केला.',
          hi: 'सोलह वर्ष की आयु में शिवाजी महाराज ने मावला साथियों के साथ तोरणा पर अधिकार किया और इसका नाम प्रचंडगड रखा।',
        },
      },
    ],
    historicalSummary: {
      en: 'Known for its sweeping Zunjar and Budhla Machis along sheer Sahyadri precipices.',
      mr: 'झुंजार माची व बुधला माचीच्या भव्य तटबंदीसाठी प्रसिद्ध असलेला तोरणा किल्ला.',
      hi: 'झुंजार और बुधला माची की विशाल प्राचीरों के लिए प्रसिद्ध दुर्ग।',
    },
  },
  rajgad: {
    id: 'rajgad',
    name: { en: 'Rajgad Fort', mr: 'किल्ले राजगड', hi: 'राजगढ़ दुर्ग' },
    subtitle: { en: 'First Capital of Swarajya (1648–1674)', mr: 'स्वराज्याची पहिली राजधानी', hi: 'स्वराज्य की प्रथम राजधानी' },
    eraNote: 'Ballekilla & Three Machis (Padmavati, Suvela, Sanjivani)',
    mapCoords: { x: 44, y: 53 },
    defaultWeather: 'clear',
    elevationProfile: 'hill_fort',
    primaryStoneColor: 0x6f675d,
    groundColor: 0x4f683a,
    foliageDensity: 48,
    hasCoastline: false,
    hasRiver: false,
    fortCenter: { x: 0, z: -18, radius: 28, wallHeight: 6.2 },
    spawnPoint: { x: 0, z: 26 },
    stablePoint: { x: 18, z: 18 },
    npcId: 'netaji_palkar',
    npcPoint: { x: 4, z: -16 },
    collectiblePoints: [
      { id: 'rajgad_padmavati', x: -14, z: -18, title: 'Padmavati Machi Emblem' },
      { id: 'rajgad_suvela', x: 18, z: -14, title: 'Suvela Machi Nedhe Stone' },
    ],
    infoBoards: [
      {
        id: 'rajgad_capital',
        x: -7,
        z: 6,
        title: { en: 'Rajgad — King of Forts', mr: 'गडांचा राजा राजगड', hi: 'दुर्गों का राजा राजगढ़' },
        body: {
          en: 'Built on Murumbdev hill, Rajgad served as Shivaji Maharaj’s capital for over 25 years and witnessed major expeditions, diplomacy, and administration.',
          mr: 'मुरुंबदेवाच्या डोंगरावर उभारलेला राजगड २५ वर्षांहून अधिक काळ स्वराज्याची राजधानी होता.',
          hi: 'मुरुंबदेव पहाड़ी पर निर्मित राजगढ़ 25 वर्षों से अधिक समय तक स्वराज्य की राजधानी रहा।',
        },
      },
    ],
    historicalSummary: {
      en: 'Fortified with three long spurs (Machis) and a commanding central citadel (Ballekilla).',
      mr: 'पद्मावती, सुवेळा व संजीवनी माच्या आणि उत्तुंग बालेकिल्ल्याने सज्ज राजधानी.',
      hi: 'पद्मावती, सुवेला और संजीवनी माचियों तथा ऊँचे बालेकिल्ले से सुरक्षित राजधानी।',
    },
  },
  pratapgad: {
    id: 'pratapgad',
    name: { en: 'Pratapgad Fort', mr: 'किल्ले प्रतापगड', hi: 'प्रतापगढ़ दुर्ग' },
    subtitle: { en: 'Battle of Pratapgad (1659)', mr: 'प्रतापगडचा रणसंग्राम (१६५९)', hi: 'प्रतापगढ़ का युद्ध (1659)' },
    eraNote: 'Javali Valley · Constructed 1656 by Moropant Pingle',
    mapCoords: { x: 35, y: 66 },
    defaultWeather: 'mist',
    elevationProfile: 'hill_fort',
    primaryStoneColor: 0x5c5852,
    groundColor: 0x3f5e34,
    foliageDensity: 70,
    hasCoastline: false,
    hasRiver: true,
    fortCenter: { x: 0, z: -18, radius: 25, wallHeight: 5.8 },
    spawnPoint: { x: 0, z: 24 },
    stablePoint: { x: -17, z: 16 },
    npcId: 'moropant_pingle',
    npcPoint: { x: -4, z: -14 },
    collectiblePoints: [
      { id: 'pratap_bhavani', x: 10, z: -20, title: 'Tulja Bhavani Shrine Deepstambh' },
      { id: 'pratap_valley', x: -20, z: 10, title: 'Javali Forest Watchpost Scroll' },
    ],
    infoBoards: [
      {
        id: 'pratap_1659',
        x: 6,
        z: 2,
        title: { en: 'Pratapgad Strategy (10 Nov 1659)', mr: 'प्रतापगडचा पराक्रम (१० नोव्हेंबर १६५९)', hi: 'प्रतापगढ़ की रणनीति (10 नवंबर 1659)' },
        body: {
          en: 'In dense Javali forests beneath Pratapgad, Shivaji Maharaj thwarted Afzal Khan’s ambush and his hidden Maratha forces routed the Bijapuri army.',
          mr: 'जावळीच्या घनदाट अरण्यात व प्रतापगडाच्या साक्षीने शिवरायांनी अफजलखानाचा डाव उलथवून लावला व मराठ्यांनी निर्णायक विजय मिळवला.',
          hi: 'जावली के घने जंगलों और प्रतापगढ़ की तलहटी में शिवाजी महाराज ने अफ़ज़ल खान की चाल को विफल कर निर्णायक विजय प्राप्त की।',
        },
      },
    ],
    historicalSummary: {
      en: 'Strategically built to guard the Par Pass connecting the Deccan plateau to Konkan.',
      mr: 'कोकण व देश यांना जोडणाऱ्या पार घाटाचे रक्षण करण्यासाठी बांधलेला अजेय किल्ला.',
      hi: 'कोंकण और दक्कन को जोड़ने वाले पार दर्रे की रक्षा हेतु निर्मित रणनीतिक दुर्ग।',
    },
  },
  panhala: {
    id: 'panhala',
    name: { en: 'Panhala & Pawan Khind', mr: 'पन्हाळा व पावनखिंड', hi: 'पन्हाला व पावनखिंड' },
    subtitle: { en: 'Siege of Panhala & Defence of Ghod Khind (1660)', mr: 'पन्हाळ्याचा वेढा व पावनखिंडीचा संग्राम (१६६०)', hi: 'पन्हाला घेराबंदी व पावनखिंड रक्षा (1660)' },
    eraNote: 'Kolhapur Sahyadri Range · Mountain Pass',
    mapCoords: { x: 40, y: 82 },
    defaultWeather: 'monsoon',
    elevationProfile: 'valley_pass',
    primaryStoneColor: 0x54524e,
    groundColor: 0x3b5832,
    foliageDensity: 65,
    hasCoastline: false,
    hasRiver: true,
    fortCenter: { x: 0, z: -20, radius: 24, wallHeight: 5.5 },
    spawnPoint: { x: 0, z: 24 },
    stablePoint: { x: 16, z: 20 },
    npcId: 'baji_prabhu',
    npcPoint: { x: 0, z: -4 },
    collectiblePoints: [
      { id: 'panhala_teen', x: -16, z: -18, title: 'Teen Darwaza Inscription' },
      { id: 'pawankhind_pass', x: 15, z: 10, title: 'Bandal Mavala Shield Crest' },
    ],
    infoBoards: [
      {
        id: 'panhala_escape',
        x: -7,
        z: 2,
        title: { en: 'March to Vishalgad (July 1660)', mr: 'विशालगडाकडे सुटका (जुलै १६६०)', hi: 'विशालगढ़ की ओर प्रस्थान (जुलाई 1660)' },
        body: {
          en: 'Escaping Siddi Johar’s months-long monsoon siege of Panhala, Shiva Kashid’s sacrifice and Baji Prabhu Deshpande’s stand at Pawan Khind secured Shivaji Maharaj’s passage.',
          mr: 'सिद्दी जोहरच्या पावसाळी वेढ्यातून सुटका होताना शिवा काशीद यांचे बलिदान व बाजीप्रभू देशपांडे यांच्या पावनखिंडीतील लढ्याने इतिहास घडवला.',
          hi: 'सिद्दी जौहर की मानसूनी घेराबंदी से निकलते समय शिवा काशीद के बलिदान और बाजीप्रभु देशपांडे के पावनखिंड युद्ध ने इतिहास रच दिया।',
        },
      },
    ],
    historicalSummary: {
      en: 'Mist-shrouded monsoon ramparts leading southward into the narrow rocky defile of Pawan Khind.',
      mr: 'पावसाळी धुक्यात वेढलेला पन्हाळगड आणि निमुळत्या पावनखिंडीचा ऐतिहासिक मार्ग.',
      hi: 'मानसूनी धुंध से घिरा पन्हाला दुर्ग और संकरे पावनखिंड दर्रे का ऐतिहासिक मार्ग।',
    },
  },
  raigad: {
    id: 'raigad',
    name: { en: 'Raigad Fort', mr: 'किल्ले रायगड', hi: 'रायगढ़ दुर्ग' },
    subtitle: { en: 'Coronation Capital of Hindavi Swarajya (1674)', mr: 'शिवराज्याभिषेक राजधानी (१६७४)', hi: 'राज्याभिषेक राजधानी (1674)' },
    eraNote: 'Raigad District · Royal Capital',
    mapCoords: { x: 28, y: 54 },
    defaultWeather: 'golden',
    elevationProfile: 'hill_fort',
    primaryStoneColor: 0x766454,
    groundColor: 0x596b3b,
    foliageDensity: 40,
    hasCoastline: false,
    hasRiver: false,
    fortCenter: { x: 0, z: -16, radius: 28, wallHeight: 6.5 },
    spawnPoint: { x: 0, z: 26 },
    stablePoint: { x: -18, z: 20 },
    npcId: 'moropant_pingle',
    npcPoint: { x: 0, z: -15 },
    collectiblePoints: [
      { id: 'raigad_meghadambari', x: 0, z: -22, title: 'Raj Sabha Coronation Seal' },
      { id: 'raigad_takmak', x: -20, z: -10, title: 'Hirkani Buruj Watch Emblem' },
    ],
    infoBoards: [
      {
        id: 'raigad_1674',
        x: 7,
        z: -6,
        title: { en: 'Rajyabhishek (6 June 1674)', mr: 'शिवराज्याभिषेक सोहळा (६ जून १६७४)', hi: 'शिवराज्याभिषेक समारोह (6 जून 1674)' },
        body: {
          en: 'On Jyeshtha Shuddha Trayodashi, Shake 1596 (6 June 1674), Shivaji Maharaj was crowned Chhatrapati at Raigad, inaugurating the Rajyabhisheka Shaka era and gold Hon coinage.',
          mr: 'ज्येष्ठ शुद्ध त्रयोदशी शके १५९६ (६ जून १६७४) रोजी रायगडावर शिवाजी महाराजांचा राज्याभिषेक होऊन शिवशक व सुवर्ण होन चलन सुरू झाले.',
          hi: 'ज्येष्ठ शुक्ल त्रयोदशी शक 1596 (6 जून 1674) को रायगढ़ में शिवाजी महाराज का राज्याभिषेक हुआ और राज्याभिषेक शक संवत प्रारंभ हुआ।',
        },
      },
    ],
    historicalSummary: {
      en: 'Crowned with the Raj Sabha, Nagarkhana, Jagdishwar Temple, and Takmak Tok high above Konkan valleys.',
      mr: 'राजसभा, नगारखाना, जगदीश्वर मंदिर व टकमक टोकाने सजलेली स्वराज्याची सार्वभौम राजधानी.',
      hi: 'राजसभा, नगारखाना, जगदीश्वर मंदिर और टकमक टोक से सुसज्जित स्वराज्य की संप्रभु राजधानी।',
    },
  },
  sindhudurg: {
    id: 'sindhudurg',
    name: { en: 'Sindhudurg Sea Fort', mr: 'किल्ले सिंधुदुर्ग', hi: 'सिंधुदुर्ग जल दुर्ग' },
    subtitle: { en: 'Bastion of the Maratha Navy (1664–1667)', mr: 'मराठा आरमाराचे बलस्थान (१६६४-१६६७)', hi: 'मराठा नौसेना का अभेद्य गढ़ (1664–1667)' },
    eraNote: 'Malvan Konkan Coast · Kurte Island Sea Fort',
    mapCoords: { x: 20, y: 88 },
    defaultWeather: 'clear',
    elevationProfile: 'coastal_fort',
    primaryStoneColor: 0x6c4c3c,
    groundColor: 0xb79b6f,
    foliageDensity: 35,
    hasCoastline: true,
    hasRiver: false,
    fortCenter: { x: 0, z: -18, radius: 24, wallHeight: 5.2 },
    spawnPoint: { x: 0, z: 24 },
    stablePoint: { x: 16, z: 20 },
    npcId: 'netaji_palkar',
    npcPoint: { x: -4, z: -12 },
    collectiblePoints: [
      { id: 'sindhu_anchor', x: 18, z: -14, title: 'Maratha Gurab Ship Compass' },
      { id: 'sindhu_lead', x: -16, z: -16, title: 'Malvan Laterite Masonry Plaque' },
    ],
    infoBoards: [
      {
        id: 'sindhu_navy',
        x: 6,
        z: 4,
        title: { en: 'Father of the Indian Navy', mr: 'भारतीय आरमाराचे जनक', hi: 'भारतीय नौसेना के जनक' },
        body: {
          en: 'Recognizing that “he who commands the sea holds power”, Shivaji Maharaj built Sindhudurg on Kurte Island using lead-cast foundations and commissioned Gurab and Galbat warships.',
          mr: '“ज्याचे आरमार त्याचा समुद्र” हे ओळखून महाराजांनी मालवणजवळ कुरटे बेटावर शिशाचा पाया घालून सिंधुदुर्ग व स्वदेशी आरमार उभारले.',
          hi: '“जिसका जलबल, उसी का समुद्र” इस दूरदृष्टि से शिवाजी महाराज ने मालवण के कुरटे द्वीप पर सिंधुदुर्ग और सुसज्जित मराठा नौसेना की स्थापना की।',
        },
      },
    ],
    historicalSummary: {
      en: 'An island sea fortress constructed of massive laterite blocks bound with lead mortar along the Arabian Sea.',
      mr: 'अरबी समुद्राच्या लाटांवर उभा असलेला जांभा दगड व शिशाच्या बांधणीचा अजेय जलदुर्ग.',
      hi: 'अरब सागर के तट पर लेटराइट पत्थरों और सीसे की ढलाई से निर्मित अजेय जलदुर्ग।',
    },
  },
};

export const REGION_LIST: RegionConfig[] = Object.values(REGIONS);

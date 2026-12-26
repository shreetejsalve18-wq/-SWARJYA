import { Language, RegionId } from '../types/game';
import { OPEN_WORLD_HUBS } from './locationsDb';

export type VillageNpcRole =
  | 'farmer'
  | 'woman'
  | 'child'
  | 'elder'
  | 'shopkeeper'
  | 'blacksmith'
  | 'village_leader'
  | 'maratha_soldier'
  | 'horse_rider'
  | 'messenger';

export interface VillageDialogueChoice {
  id: string;
  label: Record<Language, string>;
  reply: Record<Language, string>;
  startsSideMissionId?: string;
  completesSideMissionStep?: string;
}

export interface VillageNpcDef {
  id: string;
  regionId?: RegionId;
  role: VillageNpcRole;
  name: Record<Language, string>;
  x: number;
  z: number;
  patrolRadius: number;
  activity: 'farm' | 'hammer' | 'patrol' | 'walk' | 'stand' | 'well' | 'ride';
  greeting: Record<Language, string>;
  completedReply: Record<Language, string>;
  sideMissionId?: string;
  choices: VillageDialogueChoice[];
}

export interface SideMissionDef {
  id: string;
  code: string; // e.g., 'MISSION A'
  title: Record<Language, string>;
  description: Record<Language, string>;
  type: 'investigate_defeat' | 'village_defence' | 'courier_message' | 'village_development' | 'local_info';
  targetCount: number;
  xpReward: number;
  targetLocationId?: string; // optional location hint
  targetCoord?: { x: number; z: number };
}

export const SIDE_MISSIONS: Record<string, SideMissionDef> = {
  side_farmers: {
    id: 'side_farmers',
    code: 'Mission A',
    title: {
      en: 'Help the Farmers',
      mr: 'शेतकऱ्यांना मदत',
      hi: 'किसानों की सहायता',
    },
    description: {
      en: 'A farmer reports wild raiders damaging the crop terraces near the village well. Drive off 3 raiders.',
      mr: 'शेतकरी सांगतो की पिकांचे नुकसान करणारे उपद्रवी शेताजवळ आले आहेत. ३ हल्लेखोरांना हुसकावून लावा.',
      hi: 'किसान बताता है कि खेतों के पास उपद्रवी फसल खराब कर रहे हैं। 3 उपद्रवियों को खदेड़ें।',
    },
    type: 'investigate_defeat',
    targetCount: 3,
    xpReward: 180,
    targetCoord: { x: -4, z: -2 },
  },
  side_protection: {
    id: 'side_protection',
    code: 'Mission B',
    title: {
      en: 'Village Protection',
      mr: 'गावाचे संरक्षण',
      hi: 'गाँव की सुरक्षा',
    },
    description: {
      en: 'Fictionalized threat: Defeat 4 marauders threatening the village marketplace and houses.',
      mr: 'काळजीची वेळ: गावातील बाजारपेठ व घरांना धोका निर्माण करणाऱ्या ४ लुटारूंना पराभूत करा.',
      hi: 'गाँव के बाज़ार और घरों के लिए खतरा बने 4 लुटेरों को परास्त करें।',
    },
    type: 'village_defence',
    targetCount: 4,
    xpReward: 220,
    targetCoord: { x: 16, z: 14 },
  },
  side_message: {
    id: 'side_message',
    code: 'Mission C',
    title: {
      en: "Soldier's Message",
      mr: 'सैनिकाचा निरोप',
      hi: 'सैनिक का संदेश',
    },
    description: {
      en: 'Deliver the urgent patrol dispatch from the Military Camp soldier to the Village Leader.',
      mr: 'छावणीतील सैनिकाचा तातडीचा निरोप गावातील पाटलांकडे पोहोचवा.',
      hi: 'सैन्य शिविर के सैनिक का आवश्यक संदेश ग्राम प्रमुख तक पहुँचाएँ।',
    },
    type: 'courier_message',
    targetCount: 1,
    xpReward: 160,
    targetCoord: { x: 4, z: 12 },
  },
  side_development: {
    id: 'side_development',
    code: 'Mission D',
    title: {
      en: 'Village Development',
      mr: 'ग्रामविकास कार्य',
      hi: 'ग्राम विकास कार्य',
    },
    description: {
      en: 'Assist the Village Leader and Blacksmith by inspecting supply crates and village boards (2 tasks).',
      mr: 'गावाचे पाटील व लोहार यांना मदत करण्यासाठी २ पुरवठा व सूचना ठिकाणांची पाहणी करा.',
      hi: 'ग्राम प्रमुख और लोहार की सहायता के लिए 2 आपूर्ति व सूचना स्थलों का निरीक्षण करें।',
    },
    type: 'village_development',
    targetCount: 2,
    xpReward: 190,
    targetCoord: { x: 6, z: 24 },
  },
  side_information: {
    id: 'side_information',
    code: 'Mission E',
    title: {
      en: 'Local Information',
      mr: 'परिसराची माहिती व गुप्त मार्ग',
      hi: 'स्थानीय जानकारी और गुप्त मार्ग',
    },
    description: {
      en: 'Speak with the Village Elder and locate a hidden Swarajya emblem along the mountain path.',
      mr: 'गावातील ज्येष्ठांशी बोलून डोंगरवाटेवरील एक स्वराज्य चिन्ह शोधा.',
      hi: 'गाँव के बुजुर्ग से बात कर पहाड़ी मार्ग पर छिपा स्वराज्य प्रतीक खोजें।',
    },
    type: 'local_info',
    targetCount: 1,
    xpReward: 170,
    targetCoord: { x: -8, z: 6 },
  },
};

export function getVillageNpcsForRegion(regionId: RegionId): VillageNpcDef[] {
  const hub = OPEN_WORLD_HUBS[regionId] || OPEN_WORLD_HUBS.rajgad;
  const list: VillageNpcDef[] = [
    {
      id: 'npc_farmer',
      regionId,
      role: 'farmer',
      name: { en: 'Raghoba (Farmer)', mr: 'राघोबा (शेतकरी)', hi: 'राघोबा (किसान)' },
      x: hub.farms.x,
      z: hub.farms.z + 2,
      patrolRadius: 2.2,
      activity: 'farm',
      sideMissionId: 'side_farmers',
      greeting: {
        en: '“Jai Bhavani, Maharaj! Our jowar and rice terraces are growing well, yet armed raiders near the upper well have frightened the workers.”',
        mr: '“जय भवानी महाराज! यंदा ज्वारी व भाताचे पीक चांगले आले आहे, पण वरच्या विहिरीजवळ काही उपद्रवी त्रास देत आहेत.”',
        hi: '“जय भवानी महाराज! इस वर्ष फसल अच्छी हुई है, परंतु ऊपरी कुएँ के पास कुछ उपद्रवी किसानों को डरा रहे हैं।”',
      },
      completedReply: {
        en: '“Because of your protection, our fields are safe and the irrigation channels flow freely again!”',
        mr: '“आपल्या रक्षणामुळे आमची शेती सुरक्षित झाली आणि पाणीपुरवठा सुरळीत सुरू आहे!”',
        hi: '“आपकी रक्षा से हमारे खेत सुरक्षित हैं और सिंचाई का पानी फिर से बह रहा है!”',
      },
      choices: [
        {
          id: 'accept_farm',
          label: { en: 'I will drive off the raiders near your fields.', mr: 'मी शेताजवळील उपद्रव्यांचा बंदोबस्त करतो.', hi: 'मैं खेतों के पास के उपद्रवियों को खदेड़ता हूँ।' },
          reply: { en: '“Thank you, Maharaj! Watch the crop terraces right beside the well.”', mr: '“धन्यवाद महाराज! विहिरीजवळील शेताकडे पहा.”', hi: '“धन्यवाद महाराज! कुएँ के पास खेतों की ओर देखें।”' },
          startsSideMissionId: 'side_farmers',
        },
        {
          id: 'ask_crops',
          label: { en: 'How are the crops and water supply this season?', mr: 'यंदा पिके आणि पाण्याची स्थिती कशी आहे?', hi: 'इस मौसम में फसल और पानी की स्थिति कैसी है?' },
          reply: { en: '“With fair tax rates and the repaired stone well, every family in the village has grain.”', mr: '“न्याय्य महसूल आणि दुरुस्त केलेल्या विहिरीमुळे गावात धान्याची सुबत्ता आहे.”', hi: '“न्यायसंगत कर और सुधरे हुए कुएँ से गाँव में अन्न की समृद्धि है।”' },
        },
      ],
    },
    {
      id: 'npc_woman',
      regionId,
      role: 'woman',
      name: { en: 'Savitri Bai (Villager)', mr: 'सावित्रीबाई (ग्रामस्थ)', hi: 'सावित्री बाई (ग्रामवासी)' },
      x: hub.village.x + 4,
      z: hub.village.z - 2,
      patrolRadius: 2.0,
      activity: 'well',
      greeting: {
        en: '“Welcome to our village, Maharaj. Women and children walk safely on these roads because of Swarajya’s strict justice.”',
        mr: '“आमच्या गावात आपले स्वागत आहे महाराज. स्वराज्याच्या कडक न्यायामुळे आज गावातील स्त्रिया व मुले निर्भयपणे वावरतात.”',
        hi: '“हमारे गाँव में आपका स्वागत है महाराज। स्वराज्य के न्याय के कारण आज गाँव में महिलाएँ और बच्चे सुरक्षित हैं।”',
      },
      completedReply: {
        en: '“May Bhavani Mata bless Swarajya! The marketplace and wells are peaceful.”',
        mr: '“भवानी मातेच्या कृपेने स्वराज्य चिरायू होवो! गावात शांतता आहे.”',
        hi: '“भवानी माता की कृपा से स्वराज्य अमर रहे! गाँव में शांति है।”',
      },
      choices: [
        {
          id: 'ask_water',
          label: { en: 'Is the village well clean and sufficient?', mr: 'गावातील विहिरीचे पाणी पुरेसे व स्वच्छ आहे का?', hi: 'क्या गाँव का कुआँ स्वच्छ और पर्याप्त है?' },
          reply: { en: '“Yes, though the eastern farm well always welcomes a watchful eye.”', mr: '“होय, पण शेताच्या विहिरीकडे लक्ष ठेवणे गरजेचे आहे.”', hi: '“हाँ, पर खेत के कुएँ पर ध्यान रखना आवश्यक है।”' },
        },
      ],
    },
    {
      id: 'npc_child',
      regionId,
      role: 'child',
      name: { en: 'Balu (Village Boy)', mr: 'बाळू (बालक)', hi: 'बालू (बालक)' },
      x: hub.village.x - 2,
      z: hub.village.z + 3,
      patrolRadius: 3.5,
      activity: 'walk',
      greeting: {
        en: '“Look! When I grow up, I want to ride a Bhimthadi horse and learn Mardani Khel with the Mavalas!”',
        mr: '“पहा! मी मोठा झाल्यावर भीमथडी घोड्यावर बसणार आणि मावळ्यांसारखा मर्दानी खेळ शिकणार!”',
        hi: '“देखिए! बड़ा होकर मैं भी भीमथड़ी घोड़े की सवारी करूँगा और मर्दानी खेल सीखूँगा!”',
      },
      completedReply: {
        en: '“Everyone in the village is cheering for you!”',
        mr: '“संपूर्ण गाव तुमचे कौतुक करत आहे!”',
        hi: '“पूरा गाँव आपकी जय-जयकार कर रहा है!”',
      },
      choices: [
        {
          id: 'encourage_child',
          label: { en: 'Train diligently and serve with courage, young one.', mr: 'चांगला अभ्यास आणि कसरत कर, शूर मावळा होशील.', hi: 'मन लगाकर अभ्यास करो, तुम वीर मावला बनोगे।' },
          reply: { en: '“Jai Shivaji Maharaj! Watch me practice with my wooden stick!”', mr: '“जय शिवराय! मी दररोज लाठीकाठीचा सराव करतो!”', hi: '“जय शिवराय! मैं रोज़ लाठी का अभ्यास करता हूँ!”' },
        },
      ],
    },
    {
      id: 'npc_elder',
      regionId,
      role: 'elder',
      name: { en: 'Tatya Kulkarni (Village Elder)', mr: 'तात्या कुलकर्णी (ज्येष्ठ ग्रामस्थ)', hi: 'तात्या कुलकर्णी (ग्राम बुजुर्ग)' },
      x: hub.temple.x + 2,
      z: hub.temple.z + 3,
      patrolRadius: 1.5,
      activity: 'stand',
      sideMissionId: 'side_information',
      greeting: {
        en: '“Blessings upon Swarajya. I know every ancient ridge and secret foot-trail around the temple and fort walls.”',
        mr: '“स्वराज्याला शुभाशीर्वाद. मंदिरापासून किल्ल्याकडे जाणारी प्रत्येक जुनी पाऊलवाट मला ठाऊक आहे.”',
        hi: '“स्वराज्य को आशीर्वाद। मंदिर से दुर्ग तक जाने वाला हर पुराना पहाड़ी मार्ग मुझे ज्ञात है।”',
      },
      completedReply: {
        en: '“You found the hidden Swarajya emblem on the hillside! Keep those mountain paths charted.”',
        mr: '“तुम्ही डोंगरवाटेवरील स्वराज्य चिन्ह शोधले! या पाऊलवाटा नेहमी लक्षात ठेवा.”',
        hi: '“आपने पहाड़ी मार्ग का स्वराज्य प्रतीक खोज लिया! ये गुप्त मार्ग सदा उपयोगी रहेंगे।”',
      },
      choices: [
        {
          id: 'ask_secret_path',
          label: { en: 'Tell me about the hidden paths near this fort.', mr: 'किल्ल्याजवळील गुप्त वाटांची माहिती द्या.', hi: 'इस दुर्ग के पास के गुप्त मार्गों के बारे में बताएँ।' },
          reply: { en: '“Follow the temple ridge trail and collect a hidden Swarajya emblem along the hillside.”', mr: '“मंदिराच्या मागील डोंगरवाटेवरून जा आणि तेथील स्वराज्य चिन्ह मिळवा.”', hi: '“मंदिर के पीछे पहाड़ी मार्ग पर जाएँ और स्वराज्य प्रतीक खोजें।”' },
          startsSideMissionId: 'side_information',
        },
      ],
    },
    {
      id: 'npc_shopkeeper',
      regionId,
      role: 'shopkeeper',
      name: { en: 'Vithoba Shet (Merchant)', mr: 'विठोबा शेट (व्यापारी)', hi: 'विठोबा सेठ (व्यापारी)' },
      x: hub.market.x - 1,
      z: hub.market.z - 1,
      patrolRadius: 1.2,
      activity: 'stand',
      sideMissionId: 'side_protection',
      greeting: {
        en: '“Greetings, Maharaj! Our bazaar trades grain, jaggery, and cloth, but marauders have been spotted lurking on the eastern road.”',
        mr: '“नमस्कार महाराज! बाजारपेठेत धान्य व कापडाचा व्यापार सुरू आहे, पण पूर्वेकडील वाटेवर लुटारूंची चाहूल लागली आहे.”',
        hi: '“प्रणाम महाराज! बाज़ार में अनाज और वस्त्र का व्यापार चल रहा है, पर पूर्वी रास्ते पर लुटेरों की खबर मिली है।”',
      },
      completedReply: {
        en: '“The bazaar is bustling safely thanks to you! Trade flows smoothly to the fort.”',
        mr: '“आपल्या मदतीमुळे बाजारपेठ सुरक्षित झाली असून व्यापार जोमाने सुरू आहे!”',
        hi: '“आपकी सहायता से बाज़ार सुरक्षित है और व्यापार सुचारू रूप से चल रहा है!”',
      },
      choices: [
        {
          id: 'protect_bazaar',
          label: { en: 'I will clear the marauders and protect the village.', mr: 'मी लुटारूंचा बंदोबस्त करून गावाचे रक्षण करतो.', hi: 'मैं लुटेरों को खदेड़कर गाँव की रक्षा करूँगा।' },
          reply: { en: '“May victory be yours! Watch the approaches east and north of the bazaar.”', mr: '“विजयी भव! बाजारपेठेच्या पूर्वेकडील रस्त्यावर सावध रहा.”', hi: '“विजयी भव! बाज़ार के पूर्व और उत्तर मार्ग पर सतर्क रहें।”' },
          startsSideMissionId: 'side_protection',
        },
      ],
    },
    {
      id: 'npc_blacksmith',
      regionId,
      role: 'blacksmith',
      name: { en: 'Bhimrao Lohar (Blacksmith)', mr: 'भीमराव लोहार', hi: 'भीमराव लोहार' },
      x: hub.blacksmith.x,
      z: hub.blacksmith.z - 1,
      patrolRadius: 1.0,
      activity: 'hammer',
      sideMissionId: 'side_development',
      greeting: {
        en: '“Clang of the hammer for Swarajya! I forge ploughshares for farmers and sharp Talwar blades for the Mavalas.”',
        mr: '“स्वराज्यासाठी अखंड काम सुरू आहे! शेतकऱ्यांसाठी नांगर आणि मावळ्यांसाठी धारदार तलवारी घडवत आहे.”',
        hi: '“स्वराज्य के लिए भट्टी धधक रही है! किसानों के हल और मावलाओं की तलवारें तैयार हो रही हैं।”',
      },
      completedReply: {
        en: '“Our forge and village granary stores are fully stocked and verified!”',
        mr: '“लोहारशाळा व गावाची धान्य व्यवस्था आता पूर्ण सज्ज आहे!”',
        hi: '“हमारी लोहारशाला और गाँव की रसद व्यवस्था पूरी तरह सुसज्जित है!”',
      },
      choices: [
        {
          id: 'help_smith',
          label: { en: 'What does the village need for development?', mr: 'गावाच्या विकासासाठी कोणती मदत हवी आहे?', hi: 'गाँव के विकास के लिए किस सहायता की आवश्यकता है?' },
          reply: { en: '“Check the village supply depots and inspect the historical civic board so we can organize iron and grain.”', mr: '“गावातील पुरवठा साठा तपासा आणि व्यवस्था नोंद पहा.”', hi: '“गाँव के आपूर्ति भंडार और सूचना पट्ट की जाँच करें।”' },
          startsSideMissionId: 'side_development',
        },
      ],
    },
    {
      id: 'npc_leader',
      regionId,
      role: 'village_leader',
      name: { en: 'Patil Suryaji (Village Leader)', mr: 'पाटील सूर्याजी (गावप्रमुख)', hi: 'पाटील सूर्याजी (ग्राम प्रमुख)' },
      x: hub.village.x + 2,
      z: hub.village.z + 1,
      patrolRadius: 1.5,
      activity: 'stand',
      greeting: {
        en: '“Salute, Maharaj! As Village Patil, I oversee the revenue registers, cattle sheds, and village watch.”',
        mr: '“मुजरा महाराज! गावचा पाटील म्हणून मी महसूल नोंदी, गोशाळा व गावच्या संरक्षणाची जबाबदारी पाहतो.”',
        hi: '“प्रणाम महाराज! ग्राम पाटील के रूप में मैं राजस्व अभिलेख, गोशाला और ग्राम सुरक्षा की देखरेख करता हूँ।”',
      },
      completedReply: {
        en: '“Your message and development support have strengthened both village and fort!”',
        mr: '“तुमच्या निरोप व मदतीमुळे गाव आणि गड दोन्ही अधिक मजबूत झाले आहेत!”',
        hi: '“आपके संदेश और सहायता से गाँव और दुर्ग दोनों सशक्त हुए हैं!”',
      },
      choices: [
        {
          id: 'deliver_dispatch',
          label: { en: 'Deliver Military Camp Dispatch (if carrying message)', mr: 'छावणीचा तातडीचा निरोप द्या', hi: 'सैन्य शिविर का संदेश सौंपें' },
          reply: { en: '“Received! I will immediately mobilize village carts and provisions for the fort.”', mr: '“निरोप मिळाला! मी तात्काळ गडावर रसद पाठवण्याची व्यवस्था करतो.”', hi: '“संदेश प्राप्त हुआ! मैं तुरंत दुर्ग के लिए रसद रवाना करता हूँ।”' },
          completesSideMissionStep: 'side_message',
        },
        {
          id: 'ask_village_news',
          label: { en: 'What is the news from neighbouring roads?', mr: 'जवळपासच्या मार्गांवर काय स्थिती आहे?', hi: 'आसपास के मार्गों का क्या समाचार है?' },
          reply: { en: '“Use your Location Search & Compass to follow the main road straight toward Torna, Rajgad, Pune, or Raigad.”', mr: '“लोकेशन सर्च व दिशादर्शक बाणाने मुख्य रस्त्याने थेट तोरणा, राजगड, पुणे किंवा रायगडाकडे जा.”', hi: '“लोकेशन सर्च और दिशा तीर की मदद से मुख्य मार्ग से सीधे तोरणा, राजगढ़, पुणे या रायगढ़ की ओर जाएँ।”' },
        },
      ],
    },
    {
      id: 'npc_soldier',
      regionId,
      role: 'maratha_soldier',
      name: { en: 'Havaldar Khanderao (Soldier)', mr: 'हवालदार खंडेराव (सैनिक)', hi: 'हवलदार खंडेराव (सैनिक)' },
      x: hub.camp.x + 2,
      z: hub.camp.z,
      patrolRadius: 3.0,
      activity: 'patrol',
      sideMissionId: 'side_message',
      greeting: {
        en: '“Jai Bhavani! Fort ramparts are manned and patrols are steady, but I need an urgent dispatch carried to Patil Suryaji in the village square.”',
        mr: '“जय भवानी! गडाची तटबंदी सज्ज आहे, पण गावातील पाटलांकडे एक तातडीचा निरोप पोहोचवायचा आहे.”',
        hi: '“जय भवानी! दुर्ग प्राचीर सुरक्षित है, परंतु ग्राम चौपाल में पाटील सूर्याजी तक एक आवश्यक संदेश पहुँचाना है।”',
      },
      completedReply: {
        en: '“Dispatch delivered cleanly! Our patrols along the mountain pass are grateful.”',
        mr: '“निरोप वेळेवर पोहोचला! आमचे गस्त पथक आभारी आहे.”',
        hi: '“संदेश समय पर पहुँच गया! हमारे गश्ती दल आभारी हैं।”',
      },
      choices: [
        {
          id: 'accept_dispatch',
          label: { en: 'Give me the dispatch—I will deliver it to Patil Suryaji.', mr: 'निरोप द्या, मी पाटलांपर्यंत पोहोचवतो.', hi: 'संदेश मुझे दें, मैं पाटील सूर्याजी तक पहुँचाऊँगा।' },
          reply: { en: '“Head east along the camp road into the Village Square and speak with Patil Suryaji.”', mr: '“छावणीच्या रस्त्याने पूर्वेला गावच्या चौकात जा आणि पाटलांना भेटा.”', hi: '“शिविर मार्ग से पूर्व की ओर ग्राम चौपाल में जाकर पाटील से मिलें।”' },
          startsSideMissionId: 'side_message',
        },
        {
          id: 'ask_fort_status',
          label: { en: 'Report on nearby fort conditions.', mr: 'किल्ल्याच्या स्थितीचा अहवाल द्या.', hi: 'निकटवर्ती दुर्ग की स्थिति की रिपोर्ट दें।' },
          reply: { en: '“Stone bastions, water cisterns, and watchtowers are intact. Follow the central north road straight to the Maha Darwaza.”', mr: '“बुरुज, पाण्याची टाकी व टेहळणी बुरुज सुरक्षित आहेत. मध्यवर्ती रस्त्याने थेट महादरवाज्याकडे जा.”', hi: '“बुर्ज, जल कुंड और मीनारें सुरक्षित हैं। मध्य मार्ग से सीधे महाद्वार की ओर जाएँ।”' },
        },
      ],
    },
    {
      id: 'npc_rider',
      regionId,
      role: 'horse_rider',
      name: { en: 'Bargir Yashwant (Horse Rider)', mr: 'बारगीर यशवंत (अश्वस्वार)', hi: 'बारगीर यशवंत (घुड़सवार)' },
      x: hub.stable.x - 2,
      z: hub.stable.z + 2,
      patrolRadius: 3.5,
      activity: 'walk',
      greeting: {
        en: '“The Bhimthadi horses are watered and saddled! You can mount any horse nearby by pressing [E] and follow the roads at full gallop.”',
        mr: '“भीमथडी अश्व सज्ज आहेत! जवळच्या घोड्याजवळ [E] दाबून आपण स्वार होऊ शकता.”',
        hi: '“भीमथड़ी अश्व तैयार हैं! पास के घोड़े के निकट [E] दबाकर आप सवारी कर सकते हैं।”',
      },
      completedReply: {
        en: '“Safe riding across Swarajya’s roads, Maharaj!”',
        mr: '“स्वराज्याच्या वाटेवर सुरक्षित अश्वारोहण असो!”',
        hi: '“स्वराज्य के मार्गों पर सुरक्षित घुड़सवारी करें!”',
      },
      choices: [
        {
          id: 'ask_horse_roads',
          label: { en: 'Which roads are best for riding horses?', mr: 'घोडदौडीसाठी कोणते मार्ग उत्तम आहेत?', hi: 'घुड़सवारी के लिए कौन से मार्ग श्रेष्ठ हैं?' },
          reply: { en: '“All packed village lanes, valley passes, and fort causeways connect across the open world for galloping.”', mr: '“गावातील सर्व प्रमुख रस्ते, खिंडी व गडाचे मार्ग घोडदौडीसाठी खुले आहेत.”', hi: '“सभी मुख्य ग्राम मार्ग, दर्रे और दुर्ग मार्ग घुड़सवारी के लिए खुले हैं।”' },
        },
      ],
    },
    {
      id: 'npc_messenger',
      regionId,
      role: 'messenger',
      name: { en: 'Jasud Govind (Messenger)', mr: 'जासूद गोविंद (हेर व संदेशवाहक)', hi: 'जासूद गोविंद (संदेशवाहक)' },
      x: hub.village.x + 6,
      z: hub.village.z + 4,
      patrolRadius: 3.8,
      activity: 'patrol',
      greeting: {
        en: '“News from the Sahyadri passes: every fort from Shivneri and Pune to Torna, Raigad, Panhala, and Sindhudurg is connected along these roads!”',
        mr: '“सह्याद्रीतील ताजी बातमी: शिवनेरी व पुण्यापासून तोरणा, रायगड, पन्हाळा आणि सिंधुदुर्गपर्यंत सर्व किल्ले या मुख्य वाटेने जोडलेले आहेत!”',
        hi: '“सह्याद्रि दर्रों से समाचार: शिवनेरी और पुणे से लेकर तोरणा, रायगढ़, पन्हाला और सिंधुदुर्ग तक सभी दुर्ग इन मार्गों से जुड़े हैं!”',
      },
      completedReply: {
        en: '“Our courier network watches every road from Pune to Konkan.”',
        mr: '“आमचे जासूद पथक पुण्यापासून कोकणपर्यंत प्रत्येक वाटेवर नजर ठेवून आहे.”',
        hi: '“हमारा संदेशवाहक दल पुणे से कोंकण तक हर मार्ग पर नज़र रखे हुए है।”',
      },
      choices: [
        {
          id: 'ask_news',
          label: { en: 'Any local news for Swarajya?', mr: 'स्वराज्यासाठी काही विशेष बातमी आहे का?', hi: 'स्वराज्य के लिए कोई विशेष समाचार?' },
          reply: { en: '“Villagers near the farms and bazaar requested assistance; press [E] near them if you wish to help.”', mr: '“शेतकरी व व्यापाऱ्यांनी मदतीची विनंती केली आहे; त्यांच्याशी [E] दाबून संवाद साधा.”', hi: '“खेतों और बाज़ार के पास ग्रामीणों ने सहायता माँगी है; उनसे [E] दबाकर बात करें।”' },
        },
      ],
    },
  ];
  return list.map((npc) => ({
    ...npc,
    id: `${regionId}::${npc.id}`,
  }));
}

export function findVillageNpcById(npcId: string): VillageNpcDef | undefined {
  const parts = npcId.split('::');
  const rid = (parts.length === 2 ? parts[0] : 'rajgad') as RegionId;
  return getVillageNpcsForRegion(rid).find((n) => n.id === npcId);
}

export function getDynamicVillageReaction(
  territory: { ownerId: string; taxRate: number; safetyIndex: number; foodSupply: number } | undefined,
  kingdomName: string,
  lang: Language
): string {
  if (!territory) return '';
  if (territory.taxRate >= 24) {
    return lang === 'mr'
      ? `(${kingdomName}: कर ${territory.taxRate}% जास्त असल्यामुळे गावकऱ्यांमध्ये नाराजी आहे.)`
      : lang === 'hi'
      ? `(${kingdomName}: कर ${territory.taxRate}% अधिक होने से ग्रामीणों में चिंता है।)`
      : `(${kingdomName}: Villagers worry about the ${territory.taxRate}% tax rate.)`;
  }
  if (territory.safetyIndex < 65) {
    return lang === 'mr'
      ? `(${kingdomName}: मार्गांवर गस्त वाढवण्याची गरज आहे, सुरक्षा ${territory.safetyIndex}%.)`
      : lang === 'hi'
      ? `(${kingdomName}: मार्गों पर गश्त बढ़ाने की आवश्यकता है, सुरक्षा ${territory.safetyIndex}%।)`
      : `(${kingdomName}: Roads need stronger patrols — safety is ${territory.safetyIndex}%.)`;
  }
  if (territory.foodSupply >= 75 && territory.taxRate <= 16) {
    return lang === 'mr'
      ? `(${kingdomName}: न्याय्य कर ${territory.taxRate}% आणि मुबलक धान्यामुळे गावात आनंद आहे.)`
      : lang === 'hi'
      ? `(${kingdomName}: न्यायसंगत कर ${territory.taxRate}% और पर्याप्त अन्न से गाँव प्रसन्न है।)`
      : `(${kingdomName}: Fair ${territory.taxRate}% tax and ${territory.foodSupply}% food stores keep the village thriving.)`;
  }
  return `(${kingdomName} · Tax ${territory.taxRate}% · Food ${territory.foodSupply}% · Safety ${territory.safetyIndex}%)`;
}


import { Language } from '../types/game';

export interface LibraryEntry {
  id: string;
  category: 'timeline' | 'forts' | 'administration' | 'martial' | 'sources';
  title: Record<Language, string>;
  period: string;
  content: Record<Language, string>;
}

export const HISTORICAL_LIBRARY: LibraryEntry[] = [
  {
    id: 'lib_timeline',
    category: 'timeline',
    period: '1630–1680 CE',
    title: { en: 'Chronology of Chhatrapati Shivaji Maharaj', mr: 'छत्रपती शिवाजी महाराजांचा जीवनपट', hi: 'छत्रपति शिवाजी महाराज का कालक्रम' },
    content: {
      en: '1630: Born at Shivneri Fort (19 Feb). 1645: Raireshwar Swarajya resolve. 1646: Capture of Torna Fort. 1648: Fortification of Rajgad. 1659: Battle of Pratapgad (10 Nov). 1660: Escape from Panhala & Defence of Pawan Khind (13 July). 1663: Night raid on Shaista Khan at Lal Mahal (5 April). 1664: Foundation of Sindhudurg. 1666: Escape from Agra (17 August). 1670: Recapture of Kondhana (Sinhagad) by Tanaji Malusare. 1674: Coronation as Chhatrapati at Raigad (6 June). 1677–78: Dakshin Digvijaya. 1680: Passing at Raigad (3 April).',
      mr: '१६३०: शिवनेरीवर जन्म (१९ फेब्रुवारी). १६४५: रायरेश्वर शपथ. १६४६: तोरणा विजय. १६४८: राजगड बांधणी. १६५९: प्रतापगड रणसंग्राम (१० नोव्हेंबर). १६६०: पन्हाळा सुटका व पावनखिंड (१३ जुलै). १६६३: लाल महाल छापा (५ एप्रिल). १६६४: सिंधुदुर्ग पायाभरणी. १६६६: आग्र्याहून सुटका (१७ ऑगस्ट). १६७०: सिंहगड विजय. १६७४: रायगडावर राज्याभिषेक (६ जून). १६७७-७८: दक्षिण दिग्विजय. १६८०: रायगडावर महानिर्वाण (३ एप्रिल).',
      hi: '1630: शिवनेरी में जन्म (19 फरवरी)। 1645: रायरेश्वर प्रतिज्ञा। 1646: तोरणा विजय। 1648: राजगढ़ निर्माण। 1659: प्रतापगढ़ युद्ध (10 नवंबर)। 1660: पन्हाला पलायन व पावनखिंड (13 जुलाई)। 1663: लाल महल अभियान (5 अप्रैल)। 1664: सिंधुदुर्ग नींव। 1666: आगरा पलायन (17 अगस्त)। 1670: सिंहगढ़ विजय। 1674: रायगढ़ राज्याभिषेक (6 जून)। 1677–78: दक्षिण दिग्विजय। 1680: रायगढ़ में देहावसान (3 अप्रैल)।',
    },
  },
  {
    id: 'lib_forts',
    category: 'forts',
    period: 'Giri, Vana & Jala Durg',
    title: { en: 'Maratha Fort Architecture', mr: 'मराठा दुर्गस्थापत्य शास्त्र', hi: 'मराठा दुर्ग स्थापत्य' },
    content: {
      en: 'Swarajya relied on over 300 hill forts (Giri Durg), forest forts (Vana Durg), and sea forts (Jala Durg). Key defensive features included curved Gomukhi Maha Darwaza entrances (hiding gates from direct battering rams), stepped bastions (Buruj), extended fortified ridges (Machis), rock-cut cisterns (Takis) for year-round water, and a three-officer command structure (Havaldar, Sabnis, Karkhanis) ensuring accountability.',
      mr: 'स्वराज्यात तीनशेहून अधिक गिरीदुर्ग, वनदुर्ग व जलदुर्ग होते. गोमुखी महादरवाजे (शत्रूचा थेट मारा टाळणारे), भक्कम बुरुज, माच्या, कातळात कोरलेली पाण्याची टाकी आणि हवालदार-सबनीस-कारखानीस अशी त्रिस्तरीय गडव्यवस्था ही मराठी दुर्गशास्त्राची वैशिष्ट्ये होती.',
      hi: 'स्वराज्य में 300 से अधिक गिरि, वन और जलदुर्ग थे। गोमुखी महाद्वार, सुदृढ़ बुर्ज, माचियाँ, चट्टानों में खुदे जल कुंड और हवलदार-सबनीस-कारखानीस की तीन-स्तरीय कमान व्यवस्था इसकी प्रमुख विशेषताएँ थीं।',
    },
  },
  {
    id: 'lib_admin',
    category: 'administration',
    period: 'Ashtapradhan Mandal',
    title: { en: 'Ashtapradhan Governance & Welfare', mr: 'अष्टप्रधान मंडळ व रयत कल्याण', hi: 'अष्टप्रधान शासन एवं जनकल्याण' },
    content: {
      en: 'Rather than arbitrary rule, Shivaji Maharaj instituted the Ashtapradhan council of eight ministers, paid officials regular salaries instead of hereditary fiefs (Jagirs), standardized land measurement using the Kathi system, guaranteed safety of women and places of worship during campaigns, and promoted Marathi and Sanskrit administrative terminology through the Rajavyavaharakosha.',
      mr: 'जहागीरदारीऐवजी पगारी अधिकारी, अष्टप्रधान मंडळ, काठीने जमिनीची अचूक मोजणी, युद्धकाळात स्त्रिया व सर्व धर्मांच्या प्रार्थनास्थळांचे संरक्षण आणि राज्यव्यवहारकोशाद्वारे मराठी प्रशासकीय भाषा हे स्वराज्य कारभाराचे आधारस्तंभ होते.',
      hi: 'जागीर प्रथा के स्थान पर वेतनभोगी अधिकारी, अष्टप्रधान परिषद, काठी द्वारा भूमि माप, अभियानों में महिलाओं व सभी धर्मस्थलों की सुरक्षा तथा राज्यव्यवहारकोश द्वारा मराठी प्रशासनिक शब्दावली स्वराज्य के स्तंभ थे।',
    },
  },
  {
    id: 'lib_martial',
    category: 'martial',
    period: 'Mardani Khel & Cavalry',
    title: { en: 'Arms, Cavalry & Naval Craft', mr: 'शस्त्रे, घोडदळ व आरमार', hi: 'शस्त्र, घुड़सवार और नौसेना' },
    content: {
      en: 'Maratha forces combined agile infantry (Mavalas) skilled in Mardani Khel, Talwar, Bhala (spear), Dandpatta (gauntlet sword), and Dhal (hide shield) with swift Bhimthadi cavalry (Bargirs and Shiledars). Along the Konkan coast, indigenous Gurab and Galbat vessels operated out of fortified island bases such as Sindhudurg and Vijaydurg.',
      mr: 'मर्दानी खेळ, तलवार, भाला, दांडपट्टा व ढाल वापरणारे चपळ मावळे, वेगवान भीमथडी घोडदळ (बारगीर व शिलेदार) आणि कोकण किनाऱ्यावर गुराब व गलबत जहाजांनी सज्ज आरमार ही स्वराज्याची त्रिविध शक्ती होती.',
      hi: 'मर्दानी खेल, तलवार, भाला, दांडपट्टा व ढाल में निपुण मावला पैदल सेना, तीव्र भीमथड़ी घुड़सवार (बारगीर व शिलेदार) और गुराब-गलबत युद्धपोतों से युक्त नौसेना स्वराज्य की त्रि-आयामी शक्ति थी।',
    },
  },
  {
    id: 'lib_sources',
    category: 'sources',
    period: 'Historiography',
    title: { en: 'Reliable Historical Sources & Disclaimer', mr: 'विश्वसनीय ऐतिहासिक संदर्भ व स्पष्टीकरण', hi: 'विश्वसनीय ऐतिहासिक स्रोत एवं स्पष्टीकरण' },
    content: {
      en: 'Historical timelines, fort descriptions, and administrative institutions in this game draw on primary and scholarly sources including the Sabhasad Bakhar (1694), Jedhe Shakavali, Ajnapatra (Ramachandrapant Amatya), Shivabharata (Paramananda), and modern historians including Jadunath Sarkar, G.S. Sardesai, Tryambak Shankar Shejwalkar, and Setu Madhavrao Pagadi. Interactive NPC conversations are clearly labelled as dramatized game dialogue, and custom character outfits outside Shivaji Maharaj’s historical default are marked as creative customization.',
      mr: 'या खेळातील ऐतिहासिक घटना व संदर्भ सभासद बखर (१६९४), जेधे शकावली, आज्ञापत्र, शिवभारत आणि जदुनाथ सरकार, गो. स. सरदेसाई, त्र्यं. शं. शेजवलकर व सेतुमाधवराव पगडी यांच्या संशोधनावर आधारित आहेत. खेळातील संवाद हे नाट्यमय सादरीकरण म्हणून स्पष्टपणे नमूद केले आहेत.',
      hi: 'इस खेल की ऐतिहासिक घटनाएँ सभासद बखर (1694), जेधे शकावली, आज्ञापत्र, शिवभारत तथा जदुनाथ सरकार, जी.एस. सरदेसाई व सेतुमाधवराव पगड़ी जैसे इतिहासकारों के शोध पर आधारित हैं। संवादों को स्पष्ट रूप से नाटकीय प्रस्तुति के रूप में चिह्नित किया गया है।',
    },
  },
];

import { DISTRICT_COORDINATES } from "./coastCoordinates.ts";

export interface CoastalDistrict {
  id: string;
  name: string;
  localName: string;
  regionId: string;
  languages: readonly string[];
  aliases: readonly string[];
  searchAliases: readonly string[];
  coordinates: readonly [latitude: number, longitude: number];
  lgdCode?: string;
}

export interface CoastalRegion {
  id: string;
  name: string;
  localName: string;
  feedSlug: string;
  languages: readonly string[];
  aliases: readonly string[];
  districts: readonly CoastalDistrict[];
}

export const DEFAULT_DISTRICT_ID = "visakhapatnam";

// Help readers find the district for a known locality without treating a notice
// for that locality as an alert for the entire district.
const SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = {
  nicobar: ["Car Nicobar", "Great Nicobar", "Campbell Bay"],
  "north-and-middle-andaman": ["Diglipur", "Mayabunder", "Rangat"],
  "south-andaman": ["Sri Vijaya Puram", "Port Blair", "Swaraj Dweep", "Havelock Island", "Shaheed Dweep", "Neil Island"],
  konaseema: ["Amalapuram", "Antarvedi"],
  kakinada: ["Uppada"],
  krishna: ["Machilipatnam"],
  prakasam: ["Ongole", "Kothapatnam"],
  tirupati: ["Pulicat", "Sriharikota", "Sullurupeta"],
  "west-godavari": ["Narasapuram", "Bhimavaram"],
  "north-goa": ["Panaji", "Panjim", "Mapusa", "Calangute", "Candolim", "Anjuna"],
  "south-goa": ["Margao", "Madgaon", "Vasco da Gama", "Colva"],
  kushavati: ["Canacona", "Palolem", "Agonda"],
  "devbhumi-dwarka": ["Dwarka", "Okha", "Bet Dwarka"],
  "gir-somnath": ["Somnath", "Veraval"],
  kachchh: ["Kandla", "Mandvi", "Mundra", "Bhuj"],
  "dakshina-kannada": ["Mangaluru", "Mangalore"],
  udupi: ["Malpe", "Kundapura"],
  "uttara-kannada": ["Karwar", "Bhatkal", "Gokarna", "Kumta"],
  ernakulam: ["Kochi", "Cochin", "Fort Kochi", "കൊച്ചി"],
  thiruvananthapuram: ["Kovalam", "Varkala", "Vizhinjam"],
  lakshadweep: ["Kavaratti", "Agatti", "Amini", "Andrott", "Androth", "Bitra", "Chetlat", "Kadmat", "Kalpeni", "Kiltan", "Minicoy"],
  raigad: ["Alibag", "Alibaug", "Murud"],
  sindhudurg: ["Malvan", "Vengurla"],
  balasore: ["Chandipur"],
  ganjam: ["Gopalpur", "Berhampur", "Brahmapur"],
  jagatsinghpur: ["Paradip", "Paradeep"],
  kendrapara: ["Bhitarkanika"],
  puri: ["Konark"],
  karaikal: ["Karaikal Port"],
  mahe: ["Mahe Enclave"],
  yanam: ["Yanam Enclave"],
  chengalpattu: ["Mamallapuram", "Mahabalipuram", "Kovalam"],
  mayiladuthurai: ["Poompuhar", "Tharangambadi", "Tranquebar"],
  nagapattinam: ["Velankanni", "Vedaranyam"],
  ramanathapuram: ["Rameswaram", "Rameshwaram", "Pamban", "Dhanushkodi"],
  "north-24-parganas": ["Sundarbans", "Hasnabad"],
  "purba-medinipur": ["Digha", "Mandarmani", "Haldia", "Shankarpur"],
  "south-24-parganas": ["Sundarbans", "Sagar Island", "Gangasagar"],
};

type DistrictEntry = readonly [
  id: keyof typeof DISTRICT_COORDINATES,
  name: string,
  localName: string,
  lgdCode: string | null,
  aliases?: readonly string[],
  languages?: readonly string[],
];

function region(
  id: string,
  name: string,
  localName: string,
  feedSlug: string,
  languages: readonly string[],
  aliases: readonly string[],
  entries: readonly DistrictEntry[],
): CoastalRegion {
  return {
    id, name, localName, feedSlug, languages, aliases,
    districts: entries.map(([districtId, districtName, districtLocalName, lgdCode, districtAliases = [], districtLanguages = languages]) => ({
      id: districtId,
      name: districtName,
      localName: districtLocalName,
      regionId: id,
      languages: districtLanguages,
      aliases: districtAliases,
      searchAliases: SEARCH_ALIASES[districtId] ?? [],
      coordinates: DISTRICT_COORDINATES[districtId],
      ...(lgdCode ? { lgdCode } : {}),
    })),
  };
}

// Coverage follows public coastal district lists and Coastal Zone Management Plans.
// District codes come from the Ministry of Panchayati Raj's Local Government Directory.
// https://data.gov.in/resource/local-government-directory-lgd-districts
export const COASTAL_REGIONS: readonly CoastalRegion[] = [
  region("andaman-and-nicobar-islands", "Andaman and Nicobar Islands", "अंडमान और निकोबार द्वीपसमूह", "andaman", ["hi", "bn", "ta", "te"], ["Andaman and Nicobar", "A and N Islands", "A&N", "अंडमान और निकोबार द्वीप समूह"], [
    ["nicobar", "Nicobar", "निकोबार", "603", ["Nicobars", "Nicobar Islands"]],
    ["north-and-middle-andaman", "North and Middle Andaman", "उत्तर और मध्य अंडमान", "632", ["North Middle Andaman"]],
    ["south-andaman", "South Andaman", "दक्षिण अंडमान", "602", ["South Andamans"]],
  ]),
  // https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2247541&lang=2&reg=48
  region("andhra-pradesh", "Andhra Pradesh", "ఆంధ్ర ప్రదేశ్", "andhra", ["te"], ["ఆంధ్రప్రదేశ్"], [
    ["anakapalli", "Anakapalli", "అనకాపల్లి", "744", ["Anakapalle"]],
    ["bapatla", "Bapatla", "బాపట్ల", "750"],
    ["konaseema", "Dr. B.R. Ambedkar Konaseema", "డా. బి.ఆర్. అంబేద్కర్ కోనసీమ", "747", ["Konaseema", "Dr BR Ambedkar Konaseema", "Ambedkar Konaseema", "కోనసీమ"]],
    ["kakinada", "Kakinada", "కాకినాడ", "746"],
    ["krishna", "Krishna", "కృష్ణా", "510", ["కృష్ణ"]],
    ["prakasam", "Prakasam", "ప్రకాశం", "517"],
    ["nellore", "Sri Potti Sriramulu Nellore", "శ్రీ పొట్టి శ్రీరాములు నెల్లూరు", "515", ["Nellore", "SPSR Nellore", "S.P.S.R. Nellore", "S P S R Nellore", "నెల్లూరు"]],
    ["srikakulam", "Srikakulam", "శ్రీకాకుళం", "519"],
    ["tirupati", "Tirupati", "తిరుపతి", "752"],
    ["visakhapatnam", "Visakhapatnam", "విశాఖపట్నం", "520", ["Visakhapatanam", "Vishakhapatnam", "Vizag", "విశాఖపట్టణం"]],
    ["vizianagaram", "Vizianagaram", "విజయనగరం", "521"],
    ["west-godavari", "West Godavari", "పశ్చిమ గోదావరి", "523"],
  ]),
  // https://ddd.gov.in/coastal-zone-management-authority/
  region("dadra-and-nagar-haveli-and-daman-and-diu", "Dadra and Nagar Haveli and Daman and Diu", "દાદરા અને નગર હવેલી અને દમણ અને દીવ", "dadra", ["gu", "hi"], ["Dadra and Nagar Haveli Daman and Diu", "Dadra Nagar Haveli and Daman Diu", "Dadra Nagar Haveli Daman Diu", "Daman and Diu", "Daman Diu", "દમણ અને દીવ"], [
    ["daman", "Daman", "દમણ", "463", ["Damao", "दमन"]],
    ["diu", "Diu", "દીવ", "464", ["दियू", "दीव"]],
  ]),
  // https://www.goa.gov.in/know-goa/districts-of-goa/
  region("goa", "Goa", "गोंय", "goa", ["kok", "mr"], ["गोवा"], [
    ["kushavati", "Kushavati", "कुशावती", "793"],
    ["north-goa", "North Goa", "उत्तर गोंय", "551", ["उत्तर गोवा"]],
    ["south-goa", "South Goa", "दक्षिण गोंय", "552", ["दक्षिण गोवा"]],
  ]),
  // https://moef.gov.in/uploads/2019/07/Minutes_37thMeetingNCZMA.pdf
  region("gujarat", "Gujarat", "ગુજરાત", "gujarat", ["gu"], [], [
    ["ahmedabad", "Ahmedabad", "અમદાવાદ", "438", ["Ahmadabad"]],
    ["amreli", "Amreli", "અમરેલી", "439"],
    ["anand", "Anand", "આણંદ", "440"],
    ["bharuch", "Bharuch", "ભરૂચ", "442", ["Baruch", "Broach"]],
    ["bhavnagar", "Bhavnagar", "ભાવનગર", "443"],
    ["devbhumi-dwarka", "Devbhumi Dwarka", "દેવભૂમિ દ્વારકા", "674", ["Devbhoomi Dwarka", "Devbhumi Dwaraka", "Dev Bhoomi Dwarka"]],
    ["gir-somnath", "Gir Somnath", "ગીર સોમનાથ", "675"],
    ["jamnagar", "Jamnagar", "જામનગર", "447"],
    ["junagadh", "Junagadh", "જૂનાગઢ", "448", ["Junagarh"]],
    ["kachchh", "Kachchh", "કચ્છ", "449", ["Kutch", "Kachch", "Kachh", "Kachchh (Kutch)"]],
    ["morbi", "Morbi", "મોરબી", "673", ["Morvi"]],
    ["navsari", "Navsari", "નવસારી", "453"],
    ["porbandar", "Porbandar", "પોરબંદર", "456", ["Porbunder"]],
    ["surat", "Surat", "સુરત", "459"],
    ["vadodara", "Vadodara", "વડોદરા", "461", ["Baroda"]],
    ["valsad", "Valsad", "વલસાડ", "462", ["Bulsar"]],
  ]),
  // https://sujala3lri.karnataka.gov.in/MenuItem.aspx?type=kglance
  region("karnataka", "Karnataka", "ಕರ್ನಾಟಕ", "karnataka", ["kn"], [], [
    ["dakshina-kannada", "Dakshina Kannada", "ದಕ್ಷಿಣ ಕನ್ನಡ", "534", ["Dakshin Kannada", "South Kannada", "South Canara"]],
    ["udupi", "Udupi", "ಉಡುಪಿ", "549"],
    ["uttara-kannada", "Uttara Kannada", "ಉತ್ತರ ಕನ್ನಡ", "550", ["Uttar Kannada", "North Kannada", "North Canara", "Uttara Kanara"]],
  ]),
  // https://envt.kerala.gov.in/wp-content/uploads/2025/02/SoP-CRZ-NOTIFICATION-2019-DOECC.pdf
  region("kerala", "Kerala", "കേരളം", "kerala", ["ml"], ["കേരള"], [
    ["alappuzha", "Alappuzha", "ആലപ്പുഴ", "554", ["Alleppey"]],
    ["ernakulam", "Ernakulam", "എറണാകുളം", "555"],
    ["kannur", "Kannur", "കണ്ണൂർ", "557", ["Cannanore"]],
    ["kasaragod", "Kasaragod", "കാസർഗോഡ്", "558", ["Kasargod", "Kasaragode", "കാസർകോട്"]],
    ["kollam", "Kollam", "കൊല്ലം", "559", ["Quilon"]],
    ["kottayam", "Kottayam", "കോട്ടയം", "560"],
    ["kozhikode", "Kozhikode", "കോഴിക്കോട്", "561", ["Calicut", "Kozhikkode"]],
    ["malappuram", "Malappuram", "മലപ്പുറം", "562", ["Malapuram"]],
    ["thiruvananthapuram", "Thiruvananthapuram", "തിരുവനന്തപുരം", "565", ["Trivandrum"]],
    ["thrissur", "Thrissur", "തൃശ്ശൂർ", "566", ["Trichur", "തൃശൂർ"]],
  ]),
  // https://lakshadweep.gov.in/about-lakshadweep/administrative-setup/
  region("lakshadweep", "Lakshadweep", "ലക്ഷദ്വീപ്", "lakshadweep", ["ml"], ["Lakshadweep Islands"], [
    ["lakshadweep", "Lakshadweep", "ലക്ഷദ്വീപ്", "553", ["Lakshadweep Islands", "Lakshadweep District"]],
  ]),
  // https://mczma.gov.in/czmp
  region("maharashtra", "Maharashtra", "महाराष्ट्र", "maharashtra", ["mr"], [], [
    ["mumbai-city", "Mumbai City", "मुंबई शहर", "482", ["Mumbai", "Bombay", "मुंबई"]],
    ["mumbai-suburban", "Mumbai Suburban", "मुंबई उपनगर", "483", ["Mumbai Suburbs", "Mumbai Suburban District"]],
    ["palghar", "Palghar", "पालघर", "665"],
    ["raigad", "Raigad", "रायगड", "491"],
    ["ratnagiri", "Ratnagiri", "रत्नागिरी", "492"],
    ["sindhudurg", "Sindhudurg", "सिंधुदुर्ग", "495"],
    ["thane", "Thane", "ठाणे", "497", ["Thana"]],
  ]),
  // https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2247541&lang=2&reg=48
  region("odisha", "Odisha", "ଓଡ଼ିଶା", "odisha", ["or"], ["Orissa", "ଓଡିଶା"], [
    ["balasore", "Balasore", "ବାଲେଶ୍ୱର", "346", ["Baleshwar", "Balaswar", "Baleswar", "ବାଲେଶ୍ଵର"]],
    ["bhadrak", "Bhadrak", "ଭଦ୍ରକ", "348"],
    ["ganjam", "Ganjam", "ଗଞ୍ଜାମ", "354"],
    ["jagatsinghpur", "Jagatsinghpur", "ଜଗତସିଂହପୁର", "355", ["Jagatsinghapur", "Jagatsingpur"]],
    ["kendrapara", "Kendrapara", "କେନ୍ଦ୍ରାପଡ଼ା", "360", ["Kendrapada", "କେନ୍ଦ୍ରାପଡା"]],
    ["puri", "Puri", "ପୁରୀ", "369"],
  ]),
  // Mahe and Yanam are outlying administration units of Puducherry district.
  // https://www.py.gov.in/districts
  region("puducherry", "Puducherry", "புதுச்சேரி", "puducherry", ["ta", "ml", "te"], ["Pondicherry", "Puducherry UT", "Pondicherry UT"], [
    ["karaikal", "Karaikal", "காரைக்கால்", "598", ["Karikal"], ["ta"]],
    ["mahe", "Mahe", "മാഹി", null, ["Mahé", "Mayyazhi", "മയ്യഴി"], ["ml"]],
    ["puducherry", "Puducherry", "புதுச்சேரி", "600", ["Pondicherry", "Puducherry Region"], ["ta"]],
    ["yanam", "Yanam", "యానాం", null, ["Yanaon"], ["te"]],
  ]),
  // https://tnsczma.tn.gov.in/faq.php
  region("tamil-nadu", "Tamil Nadu", "தமிழ்நாடு", "tamil", ["ta"], ["Tamilnadu", "தமிழ் நாடு"], [
    ["chengalpattu", "Chengalpattu", "செங்கல்பட்டு", "730", ["Chengalpet", "Chengalpat", "Chingleput"]],
    ["chennai", "Chennai", "சென்னை", "568", ["Madras"]],
    ["cuddalore", "Cuddalore", "கடலூர்", "570"],
    ["kanyakumari", "Kanyakumari", "கன்னியாகுமரி", "575", ["Kanniyakumari", "Kanniya Kumari"]],
    ["mayiladuthurai", "Mayiladuthurai", "மயிலாடுதுறை", "735"],
    ["nagapattinam", "Nagapattinam", "நாகப்பட்டினம்", "579", ["Nagappattinam", "Negapatam"]],
    ["pudukkottai", "Pudukkottai", "புதுக்கோட்டை", "582", ["Pudukottai"]],
    ["ramanathapuram", "Ramanathapuram", "இராமநாதபுரம்", "583", ["Ramnad", "ராமநாதபுரம்"]],
    ["thanjavur", "Thanjavur", "தஞ்சாவூர்", "586", ["Tanjore", "Tanjavur"]],
    ["thoothukudi", "Thoothukudi", "தூத்துக்குடி", "594", ["Thoothukkudi", "Tuticorin", "Thuthukudi", "Toothukudi"]],
    ["tirunelveli", "Tirunelveli", "திருநெல்வேலி", "592", ["Tinnevelly"]],
    ["tiruvallur", "Tiruvallur", "திருவள்ளூர்", "589", ["Thiruvallur"]],
    ["tiruvarur", "Tiruvarur", "திருவாரூர்", "590", ["Thiruvarur"]],
    ["villupuram", "Villupuram", "விழுப்புரம்", "596", ["Viluppuram", "Vizhuppuram"]],
  ]),
  // https://bhuvan-app1.nrsc.gov.in/coastal_home/coastal.php
  region("west-bengal", "West Bengal", "পশ্চিমবঙ্গ", "west", ["bn"], ["পশ্চিম বঙ্গ"], [
    ["north-24-parganas", "North 24 Parganas", "উত্তর ২৪ পরগনা", "303", ["North 24 Pargana", "North 24 Praganas", "24 Parganas North", "উত্তর 24 পরগনা"]],
    ["purba-medinipur", "Purba Medinipur", "পূর্ব মেদিনীপুর", "317", ["East Medinipur", "East Midnapore", "East Midnapur", "Purba Midnapore"]],
    ["south-24-parganas", "South 24 Parganas", "দক্ষিণ ২৪ পরগনা", "304", ["South 24 Pargana", "South 24 Praganas", "24 Parganas South", "দক্ষিণ 24 পরগনা"]],
  ]),
];

export const COASTAL_DISTRICTS: readonly CoastalDistrict[] = COASTAL_REGIONS.flatMap((entry) => entry.districts);

export function getCoastalDistrict(id: string): CoastalDistrict | undefined {
  return COASTAL_DISTRICTS.find((district) => district.id === id);
}

export function getCoastalRegion(id: string): CoastalRegion | undefined {
  return COASTAL_REGIONS.find((entry) => entry.id === id);
}

function normalizeName(value: string): string {
  return value.normalize("NFKC").toLowerCase()
    .replace(/[\u200c\u200d]/gu, "")
    .replace(/&/gu, " and ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

const districtSuffix = / (?:districts?|जिला|ज़िला|जिल्हा|জেলা|ଜିଲ୍ଲା|જિલ્લો|ಜಿಲ್ಲೆ|ജില്ല|மாவட்டம்|జిల్లా)$/u;

function names(place: CoastalRegion | CoastalDistrict): string[] {
  return [place.name, place.localName, ...place.aliases].map(normalizeName);
}

function districtNameInList(clause: string, districtNames: readonly string[]): boolean {
  const tokens = clause.split(" and ");
  // Names such as North and Middle Andaman also contain the list separator.
  const maxParts = Math.max(...districtNames.map((name) => name.split(" and ").length));
  for (let start = 0; start < tokens.length; start++) {
    const end = Math.min(tokens.length, start + maxParts);
    for (let stop = start + 1; stop <= end; stop++) {
      const candidate = tokens.slice(start, stop).join(" and ");
      if (districtNames.includes(candidate) || districtNames.includes(candidate.replace(districtSuffix, ""))) return true;
    }
  }
  return false;
}

/** Match an exact district label or an explicit region-wide area description. */
export function matchesCoastalDistrict(areaDescription: string, district: CoastalDistrict): boolean {
  const entry = getCoastalRegion(district.regionId);
  if (!entry) return false;
  const regionNames = names(entry);
  const districtNames = names(district);
  const description = normalizeName(areaDescription);
  const wholeRegion = description.match(/^(?:(?:the )?(?:entire|whole) |all (?:the )?(?:coastal )?districts (?:of|in) |coastal districts (?:of|in) |state of |union territory of )(.+)$/u);
  if (wholeRegion && regionNames.includes(wholeRegion[1])) return true;
  // The same short name can denote the Puducherry region or the entire UT.
  if (regionNames.includes(description)) {
    const districtAlsoNamed = entry.districts.some((item) => names(item).includes(description));
    return !districtAlsoNamed || districtNames.includes(description);
  }

  // Regional qualifiers describe the preceding district list, not every district in the region.
  const ofRegion = areaDescription.match(/\bdistricts?\s+(?:of|in)\s+([^,;\/]+)$/iu);
  let locality = areaDescription;
  if (ofRegion) {
    if (!regionNames.includes(normalizeName(ofRegion[1]))) return false;
    locality = locality.slice(0, ofRegion.index);
  }
  const clauses = locality.split(/[,;\/\n]+/u).filter((part) => part.trim());
  const qualifier = normalizeName(clauses.at(-1) ?? "");
  if (clauses.length > 1 && regionNames.includes(qualifier)) clauses.pop();
  else if (clauses.length > 1 && COASTAL_REGIONS.some((other) => names(other).includes(qualifier))) return false;
  return clauses.some((clause) => {
    const parentheses = clause.match(/\(([^()]*)\)\s*\.?$/u);
    if (parentheses && regionNames.includes(normalizeName(parentheses[1]))) clause = clause.slice(0, parentheses.index);
    return districtNameInList(normalizeName(clause), districtNames);
  });
}

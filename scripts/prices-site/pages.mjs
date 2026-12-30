import { markets } from './storefronts.mjs';
// Fuel price pages for the Octane Almanac website: one page per town and city ("Fuel prices in Perth today"),
// one per region and an index, all made from the same official prices the app shows.
//
// This file is pure: it takes the feed (meta.json and one station list per region) and returns the
// pages as text. build.mjs reads the feed from out/site and writes the files. Nothing here fetches
// anything, so it can never slow down or break the price feed.
//
// Rules it follows:
// - Every page carries the source's credit, licence and update time (meta.licences), as each licence asks.
// - A region whose licence forbids republishing (reuse "no-republish", Queensland) gets no pages.
// - Prices are shown exactly as reported; anything older than STALE_DAYS is left out.
// - Pages are written in the language people search in: English, Spanish, French or Portuguese.

// The site's own domain since 13 November 2026 (GitHub Pages sends the old tjcraw6589.github.io/pumpwise/
// addresses here with a permanent redirect, so old links, the app's feed address and Search Console keep working).
import { STATS_STYLE, STATS_WORDS, statsDay, statsPage, withToday } from './stats.mjs';

export const SITE_BASE = 'https://pumpwiseapp.com';
// Google AdSense publisher ID (ca-pub-...), empty until Tyler's AdSense account exists. When set, every page
// except Tasmania's loads Google's ad script and the site root gets ads.txt. Tasmania stays ad free because its
// government has published no reuse licence (data-licences.html), so its prices are never shown beside adverts.
export const ADSENSE_CLIENT = 'ca-pub-6653441997013817';
const NO_ADS = new Set(['tas']);
export const BASE = `${SITE_BASE}/prices`;
// The support address shown on the home page and in its structured data. Change it here only.
const SUPPORT_EMAIL = 'pumpwiseapp@gmail.com';
const APP_STORE = 'https://apps.apple.com/app/id6828174153';
const STALE_DAYS = 10;
const MIN_STATIONS = 3;
const TOP = 10;
const MAX_FUELS = 4;
const FILL_LITRES = 50;

const AU_FUELS = {
  regular: 'Unleaded 91', e10: 'E10', premium: 'Premium 95', super: 'Premium 98', diesel: 'Diesel',
  'premium-diesel': 'Premium diesel', lpg: 'LPG', e85: 'E85', b20: 'B20',
};

/**
 * What each region needs to be written properly. `app` is true only where the Octane Almanac version in the
 * App Store covers the region. The default is 1.3. Only add verified storefronts.
 * `pc` is how many leading postcode digits tell two towns of the same name apart.
 */
export const REGIONS = {
  wa: {
    slug: 'western-australia', name: 'Western Australia', lang: 'en', locale: 'en-AU', tz: 'Australia/Perth', zone: 'perth', money: 'cents', app: true,
    fuels: ['regular', 'diesel', 'premium', 'super', 'premium-diesel', 'lpg'], labels: AU_FUELS, fixedDaily: true,
    cities: [
      ['Perth', -31.9523, 115.8613, 30], ['Fremantle', -32.0569, 115.7439, 8], ['Joondalup', -31.7448, 115.7661, 8],
      ['Mandurah', -32.5269, 115.7217, 12], ['Bunbury', -33.3271, 115.6414, 12], ['Geraldton', -28.7774, 114.6149, 12],
      ['Albany', -35.0269, 117.8837, 12], ['Kalgoorlie', -30.7489, 121.4658, 12], ['Broome', -17.9614, 122.2359, 12],
    ],
  },
  nsw: {
    slug: 'new-south-wales', name: 'New South Wales and the ACT', lang: 'en', locale: 'en-AU', tz: 'Australia/Sydney', zone: 'sydney', money: 'cents', app: true,
    fuels: ['regular', 'e10', 'diesel', 'premium', 'super', 'premium-diesel', 'lpg'], labels: AU_FUELS,
    cities: [
      ['Sydney', -33.8688, 151.2093, 30], ['Parramatta', -33.815, 151.0011, 8], ['Newcastle', -32.9283, 151.7817, 15],
      ['Wollongong', -34.4278, 150.8931, 15], ['Central Coast', -33.425, 151.342, 18], ['Canberra', -35.2809, 149.13, 20],
    ],
  },
  tas: {
    slug: 'tasmania', name: 'Tasmania', lang: 'en', locale: 'en-AU', tz: 'Australia/Hobart', zone: 'hobart', money: 'cents', app: true,
    fuels: ['regular', 'diesel', 'premium', 'super', 'premium-diesel', 'e10'], labels: AU_FUELS,
    cities: [['Hobart', -42.8821, 147.3272, 15], ['Launceston', -41.4332, 147.1441, 12]],
  },
  es: {
    slug: 'spain', name: 'España', lang: 'es', locale: 'es-ES', tz: 'Europe/Madrid', zone: 'madrid', money: 'euro', app: true, pc: 2,
    fuels: ['regular', 'diesel', 'super', 'premium-diesel', 'lpg'],
    labels: { regular: 'Gasolina 95', e10: 'Gasolina 95 E10', premium: 'Gasolina 95 Premium', super: 'Gasolina 98', diesel: 'Gasóleo A (diésel)', 'premium-diesel': 'Gasóleo Premium', lpg: 'GLP', e85: 'E85', hvo: 'Diésel renovable (HVO)' },
    cities: [],
  },
  fr: {
    slug: 'france', name: 'France', lang: 'fr', locale: 'fr-FR', tz: 'Europe/Paris', zone: 'paris', money: 'euro', app: true, pc: 2,
    fuels: ['regular', 'diesel', 'super', 'e85', 'premium', 'lpg'],
    labels: { regular: 'SP95 E10', premium: 'SP95', super: 'SP98', diesel: 'Gazole', e85: 'E85', lpg: 'GPL' },
    cities: [],
  },
  mx: {
    slug: 'mexico', name: 'México', lang: 'es', locale: 'es-MX', tz: 'America/Mexico_City', zone: 'mexico', money: 'peso', app: true, current: true,
    fuels: ['regular', 'premium', 'diesel'],
    labels: { regular: 'Gasolina regular (Magna)', premium: 'Gasolina Premium', diesel: 'Diésel' },
    cities: [
      ['Ciudad de México', 19.4326, -99.1332, 25], ['Guadalajara', 20.6597, -103.3496, 20], ['Monterrey', 25.6866, -100.3161, 20],
      ['Puebla', 19.0414, -98.2063, 15], ['Tijuana', 32.5149, -117.0382, 15], ['León', 21.1219, -101.6826, 15],
      ['Ciudad Juárez', 31.6904, -106.4245, 15], ['Querétaro', 20.5888, -100.3899, 15], ['Mérida', 20.9674, -89.5926, 15],
      ['Cancún', 21.1619, -86.8515, 15], ['Toluca', 19.2826, -99.6557, 15], ['Chihuahua', 28.6353, -106.0889, 15],
      ['Aguascalientes', 21.8853, -102.2916, 15], ['San Luis Potosí', 22.1565, -100.9855, 15], ['Hermosillo', 29.0729, -110.9559, 15],
      ['Saltillo', 25.4232, -101.0053, 15], ['Mexicali', 32.6245, -115.4523, 15], ['Culiacán', 24.8091, -107.394, 15],
      ['Morelia', 19.706, -101.195, 15], ['Torreón', 25.5428, -103.4068, 15], ['Veracruz', 19.1738, -96.1342, 15],
      ['Acapulco', 16.8531, -99.8237, 15], ['Villahermosa', 17.9892, -92.9475, 15], ['Tuxtla Gutiérrez', 16.7516, -93.1029, 15],
      ['Oaxaca', 17.0732, -96.7266, 12], ['Durango', 24.0277, -104.6532, 12], ['Tampico', 22.2331, -97.8611, 15],
      ['Mazatlán', 23.2494, -106.4111, 12], ['Cuernavaca', 18.9242, -99.2216, 12], ['Pachuca', 20.1011, -98.7591, 12],
      ['Celaya', 20.5235, -100.8157, 12], ['Irapuato', 20.6787, -101.3545, 12], ['Reynosa', 26.0508, -98.2979, 15],
      ['Matamoros', 25.869, -97.5027, 12], ['Ensenada', 31.8667, -116.5964, 12], ['Xalapa', 19.5438, -96.9102, 12],
      ['Tepic', 21.5042, -104.8946, 12], ['La Paz', 24.1426, -110.3128, 12], ['Campeche', 19.8301, -90.5349, 12],
      ['Colima', 19.2452, -103.7241, 12], ['Zacatecas', 22.7709, -102.5832, 12], ['Puerto Vallarta', 20.6534, -105.2253, 12],
      ['Nuevo Laredo', 27.4779, -99.5496, 12], ['Los Mochis', 25.7904, -108.9859, 12], ['Playa del Carmen', 20.6296, -87.0739, 12],
    ],
  },
  pt: {
    slug: 'portugal', name: 'Portugal', lang: 'pt', locale: 'pt-PT', tz: 'Europe/Lisbon', zone: 'lisbon', money: 'euro', app: true, pc: 1,
    fuels: ['regular', 'diesel', 'premium-diesel', 'super', 'premium', 'lpg'],
    labels: { regular: 'Gasolina simples 95', premium: 'Gasolina especial 95', super: 'Gasolina 98', diesel: 'Gasóleo simples', 'premium-diesel': 'Gasóleo especial', lpg: 'GPL Auto' },
    cities: [],
  },
  si: {
    slug: 'slovenia', name: 'Slovenia', lang: 'en', locale: 'en-GB', country: 'SI', tz: 'Europe/Ljubljana', zone: 'ljubljana', money: 'euro', app: true, current: true, capped: true,
    fuels: ['regular', 'diesel', 'super', 'premium-diesel', 'lpg', 'hvo'],
    labels: { regular: 'Bencin 95', super: 'Bencin 100', diesel: 'Dizel', 'premium-diesel': 'Dizel premium', lpg: 'Avtoplin (LPG)', hvo: 'HVO' },
    cities: [],
  },
  hr: {
    slug: 'croatia', name: 'Croatia', lang: 'en', locale: 'en-GB', country: 'HR', plain: true, tz: 'Europe/Zagreb', zone: 'zagreb', money: 'euro', app: true, current: true, capped: true,
    fuels: ['regular', 'diesel', 'premium', 'super', 'premium-diesel', 'lpg'],
    labels: { regular: 'Eurosuper 95', premium: 'Eurosuper 95 premium', super: 'Eurosuper 100', diesel: 'Eurodizel', 'premium-diesel': 'Eurodizel premium', lpg: 'Autoplin (LPG)' },
    cities: [],
  },
  // Denmark and Iceland: the fuel companies' own published prices, not government data (`company`).
  uk: {
    slug: 'united-kingdom', name: 'United Kingdom', lang: 'en', locale: 'en-GB', country: 'GB', company: true, tz: 'Europe/London', zone: 'london', money: 'pence', app: false,
    fuels: ['regular', 'diesel', 'premium', 'premium-diesel'],
    labels: { regular: 'Unleaded (E10)', premium: 'Super unleaded (E5)', diesel: 'Diesel', 'premium-diesel': 'Premium diesel' },
    cities: [],
  },
  dk: {
    slug: 'denmark', name: 'Denmark', lang: 'en', locale: 'en-GB', country: 'DK', company: true, tz: 'Europe/Copenhagen', zone: 'copenhagen', money: 'dkk', app: true, pc: 1,
    fuels: ['regular', 'diesel', 'super', 'premium-diesel', 'premium', 'hvo'],
    labels: { regular: 'Blyfri 95 (E10)', premium: 'Blyfri 95 E5', super: 'Oktan 98/100', diesel: 'Diesel', 'premium-diesel': 'Diesel premium', hvo: 'HVO100' },
    cities: [],
  },
  qc: {
    slug: 'quebec', name: 'Québec', lang: 'fr', locale: 'fr-CA', country: 'CA', tz: 'America/Toronto', zone: 'montreal', money: 'cadc', app: false, current: true, sourceNote: 'qcNote',
    fuels: ['regular', 'premium', 'diesel'],
    labels: { regular: 'Ordinaire', premium: 'Super', diesel: 'Diesel' },
    cities: [],
  },
  it: {
    slug: 'italy', name: 'Italia', lang: 'en', locale: 'it-IT', country: 'IT', tz: 'Europe/Rome', zone: 'rome', money: 'euro', app: false, pc: 2, sourceNote: 'itNote',
    fuels: ['regular', 'diesel', 'super', 'premium-diesel', 'lpg'],
    labels: { regular: 'Benzina', diesel: 'Gasolio', super: 'Benzina speciale (98/100)', 'premium-diesel': 'Gasolio speciale', lpg: 'GPL', hvo: 'HVO' },
    cities: [],
  },
  lt: {
    slug: 'lithuania', name: 'Lithuania', lang: 'en', locale: 'lt-LT', country: 'LT', tz: 'Europe/Vilnius', zone: 'vilnius', money: 'euro', app: false, sourceNote: 'ltNote',
    fuels: ['regular', 'diesel', 'lpg'],
    labels: { regular: '95 benzinas', diesel: 'Dyzelinas', lpg: 'Dujos (SND)' },
    cities: [],
  },
  tw: {
    slug: 'taiwan', name: 'Taiwan', lang: 'en', locale: 'en-GB', country: 'TW', company: true, tz: 'Asia/Taipei', zone: 'taipei', money: 'twd', app: false, current: true,
    fuels: ['premium', 'regular', 'super', 'diesel'],
    labels: { premium: '95 無鉛 (Unleaded 95)', regular: '92 無鉛 (Unleaded 92)', super: '98 無鉛 (Unleaded 98)', diesel: '超級柴油 (Diesel)' },
    cities: [],
  },
  is: {
    slug: 'iceland', name: 'Iceland', lang: 'en', locale: 'en-GB', country: 'IS', company: true, tz: 'Atlantic/Reykjavik', zone: 'reykjavik', money: 'isk', app: true, current: true,
    fuels: ['regular', 'diesel'],
    labels: { regular: 'Bensín 95', diesel: 'Dísil' },
    cities: [],
  },
};

/** Page titles and descriptions: always in the page's own language, for search engines. */
const T = {
  en: {
    title: (p) => `Fuel prices in ${p} today: cheapest petrol and diesel | Octane Almanac`,
    desc: (f, price, p, s, n) => `${f} from ${price} today in ${p} (${s}). Compare ${n} stations with official prices, updated through the day.`,
    regionTitle: (r) => `Fuel prices in ${r} today by town and city | Octane Almanac`,
    regionDesc: (r, n, k) => `Official fuel prices from ${n} stations in ${r}: today's cheapest petrol and diesel in ${k} towns and cities.`,
    indexTitle: 'Petrol and diesel prices today by town and city | Octane Almanac',
    indexDesc: (n) => `Today's cheapest petrol and diesel from ${n} stations, using official and fuel company prices. Pick a country and a town.`,
    rootTitle: 'Octane Almanac | Compare petrol and diesel prices near you',
    tmrTitle: (city, r) => `Fuel prices tomorrow in ${city} and ${r}: cheapest stations | Octane Almanac`,
    tmrDesc: (city, r, n) => `Tomorrow's fixed fuel prices for ${n} stations in ${r}, from FuelWatch at 2:30pm: the cheapest unleaded and diesel in ${city} and every suburb.`,
    rootDesc: (k) => `Today's cheapest petrol and diesel near you, from official and fuel company prices in ${k} countries and states. Free, no sign up. Plus the Octane Almanac iPhone app.`,
  },
  es: {
    title: (p) => `Precio de la gasolina hoy en ${p}: gasolineras más baratas | Octane Almanac`,
    desc: (f, price, p, s, n) => `${f} desde ${price} hoy en ${p} (${s}). Compara ${n} gasolineras con precios oficiales, actualizados durante el día.`,
    regionTitle: (r) => `Precio de la gasolina hoy en ${r} por municipio | Octane Almanac`,
    regionDesc: (r, n, k) => `Precios oficiales de ${n} gasolineras de ${r}: la gasolina y el diésel más baratos hoy en ${k} municipios y ciudades.`,
  },
  fr: {
    title: (p) => `Prix des carburants à ${p} aujourd'hui : stations les moins chères | Octane Almanac`,
    desc: (f, price, p, s, n) => `${f} à partir de ${price} aujourd'hui à ${p} (${s}). Comparez ${n} stations avec les prix officiels, mis à jour toute la journée.`,
    regionTitle: (r) => `Prix des carburants aujourd'hui en ${r} par commune | Octane Almanac`,
    regionDesc: (r, n, k) => `Prix officiels de ${n} stations en ${r} : l'essence et le gazole les moins chers aujourd'hui dans ${k} communes.`,
  },
  pt: {
    title: (p) => `Preços dos combustíveis em ${p} hoje: postos mais baratos | Octane Almanac`,
    desc: (f, price, p, s, n) => `${f} desde ${price} hoje em ${p} (${s}). Compare ${n} postos com preços oficiais, atualizados ao longo do dia.`,
    regionTitle: (r) => `Preços dos combustíveis hoje em ${r} por localidade | Octane Almanac`,
    regionDesc: (r, n, k) => `Preços oficiais de ${n} postos em ${r}: a gasolina e o gasóleo mais baratos hoje em ${k} localidades.`,
  },
};

/** For Denmark and Iceland, where the prices are the fuel companies' own and not a government's. */
const T_COMPANY = {
  desc: (f, price, p, s, n) => `${f} from ${price} today in ${p} (${s}). Compare ${n} stations with the prices the fuel companies publish, collected through the day.`,
  regionDesc: (r, n, k) => `Fuel prices from ${n} stations in ${r}, as published by the fuel companies themselves: today's cheapest petrol and diesel in ${k} towns and cities.`,
};

/** For a source whose terms say nothing may suggest the prices are official (Croatia): the same texts without that word. */
const T_PLAIN = {
  desc: (f, price, p, s, n) => `${f} from ${price} today in ${p} (${s}). Compare ${n} stations with the prices they report to the Ministry, collected through the day.`,
  regionDesc: (r, n, k) => `Fuel prices from ${n} stations in ${r}, as reported to the Ministry of Economy: today's cheapest petrol and diesel in ${k} towns and cities.`,
};

/**
 * Everything a visitor reads on a page, in every language the site speaks. The page is written in its
 * own language (Spanish for Madrid) for search engines; site.js then switches these texts to the
 * visitor's browser language, or to the one picked in the header (Tyler, 12 Nov 2026: someone in Lisbon
 * who only reads English must be able to use the Lisbon page). {name} marks a value filled in per page;
 * a value written { k: key } is itself one of these texts (a region name, a time zone), so it switches too.
 */
export const LANGS = { en: 'English', es: 'Español', fr: 'Français', pt: 'Português' };
export const U = {
  en: {
    searchFailed: 'The list of places could not be loaded. Check your connection and try again.',
    loadFailed: 'Prices could not be loaded. Check your connection and try again.',
    mxPlaces: 'Municipality names and boundaries: INEGI, Marco Geoestadístico 2024, simplified by Octane Almanac.',
    siPlaces: 'Town names from postcodes: GeoNames (geonames.org), CC BY 4.0.',
    home: 'Fuel prices', find: 'Find a town', language: 'Language', stations: 'stations', nStations: '{n} stations',
    skip: 'Skip to content',
    h1: 'Fuel prices in {p} today', lead: 'The cheapest {f} in {p} today is {price} at {s}.',
    countSell: '{n} stations, {k} sell {f}',
    saving: 'The average across {n} stations is {avg}, so the cheapest saves about {save} on a 50 litre fill.',
    leftOut: 'Members only stations and prices that look wrong are left out of the cheapest price and the average.',
    cheapest: 'Cheapest', average: 'Average', avgIs: 'Average {v}', reported: 'Reported', perLitre: 'per litre',
    membersOnly: 'Members only', permitNeeded: 'Entry permit needed', checkPrice: 'Check price',
    nearby: 'Nearby places', allIn: 'All places in {r}',
    compareFill: 'Lowest cost for 50 litres of {f}', compareNote: 'Based on the lowest public price in each area. Travel costs are extra.',
    delayed: 'Update delayed. Prices may have changed.', lastPrices: 'Last reported fuel prices in {p}',
    matchedOnly: 'Only stations matched to the ministry register are shown',
    updated: 'Updated', source: 'Source', licence: 'Licence',
    updatedAt: 'Updated {d} at {t}, {z} time', updatedToday: 'Updated today at {t}, {z} time',
    updatedLocal: 'Updated {d} at {t}, your time', updatedLocalToday: 'Updated today at {t}, your time', updatedUtc: 'Updated {d} at {t} UTC',
    z_perth: 'Perth', z_sydney: 'Sydney', z_hobart: 'Hobart', z_madrid: 'Madrid', z_paris: 'Paris', z_lisbon: 'Lisbon', z_mexico: 'Mexico City', z_ljubljana: 'Ljubljana', z_zagreb: 'Zagreb', z_london: 'London', z_copenhagen: 'Copenhagen', z_rome: 'Rome', z_vilnius: 'Vilnius', z_montreal: 'Montreal', z_taipei: 'Taipei', z_reykjavik: 'Reykjavík',
    rn_wa: 'Western Australia', rn_nsw: 'New South Wales and the ACT', rn_tas: 'Tasmania', rn_es: 'Spain', rn_fr: 'France', rn_mx: 'Mexico', rn_pt: 'Portugal', rn_si: 'Slovenia', rn_hr: 'Croatia', rn_uk: 'United Kingdom', rn_dk: 'Denmark', rn_it: 'Italy', rn_lt: 'Lithuania', rn_qc: 'Quebec', rn_tw: 'Taiwan', rn_is: 'Iceland',
    disclaimer: 'Prices are the ones stations report to the official service. The price at the pump is what you pay.',
    reuse: 'The price tables on this page may be reused under the same licence.',
    regionH1: 'Fuel prices in {r} today', regionLead: '{n} stations, {k} towns and cities. Pick a place to see its cheapest stations.',
    cheapPlaces: 'Cheapest places today', from: 'from', legend: 'Each place shows its number of stations, then its cheapest price.',
    indexH1: 'Find the cheapest fuel today', indexLead: "Look up a town or postcode to compare prices at {n} stations across {k} regions. Each page shows who reported the prices and when.",
    outage: "Prices are temporarily unavailable in {r}. We will show them again when the source resumes.",
    app: 'Octane Almanac for iPhone shows the cheapest station near you and whether it is worth the drive.', appLink: 'Get Octane Almanac on the App Store',
    appHome: "Find nearby stations and compare the cost of a detour on your iPhone.", appHomeLink: 'See Octane Almanac on the App Store',
    companyNote: 'These are the prices the fuel companies publish themselves, not government data.', ukOnly: 'Only retailers that still publish their own prices are shown (Asda, Esso, SGN, JET and a few others), so not every station appears.', ltNote: 'Data source: Lithuanian Energy Agency (LEA), https://degalukainos.ena.lt/. The original fuel price data is provided by fuel station operators, who report by 10:00 each working day. Octane Almanac is independent and is not an LEA service.', itNote: 'Source: Ministero delle Imprese e del Made in Italy, Osservaprezzi carburanti (open data, IODL 2.0). The Ministry publishes the prices once a day, as in force at 8:00. Where a station has a self service price, that is the one shown.', qcSrc: 'Source: Régie essence Québec, Régie de l’énergie', ltSrc: 'Data source: Lithuanian Energy Agency (LEA)', qcNote: 'Source: Régie essence Québec, Régie de l’énergie. Prices are shown as stations reported them, unchanged. Octane Almanac is independent and has no mandate from the Régie.', twOnly: 'Only stations that CPC runs itself are shown, each at CPC’s list price, which usually changes on Mondays. Franchised CPC stations and other companies are not shown.', dkOnly: 'OK, Shell, Circle K, INGO, Q8 and F24 stations are shown; other brands are not yet.', disclaimerCompany: 'Prices are the ones each fuel company publishes for its stations. The price at the pump is what you pay.', capNote: 'Most stations here charge the same for standard petrol and diesel, because the government sets the highest price each week. Premium fuels and motorway stations set their own prices.',
    fixed: 'In Western Australia every station fixes its price for 24 hours from 6am.',
    tomorrowH: 'Tomorrow in {p}',
    tomorrowUp: '{f}: average {avg} tomorrow, up {d} on today. Cheapest tomorrow: {min} at {s}.',
    tomorrowDown: '{f}: average {avg} tomorrow, down {d} on today. Cheapest tomorrow: {min} at {s}.',
    tomorrowSame: '{f}: average {avg} tomorrow, the same as today. Cheapest tomorrow: {min} at {s}.',
    tmrH1: "Fuel prices tomorrow in {r}", tmrLead: "Prices for {d}. Stations tell FuelWatch by 2pm and must sell at that price for 24 hours from 6am, so these are the prices you will pay tomorrow.", tmrNotYet: "Tomorrow's prices come out at 2:30pm Perth time. Until then, this page shows today's prices.", tmrPlaces: "Cheapest places tomorrow", tmrLink: "Tomorrow's prices in {r}", tmrToday: "today {v}",
    searchLabel: 'Search for a town, postcode or address', searchPh: 'Town, postcode or address', noMatch: 'No town or postcode with that name. Press Go to look it up as an address.', go: 'Go',
    nearPlace: '{a}, near {p}', nearOnly: 'Near {p}', covAll: 'Every station in the source’s list is shown', covPart: 'Not every station is shown: some brands are missing', covPlaced: 'Nearly every station is shown: a few could not be placed on the map yet', chkMin: 'Octane Almanac checks these prices every {n} minutes', chkHour: 'Octane Almanac checks these prices every hour', chkHours: 'Octane Almanac checks these prices every {n} hours',
    bestNow: 'Cheapest right now', bestTie: 'Lowest price, the same at {n} stations', leadTie: 'The lowest price for {f} in {p} today is {price}, at {n} stations.', directions: 'Directions', directionsTo: 'Directions to {s}', mapsPick: 'Open directions in', mapsChange: 'Maps app', mapsApple: 'Apple Maps', mapsNote: 'We will remember your choice. Change it any time with Maps app at the bottom of the page.', mapsCancel: 'Cancel',
    cheapestFuel: 'Cheapest price of each fuel', fuelPick: 'Fuel',
    showAll: 'Show all {n} stations', capped: 'Showing the {k} cheapest.', aToZ: 'All places A to Z', jump: 'Jump to a letter',
    licences: 'Data licences', privacy: 'Privacy', popular: 'Popular places', regions: 'Countries and states', perLitreAvg: 'average, per litre',
    placesCount: '{k} places', trust1: 'Official and company published prices', trust2: 'Updated through the day', trust3: 'Free to use, no sign up',
    nearBtn: 'Show stations near me', nearH: 'Closest stations to you', finding: 'Finding your location', loading: 'Loading prices near you',
    denied: 'Location is off for this page. Allow it in your browser settings, or search for a town instead.',
    failed: 'Your location could not be found. Search for a town instead.', none: 'No stations with prices within 120 km of you.',
    nearPrivacy: 'Your location stays in your browser. It is only used to pick which prices to load.', cheapestHere: 'Cheapest of these',
    sortBy: 'Sort by', sortNear: 'Nearest', sortCheap: 'Cheapest',
    radiusH: 'Search area', withinOf: 'Within {d} of {p}', youWord: 'you',
    noneIn: 'No stations with prices within {d} of {p}. Try a bigger search area.', addrLooking: 'Looking up that address',
    addrNone: 'That address was not found. Try a town or postcode.', osmCredit: 'Address search by OpenStreetMap',
    notFoundH: 'Page not found', notFoundLead: 'This page does not exist or has moved. Search for a town, or pick a country or state.',
    // Home page at the domain root (13 Nov 2026)
    rootH1: "Where’s fuel cheapest today?",
    bestNowNote: "Lowest price per litre in each city. Tap one to see every station.",
    appH: "Octane Almanac for iPhone",
    appLead: "Open the app and see the nearest station and the cheapest one around you. Directions take one tap.",
    appB1: "In Western Australia, check tomorrow’s prices from 2:30 pm Perth time.",
    appB2: "Shows if a cheaper station is worth the drive, counting the fuel you use to get there.",
    appB3: "Free with a small banner ad. No account required.",
    appWhere: "The app covers {a} for now. This website covers all {k} countries and states.",
    appBoardH: "Cheapest {f} in {p}",
    today: "Today",
    tomorrow: "Tomorrow",
    appBoardNote: "Western Australian stations fix their price for 24 hours from 6am and publish tomorrow's price by 2:30pm.",
    seeAll: "See every station in {p}",
    supportH: "Help and support",
    supportLead: "Questions, ideas or a problem with the app or this website? Send an email.",
    independent: "Octane Almanac is independent. It is not linked to any government, station or fuel brand.",
    sourcesLink: "Where the prices come from",
    faqH: "Common questions",
    faq1q: "Where does Octane Almanac work?",
    faq1a: "The website covers {r}. The iPhone app covers {a} for now.",
    faq2q: "A price looks wrong. What can I do?",
    faq2a: "Check the price at the pump before filling up. Each page lists its data source. If a station in Western Australia charges a different price, contact FuelWatch.",
    faq2link: "Contact FuelWatch",
    faq3q: "Does Octane Almanac track me?",
    faq3a: "No account is required. Octane Almanac uses your location on your device to find nearby stations. The app has a small banner ad. Google ads on the website may use cookies.",
    faq3link: "Read the privacy policy",
    faq4q: "Why is my country or state missing?",
    faq4a: "Octane Almanac adds a place when its government publishes station prices that anyone may use for free. If you know of one, send an email.",
    appShort: "iPhone app",
    support: "Support",
    terms: "Terms",
  },
  es: {
    searchFailed: 'No se pudo cargar la lista de lugares. Comprueba la conexión y vuelve a intentarlo.',
    loadFailed: 'No se pudieron cargar los precios. Comprueba la conexión y vuelve a intentarlo.',
    mxPlaces: 'Nombres y límites de los municipios: INEGI, Marco Geoestadístico 2024, simplificados por Octane Almanac.',
    siPlaces: 'Nombres de localidades por código postal: GeoNames (geonames.org), CC BY 4.0.',
    home: 'Precios de carburantes', find: 'Buscar un lugar', language: 'Idioma', stations: 'gasolineras', nStations: '{n} gasolineras',
    skip: 'Saltar al contenido',
    h1: 'Precio de la gasolina y el diésel hoy en {p}', lead: 'Hoy en {p} el precio más bajo de {f} es {price}, en {s}.',
    countSell: '{n} gasolineras, {k} venden {f}',
    saving: 'La media de {n} gasolineras es {avg}: llenar 50 litros al precio más bajo ahorra unos {save}.',
    leftOut: 'Las gasolineras solo para socios y los precios que parecen erróneos no cuentan para el precio más bajo ni para la media.',
    cheapest: 'Más barato', average: 'Media', avgIs: 'Media {v}', reported: 'Comunicado', perLitre: 'por litro',
    membersOnly: 'Solo socios', permitNeeded: 'Requiere permiso de acceso', checkPrice: 'Comprueba el precio',
    nearby: 'Lugares cercanos', allIn: 'Todos los lugares de {r}',
    compareFill: 'Coste mínimo de 50 litros de {f}', compareNote: 'Se usa el precio público más bajo de cada zona. El desplazamiento no está incluido.',
    delayed: 'Actualización pendiente. Los precios pueden haber cambiado.', lastPrices: 'Últimos precios de carburantes registrados en {p}',
    matchedOnly: 'Solo se muestran las gasolineras identificadas en el registro del ministerio',
    updated: 'Actualizado', source: 'Fuente', licence: 'Licencia',
    updatedAt: 'Actualizado el {d} a las {t}, hora de {z}', updatedToday: 'Actualizado hoy a las {t}, hora de {z}',
    updatedLocal: 'Actualizado el {d} a las {t}, hora local', updatedLocalToday: 'Actualizado hoy a las {t}, hora local', updatedUtc: 'Actualizado el {d} a las {t} UTC',
    z_perth: 'Perth', z_sydney: 'Sídney', z_hobart: 'Hobart', z_madrid: 'Madrid', z_paris: 'París', z_lisbon: 'Lisboa', z_mexico: 'Ciudad de México', z_ljubljana: 'Liubliana', z_zagreb: 'Zagreb', z_london: 'Londres', z_copenhagen: 'Copenhague', z_rome: 'Roma', z_vilnius: 'Vilna', z_montreal: 'Montreal', z_taipei: 'Taipéi', z_reykjavik: 'Reikiavik',
    rn_wa: 'Australia Occidental', rn_nsw: 'Nueva Gales del Sur y el ACT', rn_tas: 'Tasmania', rn_es: 'España', rn_fr: 'Francia', rn_mx: 'México', rn_pt: 'Portugal', rn_si: 'Eslovenia', rn_hr: 'Croacia', rn_uk: 'Reino Unido', rn_dk: 'Dinamarca', rn_it: 'Italia', rn_lt: 'Lituania', rn_qc: 'Quebec', rn_tw: 'Taiwán', rn_is: 'Islandia',
    disclaimer: 'Los precios son los que las estaciones comunican al servicio oficial. El precio válido es el del surtidor.',
    reuse: 'Las tablas de precios de esta página pueden reutilizarse con la misma licencia.',
    regionH1: 'Precio de la gasolina y el diésel hoy en {r}', regionLead: '{n} gasolineras, {k} municipios y ciudades. Elige un lugar para ver sus gasolineras más baratas.',
    cheapPlaces: 'Lugares más baratos hoy', from: 'desde', legend: 'Cada lugar muestra su número de gasolineras y su precio más bajo.',
    indexH1: 'Encuentra el combustible más barato hoy', indexLead: "Compara los precios de {n} gasolineras en {k} regiones. Los datos proceden de organismos públicos y compañías de carburantes. Consulta la fuente y la hora de actualización en cada página local.",
    outage: "Los precios de {r} no están disponibles temporalmente. Volverán a aparecer cuando se recupere la fuente.",
    app: 'Octane Almanac para iPhone muestra la gasolinera más barata cerca de ti y si merece la pena el viaje.', appLink: 'Descarga Octane Almanac en el App Store',
    appHome: "Busca gasolineras cercanas y calcula si el desvío merece la pena en tu iPhone.", appHomeLink: 'Ver Octane Almanac en el App Store',
    companyNote: 'Son los precios que publican las propias compañías de carburantes, no datos del Gobierno.', ukOnly: 'Solo aparecen las cadenas que siguen publicando sus propios precios (Asda, Esso, SGN, JET y algunas más), así que no están todas las gasolineras.', ltNote: 'Fuente de los datos: Lithuanian Energy Agency (LEA), https://degalukainos.ena.lt/. Los precios originales los facilitan los operadores de las gasolineras, que los comunican antes de las 10:00 de cada día laborable. Octane Almanac es independiente y no es un servicio de la LEA.', itNote: 'Fuente: Ministero delle Imprese e del Made in Italy, Osservaprezzi carburanti (datos abiertos, IODL 2.0). El Ministerio publica los precios una vez al día, vigentes a las 8:00. Cuando una gasolinera tiene precio de autoservicio, se muestra ese.', qcSrc: 'Fuente: Régie essence Québec, Régie de l’énergie', ltSrc: 'Fuente de los datos: Lithuanian Energy Agency (LEA)', qcNote: 'Fuente: Régie essence Québec, Régie de l’énergie. Los precios se muestran tal como los comunican las gasolineras, sin cambios. Octane Almanac es independiente y no tiene ningún mandato de la Régie.', twOnly: 'Solo aparecen las gasolineras que gestiona la propia CPC, cada una con el precio de lista de CPC, que suele cambiar los lunes. No aparecen las franquiciadas de CPC ni las de otras compañías.', dkOnly: 'Aparecen las gasolineras de OK, Shell, Circle K, INGO, Q8 y F24; otras marcas todavía no.', disclaimerCompany: 'Los precios son los que cada compañía publica para sus estaciones. El precio válido es el del surtidor.', capNote: 'Aquí la mayoría de las gasolineras cobran lo mismo por la gasolina y el diésel normales, porque el gobierno fija el precio máximo cada semana. Los carburantes premium y las estaciones de autopista fijan sus propios precios.',
    fixed: 'En Australia Occidental cada gasolinera fija su precio durante 24 horas desde las 6 de la mañana.',
    tomorrowH: 'Mañana en {p}',
    tomorrowUp: '{f}: media de {avg} mañana, {d} más que hoy. Lo más barato mañana: {min} en {s}.',
    tomorrowDown: '{f}: media de {avg} mañana, {d} menos que hoy. Lo más barato mañana: {min} en {s}.',
    tomorrowSame: '{f}: media de {avg} mañana, igual que hoy. Lo más barato mañana: {min} en {s}.',
    tmrH1: "Precios del combustible mañana en {r}", tmrLead: "Precios para el {d}. Las gasolineras los comunican a FuelWatch antes de las 14:00 y deben mantenerlos 24 horas desde las 6:00, así que son los precios que pagarás mañana.", tmrNotYet: "Los precios de mañana se publican a las 14:30, hora de Perth. Hasta entonces, esta página muestra los de hoy.", tmrPlaces: "Los lugares más baratos mañana", tmrLink: "Precios de mañana en {r}", tmrToday: "hoy {v}",
    searchLabel: 'Buscar un municipio, código postal o dirección', searchPh: 'Lugar, código postal o dirección', noMatch: 'Ningún lugar ni código postal con ese nombre. Pulsa Ir para buscarlo como dirección.', go: 'Ir',
    nearPlace: '{a}, cerca de {p}', nearOnly: 'Cerca de {p}', covAll: 'Aparecen todas las gasolineras de la lista de la fuente', covPart: 'No aparecen todas las gasolineras: faltan algunas marcas', covPlaced: 'Aparecen casi todas las gasolineras: algunas aún no se han podido situar en el mapa', chkMin: 'Octane Almanac comprueba estos precios cada {n} minutos', chkHour: 'Octane Almanac comprueba estos precios cada hora', chkHours: 'Octane Almanac comprueba estos precios cada {n} horas',
    bestNow: 'Lo más barato ahora', bestTie: 'El precio más bajo, igual en {n} gasolineras', leadTie: 'Hoy en {p} el precio más bajo de {f} es {price}, en {n} gasolineras.', directions: 'Cómo llegar', directionsTo: 'Cómo llegar a {s}', mapsPick: 'Abrir la ruta en', mapsChange: 'App de mapas', mapsApple: 'Apple Maps', mapsNote: 'Recordaremos tu elección. Cámbiala cuando quieras con App de mapas, al final de la página.', mapsCancel: 'Cancelar',
    cheapestFuel: 'Precio más bajo de cada combustible', fuelPick: 'Combustible',
    showAll: 'Ver las {n} gasolineras', capped: 'Se muestran las {k} más baratas.', aToZ: 'Todos los lugares de la A a la Z', jump: 'Ir a una letra',
    licences: 'Licencias de datos', privacy: 'Privacidad', popular: 'Lugares populares', regions: 'Países y estados', perLitreAvg: 'media, por litro',
    placesCount: '{k} lugares', trust1: 'Precios oficiales y de las compañías', trust2: 'Actualizados durante el día', trust3: 'Gratis, sin registro',
    nearBtn: 'Ver gasolineras cerca de mí', nearH: 'Las gasolineras más cercanas', finding: 'Buscando tu ubicación', loading: 'Cargando precios cerca de ti',
    denied: 'La ubicación está desactivada para esta página. Actívala en los ajustes del navegador o busca un lugar.',
    failed: 'No se pudo encontrar tu ubicación. Busca un lugar.', none: 'No hay gasolineras con precios a menos de 120 km.',
    nearPrivacy: 'Tu ubicación no sale de tu navegador. Solo se usa para elegir qué precios cargar.', cheapestHere: 'La más barata de estas',
    sortBy: 'Ordenar por', sortNear: 'Más cerca', sortCheap: 'Más barato',
    radiusH: 'Zona de búsqueda', withinOf: 'A menos de {d} de {p}', youWord: 'ti',
    noneIn: 'No hay gasolineras con precios a menos de {d} de {p}. Prueba una zona más grande.', addrLooking: 'Buscando esa dirección',
    addrNone: 'No se encontró esa dirección. Prueba con un lugar o un código postal.', osmCredit: 'Búsqueda de direcciones de OpenStreetMap',
    notFoundH: 'Página no encontrada', notFoundLead: 'Esta página no existe o ha cambiado de dirección. Busca un lugar o elige un país o estado.',
    // Home page at the domain root (13 Nov 2026)
    rootH1: "Encuentra el combustible más barato cerca de ti",
    bestNowNote: "Precio más bajo por litro en cada ciudad. Toca una para ver todas sus gasolineras.",
    appH: "Octane Almanac para iPhone",
    appLead: "Abre la app y verás la gasolinera más cercana y la más barata a tu alrededor. Cómo llegar, con un toque.",
    appB1: "En Australia Occidental, consulta los precios de mañana desde las 14:30, hora de Perth.",
    appB2: "Te dice si merece la pena ir a una gasolinera más barata, contando el combustible del trayecto.",
    appB3: "Gratis con un pequeño anuncio. No necesitas cuenta.",
    appWhere: "Por ahora la app cubre {a}. Esta web cubre los {k} países y estados.",
    appBoardH: "Precio más bajo de {f} en {p}",
    today: "Hoy",
    tomorrow: "Mañana",
    appBoardNote: "En Australia Occidental cada gasolinera fija su precio durante 24 horas desde las 6 de la mañana y publica el de mañana antes de las 14:30.",
    seeAll: "Ver todas las gasolineras de {p}",
    supportH: "Ayuda y soporte",
    supportLead: "¿Preguntas, ideas o un problema con la app o con esta web? Escribe un correo.",
    independent: "Octane Almanac es independiente. No tiene relación con ningún gobierno, gasolinera ni marca de combustible.",
    sourcesLink: "De dónde salen los precios",
    faqH: "Preguntas frecuentes",
    faq1q: "¿Dónde funciona Octane Almanac?",
    faq1a: "La web cubre {r}. Por ahora, la app para iPhone cubre {a}.",
    faq2q: "Un precio parece incorrecto. ¿Qué hago?",
    faq2a: "Comprueba el precio en el surtidor antes de repostar. Cada página indica su fuente. Si una gasolinera de Australia Occidental cobra un precio distinto, contacta con FuelWatch.",
    faq2link: "Contactar con FuelWatch",
    faq3q: "¿Octane Almanac me rastrea?",
    faq3a: "No necesitas cuenta. Octane Almanac usa tu ubicación en tu dispositivo para buscar gasolineras cercanas. La app muestra un pequeño anuncio. Los anuncios de Google en la web pueden usar cookies.",
    faq3link: "Leer la política de privacidad",
    faq4q: "¿Por qué no está mi país o estado?",
    faq4a: "Octane Almanac añade un lugar cuando su gobierno publica los precios de las gasolineras para que cualquiera los use gratis. Si conoces alguno, escribe un correo.",
    appShort: "App para iPhone",
    support: "Ayuda",
    terms: "Condiciones",
  },
  fr: {
    searchFailed: 'La liste des communes n’a pas pu être chargée. Vérifiez votre connexion et réessayez.',
    loadFailed: 'Les prix n’ont pas pu être chargés. Vérifiez votre connexion et réessayez.',
    mxPlaces: 'Noms et limites des municipalités : INEGI, Marco Geoestadístico 2024, simplifiés par Octane Almanac.',
    siPlaces: 'Noms des localités d’après les codes postaux : GeoNames (geonames.org), CC BY 4.0.',
    home: 'Prix des carburants', find: 'Trouver une commune', language: 'Langue', stations: 'stations', nStations: '{n} stations',
    skip: 'Aller au contenu',
    h1: "Prix des carburants à {p} aujourd'hui", lead: "Aujourd'hui à {p}, le prix le plus bas ({f}) est de {price} : {s}.",
    countSell: '{n} stations, dont {k} vendent du {f}',
    saving: 'La moyenne de {n} stations est de {avg} : un plein de 50 litres au prix le plus bas économise environ {save}.',
    leftOut: 'Les stations réservées aux adhérents et les prix qui semblent erronés ne comptent ni pour le prix le plus bas ni pour la moyenne.',
    cheapest: 'Le moins cher', average: 'Moyenne', avgIs: 'Moyenne {v}', reported: 'Déclaré', perLitre: 'le litre',
    membersOnly: 'Réservé aux adhérents', permitNeeded: 'Permis d’accès requis', checkPrice: 'Prix à vérifier',
    nearby: 'À proximité', allIn: 'Toutes les communes : {r}',
    compareFill: 'Prix minimum pour 50 litres de {f}', compareNote: 'Calculé au prix public le plus bas de chaque zone. Trajet non compris.',
    delayed: 'Mise à jour retardée. Les prix ont pu changer.', lastPrices: 'Derniers prix des carburants relevés à {p}',
    matchedOnly: 'Seules les stations identifiées dans le registre du ministère sont affichées',
    updated: 'Mis à jour', source: 'Source', licence: 'Licence',
    updatedAt: 'Mis à jour le {d} à {t}, heure de {z}', updatedToday: 'Mis à jour aujourd’hui à {t}, heure de {z}',
    updatedLocal: 'Mis à jour le {d} à {t}, heure locale', updatedLocalToday: 'Mis à jour aujourd’hui à {t}, heure locale', updatedUtc: 'Mis à jour le {d} à {t} UTC',
    z_perth: 'Perth', z_sydney: 'Sydney', z_hobart: 'Hobart', z_madrid: 'Madrid', z_paris: 'Paris', z_lisbon: 'Lisbonne', z_mexico: 'Mexico', z_ljubljana: 'Ljubljana', z_zagreb: 'Zagreb', z_london: 'Londres', z_copenhagen: 'Copenhague', z_rome: 'Rome', z_vilnius: 'Vilnius', z_montreal: 'Montréal', z_taipei: 'Taipei', z_reykjavik: 'Reykjavik',
    rn_wa: 'Australie-Occidentale', rn_nsw: 'Nouvelle-Galles du Sud et ACT', rn_tas: 'Tasmanie', rn_es: 'Espagne', rn_fr: 'France', rn_mx: 'Mexique', rn_pt: 'Portugal', rn_si: 'Slovénie', rn_hr: 'Croatie', rn_uk: 'Royaume-Uni', rn_dk: 'Danemark', rn_it: 'Italie', rn_lt: 'Lituanie', rn_qc: 'Québec', rn_tw: 'Taïwan', rn_is: 'Islande',
    disclaimer: 'Les prix sont ceux déclarés par les stations au service officiel. Le prix affiché à la pompe fait foi.',
    reuse: 'Les tableaux de prix de cette page peuvent être réutilisés sous la même licence.',
    regionH1: "Prix des carburants aujourd'hui : {r}", regionLead: '{n} stations, {k} communes. Choisissez une commune pour voir ses stations les moins chères.',
    cheapPlaces: "Communes les moins chères aujourd'hui", from: 'dès', legend: 'Chaque commune affiche son nombre de stations, puis son prix le plus bas.',
    indexH1: "Trouvez le carburant le moins cher aujourd'hui", indexLead: "Comparez les prix de {n} stations dans {k} régions. Les données proviennent des organismes publics et des distributeurs. Chaque page locale indique la source et la date de mise à jour.",
    outage: "Les prix pour la région {r} sont temporairement indisponibles. Ils reviendront dès que la source sera rétablie.",
    app: 'Octane Almanac pour iPhone montre la station la moins chère près de vous et si le détour en vaut la peine.', appLink: 'Télécharger Octane Almanac sur l’App Store',
    appHome: "Sur iPhone, comparez les stations à proximité et le coût du détour.", appHomeLink: 'Voir Octane Almanac sur l’App Store',
    companyNote: 'Ce sont les prix publiés par les compagnies pétrolières elles-mêmes, pas des données de l’État.', ukOnly: 'Seules les enseignes qui publient encore leurs propres prix sont affichées (Asda, Esso, SGN, JET et quelques autres) ; toutes les stations n’y figurent donc pas.', ltNote: 'Source des données : Lithuanian Energy Agency (LEA), https://degalukainos.ena.lt/. Les prix d’origine sont fournis par les exploitants des stations, qui les déclarent avant 10 h chaque jour ouvré. Octane Almanac est indépendant et n’est pas un service de la LEA.', itNote: 'Source : Ministero delle Imprese e del Made in Italy, Osservaprezzi carburanti (données ouvertes, IODL 2.0). Le ministère publie les prix une fois par jour, tels qu’en vigueur à 8 h. Quand une station a un prix en libre service, c’est celui qui est affiché.', qcSrc: 'Source : Régie essence Québec, Régie de l’énergie', ltSrc: 'Source des données : Lithuanian Energy Agency (LEA)', qcNote: 'Source : Régie essence Québec, Régie de l’énergie. Les prix sont affichés tels que les stations les ont déclarés, sans modification. Octane Almanac est indépendant et n’a aucun mandat de la Régie.', twOnly: 'Seules les stations exploitées par CPC elle-même sont affichées, chacune au prix de liste de CPC, qui change en général le lundi. Les stations franchisées de CPC et les autres compagnies ne sont pas affichées.', dkOnly: 'Les stations OK, Shell, Circle K, INGO, Q8 et F24 sont affichées ; les autres marques pas encore.', disclaimerCompany: 'Les prix sont ceux que chaque compagnie publie pour ses stations. Le prix affiché à la pompe fait foi.', capNote: 'Ici, la plupart des stations affichent le même prix pour l’essence et le gazole standard, car le gouvernement fixe le prix maximal chaque semaine. Les carburants premium et les stations d’autoroute fixent leurs propres prix.',
    fixed: 'Dans l’État d’Australie occidentale, chaque station fixe son prix pour 24 heures à partir de 6 heures.',
    tomorrowH: 'Demain à {p}',
    tomorrowUp: '{f} : moyenne de {avg} demain, en hausse de {d}. Le moins cher demain : {min} chez {s}.',
    tomorrowDown: '{f} : moyenne de {avg} demain, en baisse de {d}. Le moins cher demain : {min} chez {s}.',
    tomorrowSame: '{f} : moyenne de {avg} demain, sans changement. Le moins cher demain : {min} chez {s}.',
    tmrH1: "Prix des carburants demain : {r}", tmrLead: "Prix pour le {d}. Les stations les déclarent à FuelWatch avant 14 h et doivent les appliquer 24 heures à partir de 6 h : ce sont les prix que vous paierez demain.", tmrNotYet: "Les prix de demain sont publiés à 14 h 30, heure de Perth. En attendant, cette page montre ceux du jour.", tmrPlaces: "Les endroits les moins chers demain", tmrLink: "Les prix de demain : {r}", tmrToday: "aujourd'hui {v}",
    searchLabel: 'Rechercher une commune, un code postal ou une adresse', searchPh: 'Commune, code postal ou adresse', noMatch: 'Aucune commune ni code postal de ce nom. Appuyez sur OK pour la chercher comme adresse.', go: 'OK',
    nearPlace: '{a}, près de {p}', nearOnly: 'Près de {p}', covAll: 'Toutes les stations de la liste de la source sont affichées', covPart: 'Toutes les stations ne sont pas affichées : il manque certaines enseignes', covPlaced: 'Presque toutes les stations sont affichées : quelques unes n’ont pas encore pu être placées sur la carte', chkMin: 'Octane Almanac vérifie ces prix toutes les {n} minutes', chkHour: 'Octane Almanac vérifie ces prix toutes les heures', chkHours: 'Octane Almanac vérifie ces prix toutes les {n} heures',
    bestNow: 'Le moins cher maintenant', bestTie: 'Le prix le plus bas, identique dans {n} stations', leadTie: "Aujourd'hui à {p}, le prix le plus bas ({f}) est de {price}, dans {n} stations.", directions: 'Itinéraire', directionsTo: 'Itinéraire vers {s}', mapsPick: 'Ouvrir l’itinéraire dans', mapsChange: 'App de cartes', mapsApple: 'Plans (Apple)', mapsNote: 'Nous retiendrons votre choix. Changez le quand vous voulez avec App de cartes, en bas de la page.', mapsCancel: 'Annuler',
    cheapestFuel: 'Prix le plus bas de chaque carburant', fuelPick: 'Carburant',
    showAll: 'Voir les {n} stations', capped: 'Les {k} moins chères sont affichées.', aToZ: 'Toutes les communes de A à Z', jump: 'Aller à une lettre',
    licences: 'Licences des données', privacy: 'Confidentialité', popular: 'Lieux populaires', regions: 'Pays et États', perLitreAvg: 'moyenne, le litre',
    placesCount: '{k} communes', trust1: 'Prix officiels et des compagnies', trust2: 'Mis à jour toute la journée', trust3: 'Gratuit, sans inscription',
    nearBtn: 'Voir les stations près de moi', nearH: 'Les stations les plus proches', finding: 'Recherche de votre position', loading: 'Chargement des prix autour de vous',
    denied: 'La localisation est désactivée pour cette page. Autorisez-la dans les réglages du navigateur, ou cherchez une commune.',
    failed: 'Votre position est introuvable. Cherchez une commune.', none: 'Aucune station avec des prix à moins de 120 km.',
    nearPrivacy: 'Votre position reste dans votre navigateur. Elle sert seulement à choisir les prix à charger.', cheapestHere: 'La moins chère de celles-ci',
    sortBy: 'Trier par', sortNear: 'La plus proche', sortCheap: 'La moins chère',
    radiusH: 'Zone de recherche', withinOf: 'À moins de {d} de {p}', youWord: 'vous',
    noneIn: 'Aucune station avec des prix à moins de {d} de {p}. Essayez une zone plus grande.', addrLooking: 'Recherche de cette adresse',
    addrNone: 'Adresse introuvable. Essayez une commune ou un code postal.', osmCredit: 'Recherche d’adresse par OpenStreetMap',
    notFoundH: 'Page introuvable', notFoundLead: 'Cette page n’existe pas ou a été déplacée. Cherchez une commune ou choisissez un pays ou un État.',
    // Home page at the domain root (13 Nov 2026)
    rootH1: "Trouvez le carburant le moins cher près de chez vous",
    bestNowNote: "Prix le plus bas au litre dans chaque ville. Touchez une ville pour voir toutes ses stations.",
    appH: "Octane Almanac pour iPhone",
    appLead: "Ouvrez l’app : la station la plus proche et la moins chère autour de vous s’affichent. L’itinéraire en un geste.",
    appB1: "En Australie occidentale, consultez les prix du lendemain dès 14 h 30, heure de Perth.",
    appB2: "Indique si une station moins chère vaut le détour, en comptant le carburant du trajet.",
    appB3: "Gratuit avec une petite bannière publicitaire. Aucun compte requis.",
    appWhere: "Pour l’instant, l’app couvre {a}. Ce site couvre les {k} pays et États.",
    appBoardH: "Prix le plus bas à {p} : {f}",
    today: "Aujourd’hui",
    tomorrow: "Demain",
    appBoardNote: "En Australie-Occidentale, chaque station fixe son prix pour 24 heures dès 6 h et publie celui du lendemain avant 14 h 30.",
    seeAll: "Voir toutes les stations : {p}",
    supportH: "Aide et assistance",
    supportLead: "Une question, une idée ou un problème avec l’app ou ce site ? Envoyez un courriel.",
    independent: "Octane Almanac est indépendant. Il n’est lié à aucun gouvernement, aucune station ni aucune marque de carburant.",
    sourcesLink: "D’où viennent les prix",
    faqH: "Questions fréquentes",
    faq1q: "Où fonctionne Octane Almanac ?",
    faq1a: "Le site couvre {r}. Pour l’instant, l’app iPhone couvre {a}.",
    faq2q: "Un prix semble faux. Que faire ?",
    faq2a: "Vérifiez le prix à la pompe avant de faire le plein. Chaque page indique la source des prix. En Australie occidentale, signalez tout écart à FuelWatch.",
    faq2link: "Contacter FuelWatch",
    faq3q: "Octane Almanac me suit-il ?",
    faq3a: "Aucun compte requis. Octane Almanac utilise votre position sur votre appareil pour trouver les stations à proximité. L’app affiche une petite bannière publicitaire. Les annonces Google du site peuvent utiliser des cookies.",
    faq3link: "Lire la politique de confidentialité",
    faq4q: "Pourquoi mon pays ou mon État n’y est pas ?",
    faq4a: "Octane Almanac ajoute un lieu quand son gouvernement publie les prix des stations en accès libre et gratuit. Si vous en connaissez un, envoyez un courriel.",
    appShort: "App iPhone",
    support: "Aide",
    terms: "Conditions",
  },
  pt: {
    searchFailed: 'Não foi possível carregar a lista de locais. Verifique a ligação e tente novamente.',
    loadFailed: 'Não foi possível carregar os preços. Verifique a ligação e tente novamente.',
    mxPlaces: 'Nomes e limites dos municípios: INEGI, Marco Geoestadístico 2024, simplificados pelo Octane Almanac.',
    siPlaces: 'Nomes das localidades por código postal: GeoNames (geonames.org), CC BY 4.0.',
    home: 'Preços dos combustíveis', find: 'Procurar um local', language: 'Idioma', stations: 'postos', nStations: '{n} postos',
    skip: 'Saltar para o conteúdo',
    h1: 'Preços dos combustíveis em {p} hoje', lead: 'Hoje em {p}, o preço mais baixo de {f} é {price}, em {s}.',
    countSell: '{n} postos, {k} vendem {f}',
    saving: 'A média de {n} postos é {avg}: abastecer 50 litros ao preço mais baixo poupa cerca de {save}.',
    leftOut: 'Os postos só para sócios e os preços que parecem errados não contam para o preço mais baixo nem para a média.',
    cheapest: 'Mais barato', average: 'Média', avgIs: 'Média {v}', reported: 'Comunicado', perLitre: 'por litro',
    membersOnly: 'Só para sócios', permitNeeded: 'Requer autorização de entrada', checkPrice: 'Confirme o preço',
    nearby: 'Locais próximos', allIn: 'Todos os locais em {r}',
    compareFill: 'Custo mínimo de 50 litros de {f}', compareNote: 'Com base no preço público mais baixo de cada zona. Não inclui a deslocação.',
    delayed: 'Atualização em atraso. Os preços podem ter mudado.', lastPrices: 'Últimos preços dos combustíveis registados em {p}',
    matchedOnly: 'Só aparecem os postos identificados no registo do ministério',
    updated: 'Atualizado', source: 'Fonte', licence: 'Licença',
    updatedAt: 'Atualizado a {d} às {t}, hora de {z}', updatedToday: 'Atualizado hoje às {t}, hora de {z}',
    updatedLocal: 'Atualizado a {d} às {t}, hora local', updatedLocalToday: 'Atualizado hoje às {t}, hora local', updatedUtc: 'Atualizado a {d} às {t} UTC',
    z_perth: 'Perth', z_sydney: 'Sydney', z_hobart: 'Hobart', z_madrid: 'Madrid', z_paris: 'Paris', z_lisbon: 'Lisboa', z_mexico: 'Cidade do México', z_ljubljana: 'Liubliana', z_zagreb: 'Zagreb', z_london: 'Londres', z_copenhagen: 'Copenhaga', z_rome: 'Roma', z_vilnius: 'Vílnius', z_montreal: 'Montreal', z_taipei: 'Taipé', z_reykjavik: 'Reiquiavique',
    rn_wa: 'Austrália Ocidental', rn_nsw: 'Nova Gales do Sul e ACT', rn_tas: 'Tasmânia', rn_es: 'Espanha', rn_fr: 'França', rn_mx: 'México', rn_pt: 'Portugal', rn_si: 'Eslovénia', rn_hr: 'Croácia', rn_uk: 'Reino Unido', rn_dk: 'Dinamarca', rn_it: 'Itália', rn_lt: 'Lituânia', rn_qc: 'Quebeque', rn_tw: 'Taiwan', rn_is: 'Islândia',
    disclaimer: 'Os preços são os comunicados pelos postos ao serviço oficial. O preço válido é o da bomba.',
    reuse: 'As tabelas de preços desta página podem ser reutilizadas com a mesma licença.',
    regionH1: 'Preços dos combustíveis hoje em {r}', regionLead: '{n} postos, {k} localidades. Escolha um local para ver os postos mais baratos.',
    cheapPlaces: 'Locais mais baratos hoje', from: 'desde', legend: 'Cada local mostra o número de postos e o preço mais baixo.',
    indexH1: 'Encontre o combustível mais barato hoje', indexLead: "Compare os preços de {n} postos em {k} regiões. Os dados vêm de entidades públicas e empresas de combustíveis. Consulte a fonte e a hora da atualização em cada página local.",
    outage: "Os preços em {r} estão temporariamente indisponíveis. Voltarão quando a fonte estiver disponível.",
    app: 'O Octane Almanac para iPhone mostra o posto mais barato perto de si e se vale a pena a viagem.', appLink: 'Obter o Octane Almanac na App Store',
    appHome: "No iPhone, compare os postos próximos e o custo do desvio.", appHomeLink: 'Ver o Octane Almanac na App Store',
    companyNote: 'São os preços publicados pelas próprias empresas de combustíveis, não dados do Governo.', ukOnly: 'Só aparecem as cadeias que continuam a publicar os seus próprios preços (Asda, Esso, SGN, JET e mais algumas), por isso nem todos os postos aparecem.', ltNote: 'Fonte dos dados: Lithuanian Energy Agency (LEA), https://degalukainos.ena.lt/. Os preços originais são fornecidos pelos operadores dos postos, que os comunicam até às 10h00 de cada dia útil. O Octane Almanac é independente e não é um serviço da LEA.', itNote: 'Fonte: Ministero delle Imprese e del Made in Italy, Osservaprezzi carburanti (dados abertos, IODL 2.0). O Ministério publica os preços uma vez por dia, em vigor às 8h00. Quando um posto tem preço de self-service, é esse o que se mostra.', qcSrc: 'Fonte: Régie essence Québec, Régie de l’énergie', ltSrc: 'Fonte dos dados: Lithuanian Energy Agency (LEA)', qcNote: 'Fonte: Régie essence Québec, Régie de l’énergie. Os preços são mostrados tal como os postos os comunicaram, sem alterações. O Octane Almanac é independente e não tem qualquer mandato da Régie.', twOnly: 'Só aparecem os postos geridos pela própria CPC, cada um com o preço de tabela da CPC, que costuma mudar à segunda-feira. Não aparecem os postos franquiados da CPC nem os de outras empresas.', dkOnly: 'Aparecem os postos da OK, Shell, Circle K, INGO, Q8 e F24; outras marcas ainda não.', disclaimerCompany: 'Os preços são os que cada empresa publica para os seus postos. O preço válido é o da bomba.', capNote: 'Aqui a maioria dos postos cobra o mesmo pela gasolina e pelo gasóleo simples, porque o governo fixa o preço máximo todas as semanas. Os combustíveis premium e os postos de autoestrada fixam os seus próprios preços.',
    fixed: 'Na Austrália Ocidental cada posto fixa o preço durante 24 horas a partir das 6 da manhã.',
    tomorrowH: 'Amanhã em {p}',
    tomorrowUp: '{f}: média de {avg} amanhã, mais {d} do que hoje. O mais barato amanhã: {min} em {s}.',
    tomorrowDown: '{f}: média de {avg} amanhã, menos {d} do que hoje. O mais barato amanhã: {min} em {s}.',
    tomorrowSame: '{f}: média de {avg} amanhã, igual a hoje. O mais barato amanhã: {min} em {s}.',
    tmrH1: "Preços dos combustíveis amanhã: {r}", tmrLead: "Preços para {d}. Os postos comunicam-nos à FuelWatch até às 14h e têm de os manter 24 horas a partir das 6h, por isso são os preços que vai pagar amanhã.", tmrNotYet: "Os preços de amanhã saem às 14h30, hora de Perth. Até lá, esta página mostra os de hoje.", tmrPlaces: "Os locais mais baratos amanhã", tmrLink: "Preços de amanhã: {r}", tmrToday: "hoje {v}",
    searchLabel: 'Procurar uma localidade, código postal ou morada', searchPh: 'Local, código postal ou morada', noMatch: 'Nenhum local ou código postal com esse nome. Carregue em Ir para o procurar como morada.', go: 'Ir',
    nearPlace: '{a}, perto de {p}', nearOnly: 'Perto de {p}', covAll: 'Aparecem todos os postos da lista da fonte', covPart: 'Não aparecem todos os postos: faltam algumas marcas', covPlaced: 'Aparecem quase todos os postos: alguns ainda não puderam ser colocados no mapa', chkMin: 'O Octane Almanac verifica estes preços a cada {n} minutos', chkHour: 'O Octane Almanac verifica estes preços a cada hora', chkHours: 'O Octane Almanac verifica estes preços a cada {n} horas',
    bestNow: 'O mais barato agora', bestTie: 'O preço mais baixo, igual em {n} postos', leadTie: 'Hoje em {p}, o preço mais baixo de {f} é {price}, em {n} postos.', directions: 'Direções', directionsTo: 'Direções para {s}', mapsPick: 'Abrir o trajeto em', mapsChange: 'App de mapas', mapsApple: 'Mapas da Apple', mapsNote: 'Vamos lembrar a sua escolha. Pode mudar quando quiser em App de mapas, no fim da página.', mapsCancel: 'Cancelar',
    cheapestFuel: 'Preço mais baixo de cada combustível', fuelPick: 'Combustível',
    showAll: 'Ver os {n} postos', capped: 'São mostrados os {k} mais baratos.', aToZ: 'Todos os locais de A a Z', jump: 'Ir para uma letra',
    licences: 'Licenças dos dados', privacy: 'Privacidade', popular: 'Locais populares', regions: 'Países e estados', perLitreAvg: 'média, por litro',
    placesCount: '{k} locais', trust1: 'Preços oficiais e das empresas', trust2: 'Atualizados ao longo do dia', trust3: 'Grátis, sem registo',
    nearBtn: 'Ver postos perto de mim', nearH: 'Os postos mais próximos', finding: 'A procurar a sua localização', loading: 'A carregar preços perto de si',
    denied: 'A localização está desligada para esta página. Ative-a nas definições do navegador ou procure um local.',
    failed: 'Não foi possível encontrar a sua localização. Procure um local.', none: 'Não há postos com preços a menos de 120 km.',
    nearPrivacy: 'A sua localização fica no seu navegador. Só é usada para escolher que preços carregar.', cheapestHere: 'O mais barato destes',
    sortBy: 'Ordenar por', sortNear: 'Mais perto', sortCheap: 'Mais barato',
    radiusH: 'Área de pesquisa', withinOf: 'A menos de {d} de {p}', youWord: 'si',
    noneIn: 'Não há postos com preços a menos de {d} de {p}. Experimente uma área maior.', addrLooking: 'A procurar essa morada',
    addrNone: 'Não foi possível encontrar essa morada. Experimente uma localidade ou um código postal.', osmCredit: 'Pesquisa de moradas do OpenStreetMap',
    notFoundH: 'Página não encontrada', notFoundLead: 'Esta página não existe ou mudou de endereço. Procure um local ou escolha um país ou estado.',
    // Home page at the domain root (13 Nov 2026)
    rootH1: "Encontre o combustível mais barato perto de si",
    bestNowNote: "Preço mais baixo por litro em cada cidade. Toque numa para ver todos os postos.",
    appH: "Octane Almanac para iPhone",
    appLead: "Abra a app e veja o posto mais próximo e o mais barato à sua volta. Direções com um toque.",
    appB1: "Na Austrália Ocidental, consulte os preços de amanhã a partir das 14h30, hora de Perth.",
    appB2: "Mostra se um posto mais barato compensa a viagem, contando o combustível gasto até lá.",
    appB3: "Grátis com um pequeno anúncio. Não precisa de conta.",
    appWhere: "Para já, a app cobre {a}. Este site cobre os {k} países e estados.",
    appBoardH: "Preço mais baixo de {f} em {p}",
    today: "Hoje",
    tomorrow: "Amanhã",
    appBoardNote: "Na Austrália Ocidental cada posto fixa o preço durante 24 horas a partir das 6h e publica o de amanhã até às 14h30.",
    seeAll: "Ver todos os postos em {p}",
    supportH: "Ajuda e apoio",
    supportLead: "Dúvidas, ideias ou um problema com a app ou este site? Envie um email.",
    independent: "O Octane Almanac é independente. Não tem ligação a nenhum governo, posto ou marca de combustível.",
    sourcesLink: "De onde vêm os preços",
    faqH: "Perguntas frequentes",
    faq1q: "Onde funciona o Octane Almanac?",
    faq1a: "O site cobre {r}. Para já, a app para iPhone cobre {a}.",
    faq2q: "Um preço parece errado. O que posso fazer?",
    faq2a: "Confirme o preço na bomba antes de abastecer. Cada página indica a fonte dos preços. Se um posto na Austrália Ocidental cobrar um preço diferente, contacte o FuelWatch.",
    faq2link: "Contactar a FuelWatch",
    faq3q: "O Octane Almanac segue-me?",
    faq3a: "Não precisa de conta. O Octane Almanac usa a sua localização no dispositivo para encontrar postos próximos. A app mostra um pequeno anúncio. Os anúncios da Google no site podem usar cookies.",
    faq3link: "Ler a política de privacidade",
    faq4q: "Porque é que o meu país ou estado não aparece?",
    faq4a: "O Octane Almanac acrescenta um local quando o seu governo publica os preços dos postos para uso livre e gratuito. Se conhecer algum, envie um email.",
    appShort: "App para iPhone",
    support: "Ajuda",
    terms: "Termos",
  },
};

/** Plain names of each fuel, added after a pump's own label when the visitor reads another language. */
export const FUEL_WORDS = {
  en: { regular: 'unleaded', e10: 'E10 unleaded', premium: 'premium unleaded', super: 'premium unleaded 98', diesel: 'diesel', 'premium-diesel': 'premium diesel', lpg: 'LPG', e85: 'E85', b20: 'B20 diesel', hvo: 'renewable diesel' },
  es: { regular: 'gasolina sin plomo', e10: 'gasolina E10', premium: 'gasolina premium', super: 'gasolina 98', diesel: 'diésel', 'premium-diesel': 'diésel premium', lpg: 'GLP', e85: 'E85', b20: 'diésel B20', hvo: 'diésel renovable' },
  fr: { regular: 'sans plomb', e10: 'sans plomb E10', premium: 'sans plomb premium', super: 'sans plomb 98', diesel: 'gazole', 'premium-diesel': 'gazole premium', lpg: 'GPL', e85: 'E85', b20: 'gazole B20', hvo: 'gazole renouvelable' },
  pt: { regular: 'gasolina sem chumbo', e10: 'gasolina E10', premium: 'gasolina premium', super: 'gasolina 98', diesel: 'gasóleo', 'premium-diesel': 'gasóleo premium', lpg: 'GPL', e85: 'E85', b20: 'gasóleo B20', hvo: 'gasóleo renovável' },
};

/** A text with its {values} filled in. A value written { k: key } is itself a text in that language. */
export function fill(str, v, lang = 'en') {
  return String(str).replace(/\{(\w+)\}/g, (m, k) => {
    if (!v || v[k] == null) return m;
    const x = v[k];
    return typeof x === 'object' && x.k ? say(lang, x.k) : String(x);
  });
}

/** One text in one language (English when that language lacks it). */
export function say(lang, key, v) {
  return fill((U[lang] && U[lang][key]) ?? U.en[key] ?? key, v, lang);
}

/** Visible text that site.js can switch into the visitor's language. */
for (const l of Object.keys(STATS_WORDS)) Object.assign(U[l], STATS_WORDS[l]);

function w(lang, key, v, tag = 'span', attrs = '') {
  return `<${tag}${attrs} data-k="${key}"${v ? ` data-v="${esc(JSON.stringify(v))}"` : ''}>${esc(say(lang, key, v))}</${tag}>`;
}

/** A pump's own fuel label; site.js adds the plain fuel name in the visitor's language when it differs. */
function fuelLabel(f) {
  return `<span data-fuel="${f.kind}">${esc(f.label)}</span>`;
}

const CODES = { uk: 'UK', wa: 'WA', nsw: 'NSW', tas: 'TAS', es: 'ES', fr: 'FR', mx: 'MX', pt: 'PT', si: 'SI', hr: 'HR', dk: 'DK', is: 'IS', qc: 'QC', tw: 'TW', it: 'IT', lt: 'LT' };
/** Each region's country, for its flag. */
export const FLAG_COUNTRY = { wa: 'AU', nsw: 'AU', tas: 'AU', qld: 'AU', uk: 'GB', es: 'ES', fr: 'FR', mx: 'MX', pt: 'PT', si: 'SI', hr: 'HR', dk: 'DK', is: 'IS', qc: 'CA', tw: 'TW', it: 'IT', lt: 'LT' };
/** A country code as its flag (two regional indicator letters). */
export const flagOf = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '');
/** The flag in front of a title: decoration only, so screen readers skip it. */
const flagTag = (id) => (FLAG_COUNTRY[id] ? `<span class="flag" aria-hidden="true">${flagOf(FLAG_COUNTRY[id])}</span> ` : '');
/**
 * The well known place a smaller one is near: the place within 60 km with the most stations, when it has
 * at least 15 and three times as many as this one. Null for the big places themselves.
 */
export function nearBig(place, places) {
  let best = null;
  for (const o of places) {
    if (o === place || o.stations.length < 15 || o.stations.length < place.stations.length * 3) continue;
    if (km(place.lat, place.lng, o.lat, o.lng) > 60) continue;
    if (!best || o.stations.length > best.stations.length) best = o;
  }
  return best;
}
/** How many stations are listed under a fuel at most (the first TOP show, the rest open with "Show all"). */
const MAX_ROWS = 50;
/**
 * A price this far under the middle price of its fuel in its place is almost certainly a mistake (one
 * Puebla report of $15.94 when the city pays $18 to $25). The app has no such rule, so the pages use the
 * one Tyler's brief set: more than 20% under the median, with at least DOUBT_MIN prices to compare. Such a
 * price stays in the list with a "Check price" label but is never the cheapest, the "from" price or part
 * of the average and saving sentence.
 */
const DOUBT_RATIO = 0.8;
const DOUBT_MIN = 4;
/** LPG is sold far cheaper by gas specialists than by the big chains (Slovenia: 0,79 against 1,15). */
const DOUBT_RATIO_LPG = 0.65;
/** A low price that another station matches this closely is a real price, not a slip of the keyboard. */
const DOUBT_PEER = 0.03;

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function slugify(s) {
  return String(s).replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Lower case without accents, for comparing names. */
function fold(s) {
  return String(s).replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** A price as people in that place write it. `p` is hundredths of the currency per litre (see feed.ts). */
export function money(p, kind) {
  if (kind === 'cents') return `${p.toFixed(1)}c`;
  if (kind === 'peso') return `$${(p / 100).toFixed(2)}`;
  if (kind === 'pence') return `${p.toFixed(1)}p`;
  if (kind === 'dkk') return `${(p / 100).toFixed(2).replace('.', ',')} kr.`;
  if (kind === 'isk') return `${(p / 100).toFixed(1).replace('.', ',')} kr.`;
  if (kind === 'cadc') return `${p.toFixed(1).replace('.', ',')} ¢`;
  if (kind === 'twd') return `NT$${(p / 100).toFixed(1)}`;
  return `${(p / 100).toFixed(3).replace('.', ',')} €`;
}

/** An amount of money saved (same units as `p` times litres), written the local way. */
function amount(pTimesLitres, kind) {
  const v = pTimesLitres / 100;
  if (kind === 'euro') return `${v.toFixed(2).replace('.', ',')} €`;
  if (kind === 'pence') return `£${v.toFixed(2)}`;
  if (kind === 'dkk') return `${v.toFixed(2).replace('.', ',')} kr.`;
  if (kind === 'isk') return `${Math.round(v)} kr.`;
  if (kind === 'cadc') return `${v.toFixed(2).replace('.', ',')} $`;
  if (kind === 'twd') return `NT$${Math.round(v)}`;
  return `$${v.toFixed(2)}`;
}

export function km(aLat, aLng, bLat, bLng) {
  const r = Math.PI / 180;
  const x = (bLng - aLng) * r * Math.cos(((aLat + bLat) / 2) * r);
  const y = (bLat - aLat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

/**
 * Tidies a name or address as it arrives from a source: words in ALL CAPS get capitals only at the start
 * ("103 HINDMARSH DR" to "103 Hindmarsh Dr"), short brand words stay as they are (BP, GALP, PRIO), small
 * joining words go lower case ("DE", "DA"), and stray spaces before punctuation go ("Av .MOUZINHO" to
 * "Av. Mouzinho"). Written as a self contained maker so site.js can carry the same code for "Near me".
 */
export function makeTidy() {
  const KEEP = new Set(['BP', 'GALP', 'PRIO', 'EG', 'OMV', 'ENI', 'Q8', 'IES', 'BTP', 'MOL', 'AS24', 'LPG', 'GPL', 'GLP', 'GNC', 'GNV', 'HVO', 'BPM', 'ACT', 'NSW', 'WA', 'ATM', 'CEPSA', 'DIA', 'SPAR', 'OK', 'UK', 'USA']);
  const SMALL = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'da', 'do', 'das', 'dos', 'du', 'des', 'le', 'les', 'et', 'y', 'e', 'en', 'sur', 'aux', 'au', 'of', 'and', 'the']);
  const STREET = new Set(['DR', 'RD', 'ST', 'AV', 'CR', 'PL', 'LN', 'CT']);
  const ROMAN = /^(?=[IVXLC]+$)(X[CL]|L?X{0,3})(I[XV]|V?I{0,3})$/;
  const title = (word) => word.toLowerCase().replace(/(^|[-'’(/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const plain = (x) => x.replace(/[^A-Za-z]/g, '');
  // In capitals: every letter, or (when a source writes accents in lower case, "NîMES") every plain letter.
  const caps = (letters) => letters !== letters.toLowerCase() && (letters === letters.toUpperCase() || (plain(letters).length >= 3 && plain(letters) === plain(letters).toUpperCase()));
  function tidyWord(word, i, loud, next) {
    if (/^(\p{L}\.){2,}$/u.test(word)) return word === word.toLowerCase() ? word : word.toUpperCase();
    const letters = word.replace(/[^\p{L}]/gu, '');
    if (letters.length < 2 || /\d/.test(word)) return word;
    if (!caps(letters)) return word;
    // Road numbers: "N-II", "A-VI", and "EN" or "N" before a number ("EN 242").
    if (/^[A-Z]{1,3}-[IVXLC]+$/.test(word) || (letters.length <= 2 && /^\d/.test(next || ''))) return word;
    if (/\p{L}\.\p{L}/u.test(word)) return word;
    if (KEEP.has(letters) || ROMAN.test(letters)) return word;
    if (SMALL.has(letters.toLowerCase())) return i > 0 ? word.toLowerCase() : title(word);
    if (letters.length === 2 && !(loud && STREET.has(letters))) return word;
    if (letters.length === 3 && !loud) return word;
    return title(word);
  }
  return function tidyText(raw) {
    let s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!s) return '';
    s = s.replace(/\s*\|\s*/g, ' / ').replace(/\s+([.,;:])(?=[^\s.,;:])/g, '$1 ').replace(/\s+([.,;:])/g, '$1');
    const words = s.split(' ');
    const lettered = words.map((x) => x.replace(/[^\p{L}]/gu, '')).filter((x) => x.length >= 2 && !KEEP.has(x));
    if (lettered.length === 1 && words.length === 1 && lettered[0].length <= 4) return s;
    const loud = lettered.length > 0 && lettered.filter(caps).length / lettered.length >= 0.6;
    return words.map((x, i) => tidyWord(x, i, loud, words[i + 1])).join(' ');
  };
}
export const tidyText = makeTidy();

/** Date formatters are slow to make, so each region's are made once. */
const formatters = new Map();
function formats(cfg) {
  let f = formatters.get(cfg.slug);
  if (!f) {
    f = {
      day: new Intl.DateTimeFormat('en-CA', { timeZone: cfg.tz, year: 'numeric', month: '2-digit', day: '2-digit' }),
      time: new Intl.DateTimeFormat(cfg.locale, { timeZone: cfg.tz, hour: 'numeric', minute: '2-digit' }),
      date: new Intl.DateTimeFormat(cfg.locale, { timeZone: cfg.tz, day: 'numeric', month: 'short' }),
    };
    formatters.set(cfg.slug, f);
  }
  return f;
}

/** When a price was reported, in the region's own time: the time if today, otherwise the date. */
function when(iso, cfg, now) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const f = formats(cfg);
  return f.day.format(d) === f.day.format(now) ? f.time.format(d) : f.date.format(d);
}

/** Locales site.js and the pages use to write dates in each language. */
const LOCALES = { en: 'en-AU', es: 'es-ES', fr: 'fr-FR', pt: 'pt-PT' };
// "Western Australia, New South Wales and the ACT, Tasmania, ... and Portugal" in each language (home page).
function updateRegionLists() {
  for (const l of Object.keys(U)) {
    const list = (ids) => new Intl.ListFormat(LOCALES[l], { type: 'conjunction' }).format(ids.map((id) => U[l][`rn_${id}`] ?? U.en[`rn_${id}`]));
    U[l].regionList = list(Object.keys(REGIONS));
    U[l].appList = list(Object.keys(REGIONS).filter((id) => REGIONS[id].app));
  }
}
updateRegionLists();

// Call once per full site build. Fallback pages use 1.3 by default.
export function setReleasedMarkets(live) {
  for (const id of Object.keys(markets)) REGIONS[id].app = live.has(id);
  updateRegionLists();
  assetMark = null;
}

/**
 * "Updated 13 November at 2:51 am, Perth time" in the page's language. site.js rewrites it in the
 * visitor's language and says "today" when it is today where the place is.
 */
export function updatedText(lang, now, tz, zone) {
  const loc = LOCALES[lang] ?? lang;
  const d = new Intl.DateTimeFormat(loc, { timeZone: tz, day: 'numeric', month: 'long' }).format(now);
  const t = new Intl.DateTimeFormat(loc, { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(now);
  return zone === 'local' ? say(lang, 'updatedUtc', { d, t }) : say(lang, 'updatedAt', { d, t, z: { k: `z_${zone}` } });
}

/**
 * How often Octane Almanac collects each region's prices, in minutes: the feed's own schedule (the everyMinutes of
 * SOURCES in scripts/feed/build.ts), rounded up to the feed's 15 minute runs. Keep the two in step.
 */
export const CHECK_MINUTES = { uk: 30, wa: 60, nsw: 45, tas: 45, es: 30, fr: 15, mx: 180, pt: 30, si: 180, hr: 60, dk: 30, is: 30, qc: 15, tw: 180, it: 360, lt: 240 };
/** "Octane Almanac checks these prices every 30 minutes", for the lines under a page's heading. */
function checkedTag(lang, id) {
  const m = CHECK_MINUTES[id];
  const checked = m ? ` · ${w(lang, m >= 60 ? (m === 60 ? 'chkHour' : 'chkHours') : 'chkMin', { n: m >= 60 ? m / 60 : m })}` : '';
  // Quebec's permission asks for the source to be named and visible at all times: it goes under every heading.
  // Lithuania's asks the same: the agency is named wherever its prices are shown.
  const sourceKey = { qc: 'qcSrc', lt: 'ltSrc' }[id];
  const source = sourceKey ? ` ${w(lang, sourceKey, null, 'span', ' class="cov src"')}` : '';
  return `${checked}<br>${coverageTag(lang, id)}${source}`;
}
/**
 * Places where only some brands' stations are shown. Everywhere else the audit of 17 November 2026 found
 * every station the source lists. Take a place out of this list only when a new audit says it is complete.
 */
export const PARTIAL_COVERAGE = new Set(['dk', 'uk', 'tw']);
/**
 * Places whose source gives addresses without coordinates for every station: a station is shown once
 * its address has been found on the map, and a few addresses cannot be found.
 */
export const PLACED_COVERAGE = new Set(['lt']);
/** A small badge that says plainly whether every station is shown. */
function coverageTag(lang, id) {
  if (id === 'es') return w(lang, 'matchedOnly', null, 'span', ' class="cov part"');
  const part = PARTIAL_COVERAGE.has(id) || PLACED_COVERAGE.has(id);
  return w(lang, PLACED_COVERAGE.has(id) ? 'covPlaced' : part ? 'covPart' : 'covAll', null, 'span', ` class="cov${part ? ' part' : ''}"`);
}

function updatedTag(lang, now, cfg) {
  const zone = cfg ? cfg.zone : 'local';
  const tz = cfg ? cfg.tz : 'UTC';
  return `<time class="upd" datetime="${esc(now.toISOString())}" data-tz="${esc(tz)}" data-z="${zone}">${esc(updatedText(lang, now, tz, zone))}</time>`;
}

export function stationName(s) {
  const name = tidyText(s.name) || tidyText(s.brand) || tidyText(s.address) || 'Station';
  const brand = tidyText(s.brand);
  // The brand is added only when the name does not already say it ("24Xpress Lansvale" needs no "24Xpress logo").
  const first = (brand.split(/\s+/)[0] ?? '').toLowerCase();
  const lower = name.toLowerCase();
  const said = first.length >= 4 ? lower.includes(first) : lower.split(/[^\p{L}\p{N}]+/u).includes(first);
  return brand && first && !said ? `${name} (${brand})` : name;
}

/**
 * One line of address, without the doubled commas and spaces some sources send ("Calle X,, 28000"), and
 * never the same words as the name above it (French stations often have only a street, used as the name).
 */
export function stationAddress(s) {
  const a = tidyText(s.address);
  const name = fold(tidyText(s.name));
  const parts = [];
  if (a && fold(a) !== name) parts.push(a);
  const town = tidyText(s.town);
  const tail = [s.postcode, town && fold(town) !== name ? town : ''].filter((x) => x && String(x).trim()).join(' ');
  if (tail) parts.push(tail);
  if (s.state && fold(s.state) !== fold(town)) parts.push(s.state);
  return parts.join(', ').replace(/\s+/g, ' ').replace(/\s*,(\s*,)+/g, ',').replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '');
}

/**
 * Stations not everyone can buy from: members only (Costco) or behind an entry permit. Like the app,
 * the pages list them with a label but never name one as "the cheapest", and leave them out of averages.
 */
export function restriction(s) {
  const tags = Array.isArray(s.tags) ? s.tags : [];
  return tags.includes('members-only') ? 'membersOnly' : tags.includes('permit-required') ? 'permitNeeded' : null;
}

/** Fresh prices of one fuel in a list of stations, cheapest first. */
function ranked(stations, kind, cutoff) {
  const rows = [];
  for (const s of stations) {
    const pr = s.prices && s.prices[kind];
    if (!pr || !(pr.p > 0)) continue;
    const t = Date.parse(pr.at);
    if (Number.isFinite(t) && t < cutoff) continue;
    rows.push({ s, p: pr.p, at: pr.at });
  }
  rows.sort((a, b) => a.p - b.p || stationName(a.s).localeCompare(stationName(b.s)));
  return rows;
}

const mean = (rows) => rows.reduce((t, r) => t + r.p, 0) / rows.length;

export function median(values) {
  const v = values.slice().sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * The outlier rule (see DOUBT_RATIO): marks rows whose price is more than 20% under the median of the
 * prices open to everyone, and returns the rows that may be called the cheapest, cheapest first.
 */
export function markDoubts(rows, kind) {
  const open = rows.filter((r) => !restriction(r.s));
  if (open.length >= DOUBT_MIN) {
    const limit = median(open.map((r) => r.p)) * (kind === 'lpg' ? DOUBT_RATIO_LPG : DOUBT_RATIO);
    const low = open.filter((r) => r.p < limit);
    for (const r of low) if (!low.some((o) => o !== r && Math.abs(o.p - r.p) <= r.p * DOUBT_PEER)) r.doubt = true;
  }
  return open.filter((r) => !r.doubt);
}

/** Towns and cities of one region, each with its stations. Cities (a radius round a centre) come first. */
export function placesFor(id, stations) {
  const cfg = REGIONS[id];
  const places = [];
  const used = new Set();
  for (const [name, lat, lng, radius] of cfg.cities) {
    const inside = stations.filter((s) => km(lat, lng, s.lat, s.lng) <= radius);
    if (inside.length < MIN_STATIONS) continue;
    const slug = slugify(name);
    used.add(slug);
    places.push({ name, slug, lat, lng, stations: inside, city: true });
  }
  const groups = new Map();
  for (const s of stations) {
    const town = tidyText(s.town);
    if (!town) continue;
    // Two towns of one name are told apart by their postcode area, or in Mexico by their state.
    const prefix = cfg.pc ? String(s.postcode || '').slice(0, cfg.pc) : String(s.state || '');
    const key = `${fold(town)}|${prefix}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { name: town, prefix, stations: [] }));
    g.stations.push(s);
  }
  const bySlug = new Map();
  for (const g of groups.values()) {
    if (g.stations.length < MIN_STATIONS) continue;
    const slug = slugify(g.name);
    if (!slug) continue;
    const list = bySlug.get(slug) ?? [];
    list.push(g);
    bySlug.set(slug, list);
  }
  for (const [slug, list] of bySlug) {
    list.sort((a, b) => b.stations.length - a.stations.length);
    list.forEach((g, i) => {
      // Two towns with one name: the larger keeps the plain address, the others carry their postcode area.
      const final = i === 0 ? slug : `${slug}-${slugify(g.prefix) || i}`;
      if (used.has(final)) {
        const city = places.find((p) => p.city && p.slug === final);
        if (city) {
          const have = new Set(city.stations);
          for (const st of g.stations) if (!have.has(st)) city.stations.push(st);
        }
        return;
      }
      used.add(final);
      const lat = g.stations.reduce((t, s) => t + s.lat, 0) / g.stations.length;
      const lng = g.stations.reduce((t, s) => t + s.lng, 0) / g.stations.length;
      places.push({ name: i === 0 || !g.prefix ? g.name : `${g.name} (${g.prefix})`, slug: final, lat, lng, stations: g.stations, city: false });
    });
  }
  places.sort((a, b) => a.name.localeCompare(b.name, cfg.locale));
  return places;
}

/**
 * Every town, suburb and postcode of a region that has no page of its own, each pointing at the nearest
 * place page ("Midland, near Midvale"), so the search box never comes up empty for a real place.
 * Postcodes are kept to their first four or five digits (Portugal's 3230-292 is found as 3230).
 * @returns towns and codes: [name, index of the nearest page in `places`] pairs
 */
export function aliasesFor(id, stations, places) {
  let withCode = 0;
  const named = new Set(places.map((p) => fold(p.name)));
  const towns = new Map();
  const codes = new Map();
  const add = (map, key, name, s) => {
    let g = map.get(key);
    if (!g) map.set(key, (g = { name, lat: 0, lng: 0, n: 0 }));
    g.lat += s.lat;
    g.lng += s.lng;
    g.n += 1;
    return g;
  };
  for (const s of stations) {
    const town = tidyText(s.town);
    if (town && !named.has(fold(town))) add(towns, `${fold(town)}|${s.state || ''}`, town, s);
    const pc = /^[0-9]{4,5}/.exec(String(s.postcode || '').trim());
    if (pc) {
      add(codes, pc[0], pc[0], s);
      withCode += 1;
    }
  }
  if (withCode < stations.length / 2) codes.clear();
  const nearest = (lat, lng) => {
    let best = -1;
    let bestD = Infinity;
    places.forEach((p, i) => {
      const d = km(lat, lng, p.lat, p.lng);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const pairs = (map) => [...map.values()].map((g) => [g.name, nearest(g.lat / g.n, g.lng / g.n)]);
  return { towns: pairs(towns), codes: pairs(codes) };
}

// ---------------------------------------------------------------------------------------------------
// Look and navigation: a slim dark header on every page with the Octane Almanac mark, a search box, fuel chips
// that the whole site follows, station rows with a directions button, "Show all" lists and a footer in
// the page's language. The price chips keep the look of a roadside price sign (dark, green digits).
// ---------------------------------------------------------------------------------------------------

const MARK = '<svg class="mark" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 100 100"><rect width="100" height="100" fill="#142e42"/><circle cx="50" cy="50" r="36" fill="#fa6040"/><path d="M17 52A33 33 0 0 1 83 52Z" fill="#fff0c8"/><path d="M16 58H84M22 66H78M32 74H68" stroke="#142e42" stroke-width="4"/><path d="M36 87L48 44L52 44L65 87Z" fill="#142e42"/><path d="M50 49V56M50 61V71M50 77V84" stroke="#fff0c8" stroke-width="2.7"/><path d="M50 24V31M30 31L35 36M70 31L65 36" stroke="#fa6040" stroke-width="4"/></svg>';
const ICON_SEARCH = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_PIN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 2.5c-3.9 0-7 3-7 6.9 0 5 6 10.1 6.3 10.4.4.3.9.3 1.3 0 .3-.3 6.4-5.4 6.4-10.4 0-3.9-3.1-6.9-7-6.9z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9.5" r="2.4" fill="currentColor"/></svg>';
const ICON_MAIL = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function mapsUrl(s) {
  return `https://www.google.com/maps/dir/?api=1&amp;destination=${s.lat},${s.lng}&amp;travelmode=driving`;
}

/**
 * The search box: hidden until site.js runs, so pages without scripts show only the lists. On place pages
 * it is a panel (`pop`) that the header's search button opens.
 */
function searchBox(L, region, pop = false) {
  return `<form class="find${pop ? ' pop' : ''}" id="find" role="search" hidden${pop ? ' data-pop' : ''}${region ? ` data-region="${esc(region)}"` : ''}>
${w(L, 'searchLabel', null, 'label', ' for="q"')}
<div class="field">${ICON_SEARCH}<input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(say(L, 'searchPh'))}" data-kp="searchPh">${w(L, 'go', null, 'button', ' type="submit"')}</div>
<ol class="hits" aria-live="polite"></ol>
${w(L, 'noMatch', null, 'p', ' class="none" hidden')}
</form>`;
}

/**
 * The "Near me" box: hidden until site.js runs. It lists every station of the chosen fuel inside the chosen
 * search area, cheapest first, round a centre: the visitor's position (with their permission; it never leaves
 * the browser), a town or postcode picked in the search box, or an address looked up with OpenStreetMap.
 * site.js loads the feed's 0.5 degree tiles round the centre (the same public files the app uses).
 */
/** The search areas the visitor can pick, in km, and the one picked at first. */
const NEAR_RADII = [5, 10, 25, 50];
const NEAR_DEFAULT = 10;

/** The fuels offered before a search, by their plain names; results then show each pump's own label. */
const NEAR_FUELS = ['regular', 'premium', 'super', 'diesel', 'premium-diesel', 'lpg'];
const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * A short mark of the current script and styles, added to their addresses so a browser never pairs a new
 * page with the old script it kept from an earlier visit.
 */
let assetMark = null;
function assetV() {
  if (assetMark === null) {
    let h = 5381;
    const text = STYLE + STATS_STYLE + siteJs();
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    assetMark = h.toString(36);
  }
  return assetMark;
}

function nearBox(L, dataBase) {
  const fuelOpts = NEAR_FUELS.map((k) => `<option value="${k}">${esc(capital(FUEL_WORDS[L][k]))}</option>`).join('');
  const radii = NEAR_RADII.map((r) => `<button type="button" data-r="${r}" aria-pressed="${r === NEAR_DEFAULT}">${r} km</button>`).join('');
  return `<div class="near" id="near" hidden data-base="${esc(dataBase)}">
<button type="button" class="btn nearbtn">${ICON_PIN}${w(L, 'nearBtn')}</button>
<div class="radius">${w(L, 'radiusH', null, 'span', ' class="rlabel" id="rlabel"')}<div class="seg rseg" role="group" aria-labelledby="rlabel">${radii}</div></div>
<div class="radius"><label class="rlabel" for="fuelsel" data-k="fuelPick">${esc(say(L, 'fuelPick'))}</label><select id="fuelsel" class="fuelsel">${fuelOpts}</select></div>
<div class="radius">${w(L, 'sortBy', null, 'span', ' class="rlabel" id="slabel"')}<div class="seg sseg" role="group" aria-labelledby="slabel"><button type="button" data-sort="p" aria-pressed="true">${w(L, 'sortCheap')}</button><button type="button" data-sort="d" aria-pressed="false">${w(L, 'sortNear')}</button></div></div>
<p class="nearstatus" aria-live="polite"></p>
<section class="nearres" hidden>
<h2><span class="nearwhere"></span> <span class="unit nearfuel"></span></h2>
<div class="fuels nearfuels" role="group" aria-label="${esc(say(L, 'fuelPick'))}" data-kl="fuelPick"></div>
<ol class="list"></ol>
<p class="morewrap" hidden><button type="button" class="btn ghost nearmore"></button></p>
<p class="note osm" hidden><a href="https://www.openstreetmap.org/copyright" rel="nofollow noopener">${w(L, 'osmCredit')}</a></p>
${w(L, 'nearPrivacy', null, 'p', ' class="note"')}
</section>
</div>`;
}

/**
 * Our own small script (site.js), written here as a plain function and sent to the browser as its source.
 * It switches the language, keeps the visitor's fuel choice, runs the search boxes and the "Near me" box.
 * Every page works without it. It may only use what it is given in D.
 */
function siteMain(D) {
  const U = D.U;
  const G = D.G;
  const R = D.R;
  const tidy = D.tidy;
  const root = document.documentElement;
  const P = (root.getAttribute('lang') || 'en').slice(0, 2);
  let L = P;
  const LOC = { en: 'en-AU', es: 'es-ES', fr: 'fr-FR', pt: 'pt-PT' };
  const fold = (s) => String(s).replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const all = (q, el) => Array.prototype.slice.call((el || document).querySelectorAll(q));
  function word(k, v) {
    let s = U[L] && U[L][k];
    if (s == null) s = U.en[k];
    if (s == null) return '';
    return String(s).replace(/\{(\w+)\}/g, (m, x) => {
      if (!v || v[x] == null) return m;
      const t = v[x];
      return typeof t === 'object' && t.k ? word(t.k) : String(t);
    });
  }
  const vals = (el) => {
    try {
      return JSON.parse(el.getAttribute('data-v') || 'null');
    } catch (x) {
      return null;
    }
  };
  const store = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch (x) {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch (x) {
        /* private mode: the choice lasts for this page only */
      }
    },
  };
  // Directions: the first tap asks which maps app the visitor uses and remembers it; after that every
  // Directions button opens that app with the route to the station already set. Without this script the
  // links are plain Google Maps directions.
  const MAPS = {
    apple: (ll) => 'https://maps.apple.com/?daddr=' + ll + '&dirflg=d',
    google: (ll) => 'https://www.google.com/maps/dir/?api=1&destination=' + ll + '&travelmode=driving',
    waze: (ll) => 'https://waze.com/ul?ll=' + ll + '&navigate=yes',
  };
  const mapsNames = () => ({ apple: word('mapsApple'), google: 'Google Maps', waze: 'Waze' });
  function mapsPick(ll) {
    const old = document.getElementById('maps-pick');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'maps-pick';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', word(ll ? 'mapsPick' : 'mapsChange'));
    const card = document.createElement('div');
    card.className = 'card';
    const h = document.createElement('p');
    h.className = 'h';
    h.textContent = word(ll ? 'mapsPick' : 'mapsChange');
    card.appendChild(h);
    const names = mapsNames();
    const now = store.get('pw-maps');
    Object.keys(MAPS).forEach((k) => {
      const a = document.createElement(ll ? 'a' : 'button');
      if (ll) {
        a.href = MAPS[k](ll);
        a.rel = 'nofollow noopener';
      } else {
        a.type = 'button';
      }
      a.className = 'opt' + (now === k ? ' on' : '');
      a.textContent = names[k];
      a.addEventListener('click', () => {
        store.set('pw-maps', k);
        box.remove();
      });
      card.appendChild(a);
    });
    const note = document.createElement('p');
    note.className = 'n';
    note.textContent = word('mapsNote');
    card.appendChild(note);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'x';
    x.textContent = word('mapsCancel');
    x.addEventListener('click', () => box.remove());
    card.appendChild(x);
    box.appendChild(card);
    box.addEventListener('click', (ev) => {
      if (ev.target === box) box.remove();
    });
    box.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') box.remove();
    });
    document.body.appendChild(box);
    card.querySelector('.opt').focus();
  }
  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a.dir[data-ll]') : null;
    if (!a) return;
    const ll = a.getAttribute('data-ll');
    const pick = store.get('pw-maps');
    if (pick && MAPS[pick]) {
      a.href = MAPS[pick](ll);
      return;
    }
    ev.preventDefault();
    mapsPick(ll);
  });
  const footNav = document.querySelector('footer.site nav');
  if (footNav) {
    const c = document.createElement('a');
    c.href = '#';
    c.setAttribute('data-k', 'mapsChange');
    c.textContent = word('mapsChange');
    c.addEventListener('click', (ev) => {
      ev.preventDefault();
      mapsPick(null);
    });
    footNav.appendChild(c);
  }
  function fuelText(label, kind, lang) {
    const g = lang !== L && G[L] && G[L][kind];
    // "Avtoplin (LPG)" already says it in every language (LPG, GLP and GPL are the same letters).
    if (kind === 'lpg' && /\b(lpg|glp|gpl)\b/i.test(label)) return label;
    return g && fold(label).indexOf(fold(g)) < 0 ? `${label} (${g})` : label;
  }
  function updated(el) {
    const d = new Date(el.getAttribute('datetime'));
    const z = el.getAttribute('data-z');
    const tz = z === 'local' ? undefined : el.getAttribute('data-tz');
    const loc = LOC[L] || L;
    try {
      const day = (x) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(x);
      const today = day(d) === day(new Date());
      const t = new Intl.DateTimeFormat(loc, { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(d);
      const ds = new Intl.DateTimeFormat(loc, { timeZone: tz, day: 'numeric', month: 'long' }).format(d);
      const key = z === 'local' ? (today ? 'updatedLocalToday' : 'updatedLocal') : today ? 'updatedToday' : 'updatedAt';
      el.textContent = word(key, { d: ds, t, z: { k: `z_${z}` } });
    } catch (x) {
      /* an old browser keeps the sentence the page was built with */
    }
  }
  function nameOf(el) {
    const li = el.closest('li');
    const nm = li && li.querySelector('strong');
    return nm ? nm.textContent : '';
  }
  const onLanguage = [];
  // Stats page: one country at a time, chosen from a list. Without this script every country is shown.
  const regSel = document.getElementById('regsel');
  if (regSel) {
    const statsRoot = document.querySelector('.stats');
    const showReg = (id, jump) => {
      const sec = document.getElementById('s-' + id);
      if (!sec) return;
      all('.rstat', statsRoot).forEach((x) => x.classList.toggle('on', x === sec));
      regSel.value = id;
      store.set('pw-statreg', id);
      if (jump) document.getElementById('regs').scrollIntoView();
    };
    const fromHash = () => (/^#s-[a-z]+$/.test(location.hash) ? location.hash.slice(3) : '');
    statsRoot.classList.add('js');
    showReg(fromHash() || store.get('pw-statreg') || regSel.value, false);
    if (!statsRoot.querySelector('.rstat.on')) showReg(regSel.options[0].value, false);
    regSel.addEventListener('change', () => showReg(regSel.value, false));
    window.addEventListener('hashchange', () => {
      if (fromHash()) showReg(fromHash(), true);
    });
  }
  // Stats page: the country comparison in the visitor's choice of currency, per litre or per US gallon.
  // Every figure carries its value in euro cents a litre (data-e); the rates travel with the section.
  const rankBox = document.getElementById('rank');
  if (rankBox && rankBox.getAttribute('data-fx')) {
    let rates = {};
    try {
      rates = JSON.parse(rankBox.getAttribute('data-fx'));
    } catch (err) {
      rates = { EUR: 1 };
    }
    const curSel = document.getElementById('cursel');
    const unitSel = document.getElementById('unitsel');
    const curNames = () => {
      let names = null;
      try {
        names = new Intl.DisplayNames([L], { type: 'currency' });
      } catch (err) {
        names = null;
      }
      all('option', curSel).forEach((o) => {
        let nm = '';
        try {
          nm = names ? names.of(o.value) : '';
        } catch (err) {
          nm = '';
        }
        o.textContent = nm && nm !== o.value ? o.value + ' · ' + nm.charAt(0).toUpperCase() + nm.slice(1) : o.value;
      });
    };
    const paint = () => {
      const cur = rates[curSel.value] > 0 ? curSel.value : 'EUR';
      const per = unitSel.value === 'g' ? 3.785411784 : 1;
      all('.cv', rankBox).forEach((el) => {
        const v = (Number(el.getAttribute('data-e')) / 100) * rates[cur] * per;
        const digits = v < 10 ? (per === 1 ? 3 : 2) : v < 1000 ? 2 : 0;
        let text = '';
        try {
          text = new Intl.NumberFormat(L, { style: 'currency', currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
        } catch (err) {
          text = v.toFixed(digits) + ' ' + cur;
        }
        el.textContent = text;
      });
    };
    const savedCur = store.get('pw-cur');
    if (savedCur && rates[savedCur] > 0) curSel.value = savedCur;
    if (store.get('pw-unit') === 'g') unitSel.value = 'g';
    curNames();
    paint();
    curSel.addEventListener('change', () => {
      store.set('pw-cur', curSel.value);
      paint();
    });
    unitSel.addEventListener('change', () => {
      store.set('pw-unit', unitSel.value);
      paint();
    });
    onLanguage.push(() => {
      curNames();
      paint();
    });
  }
  function apply(l) {
    L = l;
    all('[data-k]').forEach((el) => {
      el.textContent = word(el.getAttribute('data-k'), vals(el));
    });
    all('[data-kp]').forEach((el) => el.setAttribute('placeholder', word(el.getAttribute('data-kp'))));
    all('[data-kl]').forEach((el) => el.setAttribute('aria-label', word(el.getAttribute('data-kl'), Object.assign({ s: nameOf(el) }, vals(el)))));
    all('[data-fuel]').forEach((el) => {
      if (el.getAttribute('data-o') == null) el.setAttribute('data-o', el.textContent);
      el.textContent = fuelText(el.getAttribute('data-o'), el.getAttribute('data-fuel'), el.getAttribute('data-lang') || P);
    });
    all('time[data-z]').forEach(updated);
    root.setAttribute('lang', l);
    all('select.lang').forEach((s) => {
      s.value = l;
    });
    onLanguage.forEach((fn) => fn());
  }
  // Language: a choice made in the header wins, then the browser's languages, then English. Search engines
  // keep the page's own language so each page is found in the language people search in.
  function pick() {
    const s = store.get('pw-lang');
    if (s && U[s]) return s;
    if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent || '')) return P;
    const ls = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (let i = 0; i < ls.length; i++) {
      const b = String(ls[i]).slice(0, 2).toLowerCase();
      if (U[b]) return b;
    }
    return 'en';
  }
  const start = pick();
  all('select.lang').forEach((s) => {
    s.hidden = false;
    s.addEventListener('change', () => {
      store.set('pw-lang', s.value);
      apply(s.value);
    });
  });
  all('.langwrap').forEach((x) => {
    x.hidden = false;
  });
  apply(start);

  // One fuel for the whole site: the chips on place pages and in "Near me" remember the choice.
  const lists = document.querySelector('.lists');
  const chips = all('.fuels [data-pick]');
  function choose(kind) {
    const sec = lists && document.getElementById(`f-${kind}`);
    if (!sec) return false;
    lists.insertBefore(sec, lists.firstChild);
    chips.forEach((c) => {
      if (c.getAttribute('data-pick') === kind) c.setAttribute('aria-current', 'true');
      else c.removeAttribute('aria-current');
    });
    const cnt = document.getElementById('cnt');
    if (cnt && sec.getAttribute('data-v')) {
      cnt.setAttribute('data-v', sec.getAttribute('data-v'));
      cnt.textContent = word('countSell', vals(cnt));
    }
    return true;
  }
  chips.forEach((c) =>
    c.addEventListener('click', (ev) => {
      const k = c.getAttribute('data-pick');
      if (choose(k)) {
        ev.preventDefault();
        store.set('pw-fuel', k);
      }
    }),
  );
  const fav = store.get('pw-fuel');
  if (fav) choose(fav);

  // The place index: every page, and every town, suburb and postcode pointing at its nearest page.
  let wait = null;
  function index() {
    if (!wait) {
      wait = fetch(`${D.base}/places.json`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json();
        })
        .then((d) => {
          const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
          const pages = d.p.map((x) => ({ n: x[0], r: d.r[x[1]][0], url: `${D.base}/${d.r[x[1]][1]}/${x[2] || slug(x[0])}/`, c: x[3], lat: x[4], lng: x[5], k: fold(x[0]) }));
          const alias = [];
          d.t.forEach((x) => x[1].split('|').forEach((nm) => alias.push({ n: nm, p: pages[x[0]], k: fold(nm) })));
          d.c.forEach((x) => x[1].split(' ').forEach((nm) => alias.push({ n: nm, p: pages[x[0]], k: nm, pc: true })));
          return { pages, alias };
        })
        .catch((err) => {
          wait = null;
          throw err;
        });
    }
    return wait;
  }
  function search(ix, q, region) {
    const out = [];
    const seen = {};
    const push = (label, page) => {
      const key = `${page.url}|${label}`;
      if (seen[key] || out.length >= 8) return;
      seen[key] = 1;
      out.push({ label, page });
    };
    const pages = ix.pages.filter((x) => !region || x.r === region);
    const alias = ix.alias.filter((x) => !region || x.p.r === region);
    pages.filter((x) => x.k === q).forEach((x) => push(x.n, x));
    pages.filter((x) => x.k !== q && x.k.indexOf(q) === 0).sort((a, b) => b.c - a.c).forEach((x) => push(x.n, x));
    const nearLabel = (x) => (x.p.k === x.k ? x.n : word('nearPlace', { a: x.n, p: x.p.n }));
    alias.filter((x) => x.k === q).forEach((x) => push(nearLabel(x), x.p));
    // A postcode with no station of its own (2000, central Sydney) goes to the page of the closest postcode.
    // Done per region, as Australia and Portugal both use four digits (2000 is Sydney and Santarém).
    if (/^[0-9]{4,5}$/.test(q)) {
      const best = {};
      alias.forEach((x) => {
        if (!x.pc || x.k.length !== q.length || x.k.slice(0, 2) !== q.slice(0, 2)) return;
        const b = best[x.p.r];
        if (!b || Math.abs(x.k - q) < Math.abs(b.k - q)) best[x.p.r] = x;
      });
      Object.keys(best).forEach((r) => {
        if (best[r].k !== q) push(word('nearPlace', { a: q, p: best[r].p.n }), best[r].p);
      });
    }
    alias.filter((x) => x.k !== q && x.k.indexOf(q) === 0).sort((a, b) => b.p.c - a.p.c).forEach((x) => push(nearLabel(x), x.p));
    if (q.length > 2) pages.filter((x) => x.k.indexOf(q) > 0).sort((a, b) => b.c - a.c).forEach((x) => push(x.n, x));
    return out;
  }
  // Filled in by the Near box below: search round a point, or look an address up first.
  const NEAR = {};
  all('form.find').forEach((f) => {
    if (!window.fetch) return;
    if (!f.hasAttribute('data-pop')) f.hidden = false;
    const i = f.querySelector('input');
    const o = f.querySelector('.hits');
    const m = f.querySelector('.none');
    const want = f.getAttribute('data-region') || '';
    // On a page with the Near box a place is searched round in place; elsewhere it opens the place's page.
    const inPlace = !f.hasAttribute('data-pop') && !!document.getElementById('near');
    let last = [];
    function show() {
      const typed = fold(i.value);
      // A full Portuguese postcode (3230-292) is found by its first four digits.
      const pc = /^([0-9]{4})[- ]?[0-9]{3}$/.exec(typed);
      const q = pc ? pc[1] : typed;
      if (!q) {
        last = [];
        o.innerHTML = '';
        m.hidden = true;
        return Promise.resolve();
      }
      return index().then(
        (ix) => {
          if (fold(i.value) !== typed) return;
          const r = search(ix, q, pc ? 'pt' : want);
          last = r;
          o.innerHTML = r.map((x, j) => `<li><a href="${e(x.page.url)}" data-j="${j}"><span>${e(x.label)}</span><small>${e(word(`rn_${x.page.r}`))}</small></a></li>`).join('');
          m.setAttribute('data-k', 'noMatch');
          m.textContent = word('noMatch');
          m.hidden = r.length > 0;
        },
        () => {
          last = [];
          o.innerHTML = '';
          m.setAttribute('data-k', 'searchFailed');
          m.textContent = word('searchFailed');
          m.hidden = false;
        },
      );
    }
    function pick(x) {
      o.innerHTML = '';
      m.hidden = true;
      i.blur();
      NEAR.at(x.page.lat, x.page.lng, x.label.split(',')[0], false);
    }
    o.addEventListener('click', (ev) => {
      const a = ev.target.closest && ev.target.closest('a[data-j]');
      if (!a || !inPlace || !NEAR.at || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      const x = last[Number(a.getAttribute('data-j'))];
      if (!x) return;
      ev.preventDefault();
      i.value = x.label;
      pick(x);
    });
    function go() {
      const text = i.value.trim();
      if (!text) return Promise.resolve();
      return show().then(() => {
        if (last.length) {
          if (inPlace && NEAR.at) pick(last[0]);
          else location.href = last[0].page.url;
        } else if (inPlace && NEAR.addr) {
          o.innerHTML = '';
          m.hidden = true;
          NEAR.addr(text);
        } else {
          location.href = `${D.site}/?q=${encodeURIComponent(text)}`;
        }
      });
    }
    f.go = go;
    i.addEventListener('input', show);
    i.addEventListener('focus', () => index().catch(() => null));
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      go();
    });
  });
  // The header's search button works where you are: it opens or focuses this page's search box.
  all('a.findlink').forEach((a) =>
    a.addEventListener('click', (ev) => {
      const f = document.querySelector('form.find');
      if (!f || !window.fetch) return;
      ev.preventDefault();
      f.hidden = false;
      f.scrollIntoView({ block: 'center' });
      f.querySelector('input').focus({ preventScroll: true });
    }),
  );

  const n = document.getElementById('near');
  if (!n || !window.fetch) return;
  n.hidden = false;
  const base = n.getAttribute('data-base');
  const btn = n.querySelector('.nearbtn');
  if (!navigator.geolocation) btn.hidden = true;
  const st = n.querySelector('.nearstatus');
  const res = n.querySelector('.nearres');
  const list = res.querySelector('ol');
  const fuelsEl = res.querySelector('.nearfuels');
  const unit = res.querySelector('.nearfuel');
  const where = res.querySelector('.nearwhere');
  const moreWrap = res.querySelector('.morewrap');
  const moreBtn = res.querySelector('.nearmore');
  const osm = res.querySelector('.osm');
  const radiusBtns = all('.rseg button', n);
  const SHOW = 20;
  const cache = {};
  let meta = null;
  let found = null;
  const sortBtns = all('.sseg button', n);
  const fuelSel = n.querySelector('.fuelsel');
  let sort = store.get('pw-sort') === 'd' ? 'd' : 'p';
  sortBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-sort') === sort)));
  let picked = null;
  // Fuels of one family stand in for each other: someone who picked "Diesel" gets a place's own diesel.
  const FAMILY = [['regular', 'e10', 'premium', 'super'], ['diesel', 'premium-diesel', 'b20', 'b10', 'hvo'], ['lpg'], ['e85']];
  const fuelNames = () =>
    all('option', fuelSel).forEach((o) => {
      const t = (G[L] && G[L][o.value]) || (G.en && G.en[o.value]) || o.value;
      o.textContent = t.charAt(0).toUpperCase() + t.slice(1);
    });
  const showFuel = (k) => {
    if (all('option', fuelSel).some((o) => o.value === k)) fuelSel.value = k;
  };
  fuelNames();
  showFuel(store.get('pw-fuel') || 'regular');
  let lastIx = null;
  let at = null;
  let full = false;
  let run = 0;
  let radius = Number(store.get('pw-radius'));
  if (D.radii.indexOf(radius) < 0) radius = D.nr;
  radiusBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-r')) === radius)));
  // A text that follows the language switch: data-k and data-v are redrawn by apply().
  function say2(el, k, v) {
    el.setAttribute('data-k', k);
    el.setAttribute('data-v', v ? JSON.stringify(v) : '');
    el.textContent = word(k, v);
  }
  function status(k, v) {
    if (k) say2(st, k, v);
    else {
      st.removeAttribute('data-k');
      st.textContent = '';
    }
  }
  const area = () => ({ d: `${radius} km`, p: at.p });
  const money = (p, k) => (k === 'cents' ? `${p.toFixed(1)}c` : k === 'pence' ? `${p.toFixed(1)}p` : k === 'peso' ? `$${(p / 100).toFixed(2)}` : k === 'dkk' ? `${(p / 100).toFixed(2).replace('.', ',')} kr.` : k === 'isk' ? `${(p / 100).toFixed(1).replace('.', ',')} kr.` : k === 'cadc' ? `${p.toFixed(1).replace('.', ',')} ¢` : k === 'twd' ? `NT$${(p / 100).toFixed(1)}` : `${(p / 100).toFixed(3).replace('.', ',')} €`);
  function dist(a, b, c, d) {
    const r = Math.PI / 180;
    const x = (d - b) * r * Math.cos(((a + c) / 2) * r);
    const y = (c - a) * r;
    return Math.sqrt(x * x + y * y) * 6371;
  }
  function keys(lat, lng, r) {
    const D2 = meta.tileDeg || 0.5;
    const dl = r / 111;
    const dg = r / Math.max(1, 111.32 * Math.cos((lat * Math.PI) / 180));
    const k = [];
    for (let y = Math.floor((lat - dl) / D2); y <= Math.floor((lat + dl) / D2); y++) for (let x = Math.floor((lng - dg) / D2); x <= Math.floor((lng + dg) / D2); x++) k.push(`${y}_${x}`);
    return k;
  }
  function tile(k) {
    if (!cache[k])
      cache[k] = fetch(`${base}tiles/${k}.json?v=${encodeURIComponent(meta.generatedAt)}`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json();
        })
        .catch(() => {
          delete cache[k];
          return { failed: true };
        });
    return cache[k];
  }
  // Every station with a fresh price inside the search area.
  function find(lat, lng, r) {
    const ks = keys(lat, lng, r).filter((k) => meta.tiles && meta.tiles[k]);
    return Promise.all(ks.map(tile)).then((ts) => {
      const seen = {};
      const rows = [];
      const cut = Date.parse(meta.generatedAt) - 864e6;
      ts.forEach((tl) =>
        (tl.stations || []).forEach((s) => {
          if (seen[s.id]) return;
          seen[s.id] = 1;
          const g = R[s.region];
          const lic = meta.licences && meta.licences[s.region];
          if (!g || !lic || lic.reuse === 'no-republish') return;
          const d = dist(lat, lng, s.lat, s.lng);
          if (d > r) return;
          const pr = {};
          let any = false;
          g.f.forEach((k) => {
            const x = s.prices && s.prices[k];
            if (x && x.p > 0 && !(Date.parse(x.at) < cut)) {
              pr[k] = x;
              any = true;
            }
          });
          if (any) rows.push({ s, d, g, pr });
        }),
      );
      if (!rows.length && ts.some((tl) => tl.failed)) throw new Error('tiles');
      return rows.sort((a, b) => a.d - b.d);
    });
  }
  const limit = (s) => {
    const tg = s.tags || [];
    return tg.indexOf('members-only') >= 0 ? 'membersOnly' : tg.indexOf('permit-required') >= 0 ? 'permitNeeded' : '';
  };
  function reported(at2, g) {
    if (g.fx) return '';
    const d = new Date(at2);
    if (Number.isNaN(d.getTime())) return '';
    const loc = LOC[L] || L;
    try {
      const day = (x) => new Intl.DateTimeFormat('en-CA', { timeZone: g.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(x);
      const t = day(d) === day(new Date())
        ? new Intl.DateTimeFormat(loc, { timeZone: g.tz, hour: 'numeric', minute: '2-digit' }).format(d)
        : new Intl.DateTimeFormat(loc, { timeZone: g.tz, day: 'numeric', month: 'short' }).format(d);
      return `${word('reported')} ${t}`;
    } catch (x) {
      return '';
    }
  }
  // The place page a station is listed on: its town's page, or the page its town points to.
  function pageOf(ix, s) {
    const town = fold(tidy(s.town || ''));
    let best = null;
    let bestD = Infinity;
    const consider = (p) => {
      const d = dist(s.lat, s.lng, p.lat, p.lng);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    };
    if (!ix) return null;
    if (town) {
      ix.pages.forEach((p) => p.r === s.region && (p.k === town || p.k.indexOf(`${town} (`) === 0) && consider(p));
      if (!best) ix.alias.forEach((x) => x.p.r === s.region && x.k === town && consider(x.p));
    }
    if (best) return best;
    ix.pages.forEach((p) => p.r === s.region && consider(p));
    return best && bestD < 40 ? best : null;
  }
  function draw(ix) {
    const first = found[0];
    const kinds = [];
    const labels = {};
    found.forEach((x) =>
      x.g.f.forEach((k) => {
        if (x.pr[k] && kinds.indexOf(k) < 0 && (x.g === first.g || first.g.f.indexOf(k) < 0)) kinds.push(k);
        if (x.pr[k] && !labels[k]) labels[k] = { l: x.g.l[k] || k, g: x.g.g };
      }),
    );
    kinds.sort((a, b) => (first.g.f.indexOf(a) + 99 * (first.g.f.indexOf(a) < 0)) - (first.g.f.indexOf(b) + 99 * (first.g.f.indexOf(b) < 0)));
    lastIx = ix;
    const saved = picked || store.get('pw-fuel');
    const fam = FAMILY.filter((f) => f.indexOf(saved) >= 0)[0] || [];
    const kind = kinds.indexOf(saved) >= 0 ? saved : kinds.filter((k) => fam.indexOf(k) >= 0)[0] || kinds[0];
    say2(where, 'withinOf', area());
    fuelsEl.innerHTML = kinds
      .map((k) => `<button type="button" class="fchip" data-k2="${e(k)}" aria-pressed="${k === kind}"><span data-fuel="${e(k)}" data-o="${e(labels[k].l)}" data-lang="${e(labels[k].g)}">${e(fuelText(labels[k].l, k, labels[k].g))}</span></button>`)
      .join('');
    unit.innerHTML = `<span data-fuel="${e(kind)}" data-o="${e(labels[kind].l)}" data-lang="${e(labels[kind].g)}">${e(fuelText(labels[kind].l, kind, labels[kind].g))}</span>`;
    const rows = found.filter((x) => x.pr[kind]).map((x) => ({ x, p: x.pr[kind].p, at: x.pr[kind].at, doubt: false }));
    const open = rows.filter((r) => !limit(r.x.s));
    if (open.length >= 4) {
      const v = open.map((r) => r.p).sort((a, b) => a - b);
      const m = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
      const low = open.filter((r) => r.p < m * (kind === 'lpg' ? 0.65 : 0.8));
      low.forEach((r) => {
        if (!low.some((o) => o !== r && Math.abs(o.p - r.p) <= r.p * 0.03)) r.doubt = true;
      });
    }
    const sorted = rows.slice().sort(sort === 'p' ? (a, b) => a.p - b.p || a.x.d - b.x.d : (a, b) => a.x.d - b.x.d);
    const shown = full ? sorted : sorted.slice(0, SHOW);
    let best = null;
    rows.forEach((r) => {
      if (!limit(r.x.s) && !r.doubt && (!best || r.p < best.p || (r.p === best.p && r.x.d < best.x.d))) best = r;
    });
    list.innerHTML = shown
      .map((r, i) => {
        const s = r.x.s;
        const name = tidy(s.name || s.brand || s.address || '');
        const lim = limit(s);
        const cheap = r === best && rows.length > 1;
        const km = `${r.x.d < 10 ? r.x.d.toLocaleString(L, { maximumFractionDigits: 1 }) : Math.round(r.x.d).toLocaleString(L)} km`;
        const addr = [tidy(s.address || ''), tidy(s.town || ''), s.state || ''].filter((v, j, a) => v && fold(v) !== fold(name) && a.indexOf(v) === j).join(', ');
        const page = pageOf(ix, s);
        const when = reported(r.at, r.x.g);
        const cc = r.x.g.c || '';
        const flag = cc.length === 2 ? String.fromCodePoint(0x1f1e6 + cc.charCodeAt(0) - 65, 0x1f1e6 + cc.charCodeAt(1) - 65) : '';
        // A station with no town of its own is placed by the nearest town that has a page.
        const nearTo = !s.town && page ? word('nearOnly', { p: page.n }) : '';
        const who = `<strong>${e(name)}</strong>${lim ? `<span class="tag" data-k="${lim}">${e(word(lim))}</span>` : ''}${r.doubt ? `<span class="tag warn" data-k="checkPrice">${e(word('checkPrice'))}</span>` : ''}`
          + `<span class="addr">${e(km)}${addr ? ` · ${e(addr)}` : ''}${nearTo ? ` · ${e(nearTo)}` : ''}</span>${when ? `<span class="when">${e(when)}</span>` : ''}${cheap ? `<span class="when cheap" data-k="cheapestHere">${e(word('cheapestHere'))}</span>` : ''}`;
        return `<li class="st${cheap ? ' first' : ''}"><span class="rk" aria-hidden="true">${i + 1}</span><span class="fl flag" aria-hidden="true">${flag}</span>${page ? `<a class="who" href="${e(page.url)}">${who}</a>` : `<div class="who">${who}</div>`}`
          + `<span class="pp">${e(money(r.p, r.x.g.m))}</span>`
          + `<a class="dir" href="https://www.google.com/maps/dir/?api=1&amp;destination=${s.lat},${s.lng}&amp;travelmode=driving" data-ll="${s.lat},${s.lng}" rel="nofollow noopener" data-kl="directionsTo" aria-label="${e(word('directionsTo', { s: name }))}"><span class="i-pin"></span><span class="dw" data-k="directions">${e(word('directions'))}</span></a></li>`;
      })
      .join('');
    moreWrap.hidden = shown.length >= sorted.length;
    if (!moreWrap.hidden) say2(moreBtn, 'showAll', { n: sorted.length });
    osm.hidden = !at.osm;
    all('button', fuelsEl).forEach((b) =>
      b.addEventListener('click', () => {
        picked = b.getAttribute('data-k2');
        store.set('pw-fuel', picked);
        showFuel(picked);
        draw(ix);
      }),
    );
    res.hidden = false;
  }
  // Search the chosen area round a point. `p` names the centre: a place name, or { k: 'youWord' }.
  function runAt(lat, lng, p, fromOsm, jump) {
    at = { lat, lng, p, osm: !!fromOsm };
    full = false;
    const mine = ++run;
    status('loading');
    return (meta ? Promise.resolve(meta) : fetch(`${base}meta.json?t=${Math.floor(Date.now() / 6e4)}`).then((r) => r.json()).then((x) => (meta = x)))
      .then(() => find(lat, lng, radius))
      .then((rows) => {
        if (mine !== run) return null;
        if (!rows.length) {
          found = null;
          res.hidden = true;
          status('noneIn', area());
          return null;
        }
        found = rows;
        // Without the place list the stations still show, only without links to their pages.
        return index()
          .catch(() => null)
          .then((ix) => {
            if (mine !== run) return;
            status('');
            draw(ix);
            if (jump && res.getBoundingClientRect().top > innerHeight * 0.6) res.scrollIntoView({ block: 'start', behavior: 'smooth' });
          });
      })
      .catch(() => {
        if (mine === run) status('loadFailed');
      });
  }
  NEAR.at = (lat, lng, p, fromOsm) => runAt(lat, lng, p, fromOsm, true);
  // An address that is not a town or postcode: one lookup with OpenStreetMap's Nominatim, only when the
  // visitor presses Go, inside the countries the site covers.
  let lastLookup = 0;
  NEAR.addr = (text) => {
    status('addrLooking');
    const wait2 = Math.max(0, lastLookup + 1100 - Date.now());
    lastLookup = Date.now() + wait2;
    const mine = ++run;
    return new Promise((ok) => setTimeout(ok, wait2))
      .then(() => fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=${D.cc}&accept-language=${L}&q=${encodeURIComponent(text)}`))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((a) => {
        if (mine !== run) return null;
        const x = a && a[0];
        if (!x) {
          res.hidden = true;
          status('addrNone');
          return null;
        }
        return runAt(Number(x.lat), Number(x.lon), x.name || String(x.display_name || text).split(',')[0], true, true);
      })
      .catch(() => {
        if (mine === run) status('addrNone');
      });
  };
  onLanguage.push(() => {
    fuelNames();
    if (found && !res.hidden) draw(lastIx);
  });
  fuelSel.addEventListener('change', () => {
    picked = fuelSel.value;
    store.set('pw-fuel', picked);
    if (found && !res.hidden) draw(lastIx);
  });
  sortBtns.forEach((b) =>
    b.addEventListener('click', () => {
      sort = b.getAttribute('data-sort');
      store.set('pw-sort', sort);
      sortBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (found) draw(lastIx);
    }),
  );
  radiusBtns.forEach((b) =>
    b.addEventListener('click', () => {
      radius = Number(b.getAttribute('data-r'));
      store.set('pw-radius', String(radius));
      radiusBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (at) runAt(at.lat, at.lng, at.p, at.osm, false);
    }),
  );
  moreBtn.addEventListener('click', () => {
    full = true;
    if (found) draw(lastIx);
  });
  function locate(jump) {
    btn.disabled = true;
    status('finding');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        runAt(pos.coords.latitude, pos.coords.longitude, { k: 'youWord' }, false, jump).then(() => {
          btn.disabled = false;
        });
      },
      (err) => {
        status(err && err.code === 1 ? 'denied' : 'failed');
        btn.disabled = false;
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }
  btn.addEventListener('click', () => locate(true));
  // A search sent from another page (?q=...), or, where the visitor already allowed location for this site,
  // their own area straight away. Region pages keep to their region, so they never start on their own.
  const main = document.querySelector('form.find:not([data-pop])');
  const asked = new URLSearchParams(location.search).get('q');
  if (asked && main && main.go) {
    main.querySelector('input').value = asked;
    main.go();
  } else if (navigator.geolocation && navigator.permissions && !document.querySelector('form.find[data-region]')) {
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((p) => {
        if (p.state === 'granted' && !at) locate(false);
      })
      .catch(() => null);
  }
}

/** Each region's country, for the address lookup (ISO 3166 codes, lower case). */
const COUNTRY = { wa: 'au', nsw: 'au', tas: 'au', es: 'es', fr: 'fr', mx: 'mx', pt: 'pt' };

/** site.js as sent to the browser: siteMain's source, run with the texts and region facts it needs. */
export function siteJs() {
  const R = {};
  for (const [id, cfg] of Object.entries(REGIONS)) R[id] = { c: FLAG_COUNTRY[id] || '', m: cfg.money, f: cfg.fuels, l: cfg.labels, g: cfg.lang, tz: cfg.tz, fx: !!(cfg.fixedDaily || cfg.current) };
  const cc = [...new Set(Object.keys(REGIONS).map((id) => COUNTRY[id] || id))].join(',');
  const data = JSON.stringify({ U, G: FUEL_WORDS, R, base: BASE, site: SITE_BASE, cc, radii: NEAR_RADII, nr: NEAR_DEFAULT }).replace(/</g, '\\u003c');
  return `/* Octane Almanac price pages: language, fuel choice, search and "Near me". The pages work without it. */\n(function(){var D=${data};D.tidy=(${makeTidy.toString()})();(${siteMain.toString()})(D);})();\n`;
}

/** The language picker in the header: hidden until site.js runs. */
function langPicker(L) {
  return `<label class="langwrap" hidden><span class="sr" data-k="language">${esc(say(L, 'language'))}</span><select class="lang" hidden>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === L ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
}

function layout({ lang, title, desc, canonical, crumbs, body, modified, noindex = false, data = [], ads = true, root = false }) {
  const L = lang;
  // Structured data for search and answer engines: the breadcrumb trail on every page, plus what the page
  // itself lists (stations, places, the site), always mirroring what a visitor can see on the page.
  const trailLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
  };
  const ld = data.length ? [trailLd, ...data.map((d) => ({ '@context': 'https://schema.org', ...d }))] : trailLd;
  const label = (c) => (c.k ? w(L, c.k) : esc(c.name));
  const trail = crumbs.length > 1
    ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => (i === crumbs.length - 1 ? `<span aria-current="page">${label(c)}</span>` : `<a href="${esc(c.url)}">${label(c)}</a>`)).join('<span class="sep" aria-hidden="true">›</span>')}</nav>`
    : '';
  const og = `${BASE}/og.png`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(canonical)}">`}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${noindex ? '' : `<meta property="og:url" content="${esc(canonical)}">\n`}<meta property="og:type" content="website">
<meta property="og:site_name" content="Octane Almanac">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Octane Almanac: fuel prices, cheapest station near you">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${og}">
<meta property="article:modified_time" content="${esc(modified)}">
<meta name="theme-color" content="#101820" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101820" media="(prefers-color-scheme: dark)">
<link rel="icon" type="image/png" sizes="192x192" href="${SITE_BASE}/favicon.png">
<link rel="apple-touch-icon" href="${SITE_BASE}/apple-touch-icon.png">
<link rel="stylesheet" href="${BASE}/style.css?v=${assetV()}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<script src="${BASE}/site.js?v=${assetV()}" defer></script>
${ADSENSE_CLIENT && ads ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>\n` : ''}</head>
<body>
${w(L, 'skip', null, 'a', ' class="skip" href="#main"')}
<header class="top"><div class="bar">
<a class="brand" href="${SITE_BASE}/"${root ? ' aria-current="page"' : ''}>${MARK}<span>Octane Almanac</span></a>
<nav class="menu">${langPicker(L)}<a class="home" href="${BASE}/">${w(L, 'home')}</a><a class="statlink" href="${BASE}/stats/">${w(L, 'statsNav')}</a><a class="findlink" href="${BASE}/#find" aria-label="${esc(say(L, 'find'))}" data-kl="find">${ICON_SEARCH}${w(L, 'find')}</a></nav>
</div></header>
<main id="main" tabindex="-1">
${trail}
${body}
</main>
<footer class="site"><div class="bar">
<a class="brand" href="${SITE_BASE}/">${MARK}<span>Octane Almanac</span></a>
<nav aria-label="Footer"><a href="${BASE}/">${w(L, 'home')}</a><a href="${SITE_BASE}/#app">${w(L, 'appShort')}</a><a href="${SITE_BASE}/#support">${w(L, 'support')}</a><a href="${SITE_BASE}/privacy.html">${w(L, 'privacy')}</a><a href="${SITE_BASE}/terms.html">${w(L, 'terms')}</a><a href="${SITE_BASE}/data-licences.html">${w(L, 'licences')}</a></nav>
</div></footer>
</body>
</html>
`;
}

function credit(id, cfg, licence, now) {
  if (!licence) return '';
  const L = cfg.lang;
  const reuse = licence.reuse === 'cc' || licence.reuse === 'open' ? ` ${w(L, 'reuse')}` : '';
  return `<section class="credit">
<p>${updatedTag(L, now, cfg)}${checkedTag(L, id)}</p>
<p>${/^(Data source|Source|Fonte|Fuente)\s?:/.test(licence.attribution) ? '' : `<strong>${w(L, 'source')}:</strong> `}${esc(licence.attribution)}. <strong>${w(L, 'licence')}:</strong> <a href="${esc(licence.url)}" rel="nofollow">${esc(licence.licence)}</a>.${reuse}</p>
${id === 'mx' ? w(L, 'mxPlaces', null, 'p') : id === 'si' ? w(L, 'siPlaces', null, 'p') : ''}
${w(L, cfg.company ? 'disclaimerCompany' : 'disclaimer', null, 'p')}
</section>`;
}

/** The facts of one place that region pages and neighbours also need. */
function summarise(place, cfg, cutoff) {
  const fuels = [];
  for (const kind of cfg.fuels) {
    const rows = ranked(place.stations, kind, cutoff);
    const good = markDoubts(rows, kind);
    if (good.length >= 2) fuels.push({ kind, label: cfg.labels[kind] ?? kind, rows, good, min: good[0], avg: mean(good) });
    if (fuels.length === MAX_FUELS) break;
  }
  return fuels;
}

/** "365 stations, 361 sell Unleaded 91": said once, under the heading, for the fuel shown first. */
export function countVars(place, f, cfg) {
  return { n: place.stations.length.toLocaleString(cfg.locale), k: f.rows.length.toLocaleString(cfg.locale), f: f.label };
}

function stationRow(r, rank, cfg, now, best, ties = 1) {
  const L = cfg.lang;
  const lim = restriction(r.s);
  const tag = (lim ? w(L, lim, null, 'span', ' class="tag"') : '') + (r.doubt ? w(L, 'checkPrice', null, 'span', ' class="tag warn"') : '');
  // Western Australia fixes prices for the day and Mexico's source gives no report time: no time is shown.
  const time = cfg.fixedDaily || cfg.current ? '' : `<span class="when">${w(L, 'reported')} ${esc(when(r.at, cfg, now))}</span>`;
  const name = stationName(r.s);
  // When several stations share the lowest price (the rule where prices are capped), the first row says so
  // instead of naming one station as the cheapest.
  const kick = !best ? '' : ties > 1 ? w(L, 'bestTie', { n: ties.toLocaleString(cfg.locale) }, 'span', ' class="kick"') : w(L, 'bestNow', null, 'span', ' class="kick"');
  return `<li class="st${best ? ' first' : ''}"><span class="rk" aria-hidden="true">${rank}</span><span class="fl flag" aria-hidden="true">${flagOf(FLAG_COUNTRY[r.s.region] || '')}</span><div class="who">${kick}<strong>${esc(name)}</strong>${tag}<span class="addr">${esc(stationAddress(r.s))}</span>${time}</div><span class="pp">${esc(money(r.p, cfg.money))}</span><a class="dir" href="${mapsUrl(r.s)}" data-ll="${r.s.lat},${r.s.lng}" rel="nofollow noopener" aria-label="${esc(say(L, 'directionsTo', { s: name }))}" data-kl="directionsTo"><span class="i-pin"></span>${w(L, 'directions', null, 'span', ' class="dw"')}</a></li>`;
}

function placePage(id, place, ctx) {
  const { cfg, licence, now, regionUrl, nearby } = ctx;
  const t = ctx.t;
  const L = cfg.lang;
  const fuels = place.fuels;
  const main = fuels[0];
  const url = `${regionUrl}${place.slug}/`;
  const title = ctx.delayed ? say(L, 'lastPrices', { p: place.name + ', ' + cfg.name }) + ' | Octane Almanac' : t.title(`${place.name}, ${cfg.name}`);
  const descTies = main.good.filter((r) => r.p === main.min.p).length;
  const descFull = ctx.delayed ? say(L, 'delayed') : t.desc(main.label, money(main.min.p, cfg.money), place.name, stationName(main.min.s), place.stations.length);
  const desc = descTies > 1 ? descFull.replace(` (${stationName(main.min.s)})`, '') : descFull;
  // One compact row of fuel chips with the cheapest price each: they jump to (and with site.js, choose) a list.
  const chips = fuels.map((f, i) => `<a class="fchip" href="#f-${f.kind}" data-pick="${f.kind}"${i === 0 ? ' aria-current="true"' : ''}>${fuelLabel(f)}<b>${esc(money(f.min.p, cfg.money))}</b></a>`).join('');
  const tables = fuels.map((f) => {
    let cut = Math.min(MAX_ROWS, f.rows.length);
    while (cut < f.rows.length && cut < MAX_ROWS * 4 && f.rows[cut].p === f.rows[cut - 1].p) cut += 1;
    const rows = f.rows.slice(0, cut);
    const ties = f.good.filter((r) => r.p === f.min.p).length;
    const row = (r, i) => stationRow(r, i + 1, cfg, ctx.buildTime, !ctx.delayed && r === f.min, ties);
    const top = rows.slice(0, TOP).map(row).join('\n');
    const rest = rows.slice(TOP);
    const more = rest.length
      ? `<details class="more"><summary>${w(L, 'showAll', { n: f.rows.length.toLocaleString(cfg.locale) })}</summary><ol class="list">${rest.map((r, i) => row(r, TOP + i)).join('\n')}</ol>${f.rows.length > cut ? w(L, 'capped', { k: cut }, 'p', ' class="note"') : ''}</details>`
      : '';
    return `<section class="fuel" id="f-${f.kind}" data-v="${esc(JSON.stringify(countVars(place, f, cfg)))}">
<h2>${fuelLabel(f)} ${w(L, 'perLitre', null, 'span', ' class="unit"')}</h2>
<ol class="list">
${top}
</ol>
${more}
</section>`;
  }).join('\n');
  const leadVars = { f: main.label, p: place.name, price: money(main.min.p, cfg.money), s: stationName(main.min.s) };
  const mainTies = main.good.filter((r) => r.p === main.min.p).length;
  // Compare the same grade at accessible prices. Do not send a driver to a
  // different grade or a remote town just because it is next in the index.
  const alternatives = nearby.filter(q => km(place.lat, place.lng, q.lat, q.lng) <= 35)
    .map(q => ({ q, fuel: q.fuels.find(f => f.kind === main.kind) }))
    .filter(({ fuel }) => fuel && fuel.min.s.id !== main.min.s.id).slice(0, 3);
  const cost = f => esc(amount(f.min.p * FILL_LITRES, cfg.money));
  const compare = alternatives.length ? `<section class="panel fill-compare">
<h2>${w(L, 'compareFill', { f: main.label })}</h2>
<dl><div><dt>${esc(place.name)}</dt><dd>${cost(main)}</dd></div>
${alternatives.map(({ q, fuel }) => `<div><dt><a href="../${q.slug}/#f-${main.kind}">${esc(q.name)}</a></dt><dd>${cost(fuel)}</dd></div>`).join('')}
</dl>${w(L, 'compareNote', null, 'p', ' class="note"')}</section>` : '';
  let lead = `<p class="lead">${mainTies > 1 ? w(L, 'leadTie', { f: main.label, p: place.name, price: money(main.min.p, cfg.money), n: mainTies.toLocaleString(cfg.locale) }) : w(L, 'lead', leadVars)}`;
  const gap = (main.avg - main.min.p) * FILL_LITRES;
  if (main.good.length >= 3 && gap >= 50) lead += ` ${w(L, 'saving', { n: main.good.length.toLocaleString(cfg.locale), avg: money(main.avg, cfg.money), save: amount(gap, cfg.money) })}`;
  if (main.good.length < main.rows.length) lead += ` ${w(L, 'leftOut')}`;
  lead += '</p>';
  if (ctx.delayed) lead = '';
  let tomorrow = '';
  if (cfg.fixedDaily) {
    const lines = [];
    for (const f of fuels.slice(0, 3)) {
      const both = f.good.filter((r) => r.s.tomorrow && r.s.tomorrow[f.kind] > 0);
      if (both.length < 2) continue;
      const avgT = both.reduce((a, r) => a + r.s.tomorrow[f.kind], 0) / both.length;
      const d = avgT - mean(both);
      const bestT = both.slice().sort((a, b) => a.s.tomorrow[f.kind] - b.s.tomorrow[f.kind])[0];
      const key = Math.abs(d) < 0.05 ? 'tomorrowSame' : d > 0 ? 'tomorrowUp' : 'tomorrowDown';
      lines.push(w(L, key, { f: f.label, avg: money(avgT, cfg.money), d: `${Math.abs(d).toFixed(1)}c`, min: money(bestT.s.tomorrow[f.kind], cfg.money), s: stationName(bestT.s) }, 'li'));
    }
    if (lines.length) tomorrow = `<section class="panel">${w(L, 'tomorrowH', { p: place.name }, 'h2')}<ul>${lines.join('')}</ul><p><a href="../tomorrow/">${w(L, 'tmrLink', { r: { k: `rn_${id}` } })}</a></p></section>`;
  }
  const near = `<section class="nearby">${nearby.length ? `${w(L, 'nearby', null, 'h2')}<nav class="chips">${nearby.map((n) => `<a class="chip" href="../${n.slug}/">${esc(n.name)}</a>`).join('')}</nav>` : ''}<a class="btn ghost" href="../">${w(L, 'allIn', { r: { k: `rn_${id}` } })}${ICON_ARROW}</a></section>`;
  const app = cfg.app ? `<p class="app">${w(L, 'app')} <a href="${APP_STORE}">${w(L, 'appLink')}</a>.</p>` : '';
  const fixed = cfg.fixedDaily ? w(L, 'fixed', null, 'p', ' class="note"') : cfg.capped ? w(L, 'capNote', null, 'p', ' class="note"') : cfg.company ? w(L, 'companyNote', null, 'p', ' class="note"') + (cfg.slug === 'denmark' ? w(L, 'dkOnly', null, 'p', ' class="note"') : cfg.slug === 'united-kingdom' ? w(L, 'ukOnly', null, 'p', ' class="note"') : cfg.slug === 'taiwan' ? w(L, 'twOnly', null, 'p', ' class="note"') : '') : cfg.sourceNote ? w(L, cfg.sourceNote, null, 'p', ' class="note"') : '';
  const body = `<div class="head">
<h1>${flagTag(id)}${w(L, ctx.delayed ? 'lastPrices' : 'h1', { p: place.name })}</h1>
<p class="meta">${w(L, 'countSell', countVars(place, main, cfg), 'span', ' id="cnt"')}</p>
<p class="meta">${ctx.delayed ? w(L, 'delayed', null, 'strong', ' class="cov part"') + '<br>' : ''}${updatedTag(L, now, cfg)}${checkedTag(L, id)}</p>
</div>
${searchBox(L, '', true)}
<nav class="fuels" aria-label="${esc(say(L, 'cheapestFuel'))}" data-kl="cheapestFuel">${chips}</nav>
<div class="cols">
<div class="lists">
${tables}
</div>
<aside class="side">
<section class="sum">${lead}${fixed}</section>
${compare}
${tomorrow}
${near}
${app}
${credit(id, cfg, licence, now)}
</aside>
</div>`;
  const crumbs = [{ name: say(L, 'home'), k: 'home', url: `${BASE}/` }, { name: cfg.name, k: `rn_${id}`, url: regionUrl }, { name: place.name, url }];
  const country = cfg.country ?? cfg.locale.split('-')[1];
  const stationsLd = {
    '@type': 'ItemList', name: `${main.label}: ${place.name}`, itemListOrder: 'https://schema.org/ItemListOrderAscending',
    numberOfItems: main.rows.length,
    itemListElement: main.rows.slice(0, TOP).map((r, i) => ({
      '@type': 'ListItem', position: i + 1,
      item: {
        '@type': 'GasStation', name: stationName(r.s),
        address: { '@type': 'PostalAddress', streetAddress: tidyText(r.s.address).replace(/[\s,;.]+$/, '') || undefined, addressLocality: tidyText(r.s.town) || place.name, postalCode: r.s.postcode || undefined, addressCountry: country },
        geo: { '@type': 'GeoCoordinates', latitude: r.s.lat, longitude: r.s.lng },
      },
    })),
  };
  return layout({ lang: L, title, desc, canonical: url, crumbs, body, modified: now.toISOString(), data: [stationsLd], ads: !NO_ADS.has(id) });
}

/** First letter for the A to Z index, without accents ("Ávila" goes under A). */
function letterOf(name) {
  const c = slugify(name).charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}

/**
 * "Fuel prices tomorrow in Western Australia": for regions whose stations fix tomorrow's price in advance
 * (cfg.fixedDaily). Lists the cheapest stations tomorrow for the first three fuels and the cheapest places,
 * with today's price beside each. Before the prices come out (2:30pm Perth time) it shows today's prices with
 * a note, so the address always answers.
 */
function tomorrowPage(id, places, all, ctx) {
  const { cfg, t, licence, now, regionUrl } = ctx;
  const L = cfg.lang;
  const url = `${regionUrl}tomorrow/`;
  const city = places.slice().sort((a, b) => b.stations.length - a.stations.length)[0];
  const next = new Date(now.getTime() + 86400000);
  const day = new Intl.DateTimeFormat(cfg.locale, { timeZone: cfg.tz, weekday: 'long', day: 'numeric', month: 'long' }).format(next);
  const fuels = all.fuels.slice(0, 3).map((f) => {
    const rows = f.good.filter((r) => r.s.tomorrow && r.s.tomorrow[f.kind] > 0)
      .map((r) => ({ s: r.s, p: r.s.tomorrow[f.kind], today: r.p }))
      .sort((a, b) => a.p - b.p);
    return { ...f, trows: rows };
  });
  const ready = fuels.length && fuels[0].trows.length >= 2;
  const lists = fuels.map((f) => {
    const rows = (ready ? f.trows : f.good.map((r) => ({ s: r.s, p: r.p }))).slice(0, MAX_ROWS);
    if (rows.length < 2) return '';
    const row = (r, i) => stationRow(r, i + 1, cfg, now, !ready && i === 0).replace('</div><span class="pp">',
      r.today ? `${w(L, 'tmrToday', { v: money(r.today, cfg.money) }, 'span', ' class="when"')}</div><span class="pp">` : '</div><span class="pp">');
    const top = rows.slice(0, TOP).map(row).join('\n');
    const rest = rows.slice(TOP);
    const all2 = ready ? f.trows.length : f.good.length;
    const more = rest.length ? `<details class="more"><summary>${w(L, 'showAll', { n: all2.toLocaleString(cfg.locale) })}</summary><ol class="list">${rest.map((r, i) => row(r, TOP + i)).join('\n')}</ol></details>` : '';
    return `<section class="fuel" id="f-${f.kind}"><h2>${fuelLabel(f)} ${w(L, 'perLitre', null, 'span', ' class="unit"')}</h2><ol class="list">\n${top}\n</ol>${more}</section>`;
  }).join('\n');
  // The average move and the cheapest station tomorrow, for each fuel (the same lines as on a place page).
  const lines = !ready ? [] : fuels.filter((f) => f.trows.length >= 2).map((f) => {
    const avgT = mean(f.trows);
    const d = avgT - mean(f.trows.map((r) => ({ p: r.today })));
    const key = Math.abs(d) < 0.05 ? 'tomorrowSame' : d > 0 ? 'tomorrowUp' : 'tomorrowDown';
    return w(L, key, { f: f.label, avg: money(avgT, cfg.money), d: `${Math.abs(d).toFixed(1)}c`, min: money(f.trows[0].p, cfg.money), s: stationName(f.trows[0].s) }, 'li');
  });
  const mainKind = fuels[0] ? fuels[0].kind : cfg.fuels[0];
  const ranked2 = !ready ? [] : places.map((p) => {
    const f = p.fuels.find((x) => x.kind === mainKind);
    const ps = f ? f.good.filter((r) => r.s.tomorrow && r.s.tomorrow[mainKind] > 0).map((r) => r.s.tomorrow[mainKind]) : [];
    return ps.length >= 2 ? { p, min: Math.min(...ps) } : null;
  }).filter(Boolean).sort((a, b) => a.min - b.min).slice(0, 12);
  const placesHtml = ranked2.length >= 5 ? `<section><h2>${w(L, 'tmrPlaces')} <span class="unit">${fuelLabel(fuels[0])}</span></h2>
<ol class="rank">${ranked2.map((x, i) => `<li><a href="../${x.p.slug}/"><span class="rk" aria-hidden="true">${i + 1}</span><span class="nm">${esc(x.p.name)}</span><span class="pp">${w(L, 'from', null, 'small')}${esc(money(x.min, cfg.money))}</span></a></li>`).join('')}</ol></section>` : '';
  const body = `<div class="head">
${w(L, 'tmrH1', { r: { k: `rn_${id}` } }, 'h1')}
${ready ? w(L, 'tmrLead', { d: day }, 'p', ' class="lead"') : w(L, 'tmrNotYet', null, 'p', ' class="lead"')}
<p class="meta">${ctx.delayed ? w(L, 'delayed', null, 'strong', ' class="cov part"') + '<br>' : ''}${updatedTag(L, now, cfg)}${checkedTag(L, id)}</p>
</div>
<div class="cols">
<div class="lists">
${lists}
</div>
<aside class="side">
${lines.length ? `<section class="panel">${w(L, 'tomorrowH', { p: { k: `rn_${id}` } }, 'h2')}<ul>${lines.join('')}</ul></section>` : ''}
${placesHtml}
<section class="nearby"><a class="btn ghost" href="../">${w(L, 'allIn', { r: { k: `rn_${id}` } })}${ICON_ARROW}</a></section>
${credit(id, cfg, licence, now)}
</aside>
</div>`;
  const crumbs = [{ name: say(L, 'home'), k: 'home', url: `${BASE}/` }, { name: cfg.name, k: `rn_${id}`, url: regionUrl }, { name: say(L, 'tmrLink', { r: cfg.name }), url }];
  const first = fuels[0];
  const listLd = ready && first ? {
    '@type': 'ItemList', name: `${first.label}: ${t.tmrTitle(city.name, cfg.name).replace(/ \| Octane Almanac$/, '')}`, itemListOrder: 'https://schema.org/ItemListOrderAscending',
    numberOfItems: first.trows.length,
    itemListElement: first.trows.slice(0, TOP).map((r, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'GasStation', name: stationName(r.s), geo: { '@type': 'GeoCoordinates', latitude: r.s.lat, longitude: r.s.lng } } })),
  } : null;
  return layout({ lang: L, title: t.tmrTitle(city.name, cfg.name), desc: t.tmrDesc(city.name, cfg.name, all.stations.length.toLocaleString(cfg.locale)), canonical: url, crumbs, body, modified: now.toISOString(), data: listLd ? [listLd] : [], ads: !NO_ADS.has(id) });
}

function regionPage(id, places, total, ctx) {
  const { cfg, t, licence, now, regionUrl, dataBase } = ctx;
  const L = cfg.lang;
  const mainKind = cfg.fuels[0];
  const mainFuel = { kind: mainKind, label: cfg.labels[mainKind] };
  const cheap = places.filter((p) => p.stations.length >= 5 && p.fuels[0].kind === mainKind && p.fuels[0].good.length >= 4)
    .slice().sort((a, b) => a.fuels[0].avg - b.fuels[0].avg).slice(0, 10);
  const cheapHtml = !ctx.delayed && !cfg.capped && cheap.length >= 5 ? `<section><h2>${w(L, 'cheapPlaces')} <span class="unit">${fuelLabel(mainFuel)}</span></h2>
<ol class="rank">${cheap.map((p, i) => `<li><a href="${p.slug}/"><span class="rk" aria-hidden="true">${i + 1}</span><span class="nm"><span>${flagTag(id)}${esc(p.name)}</span>${nearBig(p, places) ? w(L, 'nearOnly', { p: nearBig(p, places).name }, 'small') : ''}${w(L, 'avgIs', { v: money(p.fuels[0].avg, cfg.money) }, 'small')}</span><span class="pp">${w(L, 'from', null, 'small')}${esc(money(p.fuels[0].min.p, cfg.money))}</span></a></li>`).join('')}</ol></section>` : '';
  const groups = new Map();
  for (const p of places) {
    const l = letterOf(p.name);
    if (!groups.has(l)) groups.set(l, []);
    groups.get(l).push(p);
  }
  const letters = [...groups.keys()].sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
  const az = places.length > 24 ? `<nav class="az" aria-label="${esc(say(L, 'jump'))}" data-kl="jump">${letters.map((l) => `<a href="#l-${l === '#' ? 'other' : l}">${l}</a>`).join('')}</nav>` : '';
  // A to Z rows are kept small (one link, the count and the price) because big regions list over 1,000 places.
  const lists = letters.map((l) => `<section class="letter" id="l-${l === '#' ? 'other' : l}"><h3>${l}</h3><ul class="rows">${groups.get(l).map((p) => {
    const f = p.fuels.find((x) => x.kind === mainKind) ?? p.fuels[0];
    const other = f.kind === mainKind ? '' : ` <small data-fuel="${f.kind}">${esc(f.label)}</small>`;
    return `<li><a href="${p.slug}/">${esc(p.name)}${other}<i>${p.stations.length.toLocaleString(cfg.locale)}</i><b>${esc(money(f.min.p, cfg.money))}</b></a></li>`;
  }).join('')}</ul></section>`).join('\n');
  const body = `<div class="head">
<h1>${flagTag(id)}${w(L, ctx.delayed ? 'lastPrices' : 'regionH1', { [ctx.delayed ? 'p' : 'r']: { k: `rn_${id}` } })}</h1>
${w(L, 'regionLead', { n: total.toLocaleString(cfg.locale), k: places.length.toLocaleString(cfg.locale) }, 'p', ' class="lead"')}
<p class="meta">${ctx.delayed ? w(L, 'delayed', null, 'strong', ' class="cov part"') + '<br>' : ''}${updatedTag(L, now, cfg)}${checkedTag(L, id)}</p>
${cfg.fixedDaily ? `<p><a class="btn ghost" href="tomorrow/">${w(L, 'tmrLink', { r: { k: `rn_${id}` } })}${ICON_ARROW}</a></p>` : ''}
</div>
${searchBox(L, id)}
${nearBox(L, dataBase)}
${cfg.app ? `<p class="app">${w(L, 'app')} <a href="${APP_STORE}">${w(L, 'appLink')}</a>.</p>` : ''}
${cheapHtml}
<section class="all"><h2>${w(L, 'aToZ')} <span class="unit">${fuelLabel(mainFuel)}</span></h2>
${w(L, 'legend', null, 'p', ' class="note"')}
${az}
${lists}
</section>
${credit(id, cfg, licence, now)}`;
  const crumbs = [{ name: say(L, 'home'), k: 'home', url: `${BASE}/` }, { name: cfg.name, k: `rn_${id}`, url: regionUrl }];
  const placesLd = {
    '@type': 'ItemList', name: t.regionTitle(cfg.name).replace(/ \| Octane Almanac$/, ''), numberOfItems: places.length,
    itemListElement: places.slice().sort((a, b) => b.stations.length - a.stations.length).slice(0, 30)
      .map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: `${regionUrl}${p.slug}/` })),
  };
  return layout({ data: [placesLd], ads: !NO_ADS.has(id), lang: L, title: t.regionTitle(cfg.name), desc: t.regionDesc(cfg.name, total.toLocaleString(cfg.locale), places.length.toLocaleString(cfg.locale)), canonical: regionUrl, crumbs, body, modified: now.toISOString() });
}

function regionGrid(cards, L) {
  return cards.map((c) => `<li><a class="region" href="${c.regionUrl}">
${FLAG_COUNTRY[c.id] ? `<span class="code flag" aria-hidden="true">${flagOf(FLAG_COUNTRY[c.id])}</span>` : `<span class="code">${CODES[c.id] ?? esc(c.id.toUpperCase())}</span>`}
<span class="rname">${w(L, `rn_${c.id}`)}<small>${c.delayed ? w(L, 'delayed') + '<br>' : ''}${w(L, 'nStations', { n: c.stations.toLocaleString('en-US') })} · ${w(L, 'placesCount', { k: c.places.toLocaleString('en-US') })}</small></span>
<span class="board">${c.fuels.slice(0, 2).map((f) => `<span class="line"><span class="fuel" data-fuel="${f.kind}" data-lang="${c.cfg.lang}">${esc(f.label)}</span><span class="digits">${esc(money(f.avg, c.cfg.money))}</span></span>`).join('')}</span>
<span class="go">${ICON_ARROW}</span>
</a></li>`).join('\n');
}

/** The two biggest places of each region, biggest first: the "Popular places" chips. */
function popularChips(cards) {
  return cards.flatMap((c) => c.top.map((p) => ({ ...p, url: `${c.regionUrl}${p.slug}/` })))
    .sort((a, b) => b.stations - a.stations).slice(0, 12)
    .map((p) => `<a class="chip" href="${p.url}">${esc(p.name)}</a>`).join('');
}

function missingPrices(ids, language) {
  return ids.map(id => w(language, 'outage', { r: { k: 'rn_' + id } }, 'p', ' class="note" role="status"')).join('');
}

function homePage(cards, total, now, dataBase, outages) {
  const L = 'en';
  const t = T.en;
  const popular = popularChips(cards);
  const body = `<section class="hero">
${w(L, 'indexH1', null, 'h1')}
${w(L, 'indexLead', { n: total, k: cards.length }, 'p', ' class="lead"')}
${searchBox(L, '')}
${nearBox(L, dataBase)}
${missingPrices(outages, L)}
${w(L, 'popular', null, 'p', ' class="poplabel"')}
<nav class="chips">${popular}</nav>
</section>
<ul class="trust">${w(L, 'trust1', null, 'li')}${w(L, 'trust2', null, 'li')}${w(L, 'trust3', null, 'li')}</ul>
<section><h2>${w(L, 'regions')} ${w(L, 'perLitreAvg', null, 'span', ' class="unit"')}</h2>
<ul class="regions">
${regionGrid(cards, L)}
</ul></section>
<p class="app">${w(L, 'appHome')} <a href="${APP_STORE}">${w(L, 'appHomeLink')}</a>.</p>
<section class="credit"><p>${updatedTag(L, now, null)}</p>${w(L, 'disclaimer', null, 'p')}</section>`;
  return layout({ lang: L, title: t.indexTitle, desc: t.indexDesc(total), canonical: `${BASE}/`, crumbs: [{ name: say(L, 'home'), k: 'home', url: `${BASE}/` }], body, modified: now.toISOString() });
}

/**
 * The site's front door at the domain root (Tyler, 13 Nov 2026: the old app support page "makes it feel like
 * the site is unfinished"). Same header, footer, style and site.js as the price pages: search, "Show stations
 * near me", popular places, the cheapest price right now in each region's biggest city, every region with live
 * averages, the iPhone app with Perth's real price today and tomorrow, and help and support (the app's App
 * Store Support URL points here, #support). site/index.html is only the fallback for a run without prices.
 */
function rootPage(cards, total, now, dataBase, appPlace, outages) {
  const L = 'en';
  const t = T.en;
  const best = cards.filter((c) => !c.delayed && c.top[0] && c.top[0].p > 0).map((c) => ({ c, p: c.top[0] }));
  const rows = (best.length > 6 ? best.filter((x) => x.c.id !== 'tas') : best).slice(0, 6);
  const today = rows.length >= 4 ? `<aside class="today" aria-labelledby="today-h">
${w(L, 'bestNow', null, 'h2', ' id="today-h"')}
<ol>
${rows.map(({ c, p }) => `<li><a href="${c.regionUrl}${p.slug}/"><span class="where"><b>${esc(p.name)}</b><small data-fuel="${p.kind}" data-lang="${c.cfg.lang}">${esc(p.label)}</small></span><span class="digits">${esc(money(p.p, c.cfg.money))}</span></a></li>`).join('\n')}
</ol>
${w(L, 'bestNowNote', null, 'p', ' class="tnote"')}
</aside>` : '';
  let board = '';
  if (appPlace) {
    const a = appPlace;
    const second = a.tomorrow > 0
      ? `<div class="sign2 tmr"><b>${esc(money(a.tomorrow, a.money).replace(/c$/, ''))}</b>${w(L, 'tomorrow')}</div>`
      : `<div class="sign2 tmr"><b>${esc(money(a.avg, a.money).replace(/c$/, ''))}</b>${w(L, 'average')}</div>`;
    board = `<div class="appboard">
${w(L, 'appBoardH', { f: a.label, p: a.name }, 'p', ' class="bh"')}
<div class="signs2">
<div class="sign2"><b>${esc(money(a.today, a.money).replace(/c$/, ''))}</b>${w(L, 'today')}</div>
${second}
</div>
${w(L, 'appBoardNote', null, 'p', ' class="cap"')}
<a class="see" href="${a.url}">${w(L, 'seeAll', { p: a.name })}${ICON_ARROW}</a>
</div>`;
  }
  const q = (n, link) => `<details${n === 1 ? ' open' : ''}><summary>${w(L, `faq${n}q`)}</summary>${w(L, `faq${n}a`, n === 1 ? { r: { k: 'regionList' }, a: { k: 'appList' } } : null, 'p')}${link ? `<p><a href="${link[1]}">${w(L, link[0])}</a></p>` : ''}</details>`;
  const body = `<section class="hero home">
<div class="intro">
<p class="edition">Octane Almanac <span>formerly Pumpwise</span></p>
${w(L, 'rootH1', null, 'h1')}
${w(L, 'indexLead', { n: total, k: cards.length }, 'p', ' class="lead"')}
${searchBox(L, '')}
${nearBox(L, dataBase)}
${missingPrices(outages, L)}
${w(L, 'popular', null, 'p', ' class="poplabel"')}
<nav class="chips" aria-label="${esc(say(L, 'popular'))}" data-kl="popular">${popularChips(cards)}</nav>
</div>
${today}
</section>
<ul class="trust">${w(L, 'trust1', null, 'li')}${w(L, 'trust2', null, 'li')}${w(L, 'trust3', null, 'li')}</ul>
<section><h2>${w(L, 'regions')} ${w(L, 'perLitreAvg', null, 'span', ' class="unit"')}</h2>
<ul class="regions">
${regionGrid(cards, L)}
</ul></section>
<section class="appcard" id="app" aria-labelledby="app-h">
<div class="apptext">
${w(L, 'appH', null, 'h2', ' id="app-h"')}
${w(L, 'appLead', null, 'p', ' class="lead"')}
<ul class="ticks">${w(L, 'appB1', null, 'li')}${w(L, 'appB2', null, 'li')}${w(L, 'appB3', null, 'li')}</ul>
<a class="btn" href="${APP_STORE}">${w(L, 'appLink')}${ICON_ARROW}</a>
${w(L, 'appWhere', { a: { k: 'appList' }, k: cards.length }, 'p', ' class="note"')}
</div>
${board}
</section>
<section class="support" id="support" aria-labelledby="support-h">
<div class="contact">
${w(L, 'supportH', null, 'h2', ' id="support-h"')}
${w(L, 'supportLead', null, 'p')}
<a class="btn" href="mailto:${SUPPORT_EMAIL}?subject=Octane Almanac">${ICON_MAIL}<span>${SUPPORT_EMAIL}</span></a>
<p class="note">${w(L, 'independent')} <a href="${SITE_BASE}/data-licences.html">${w(L, 'sourcesLink')}</a></p>
</div>
<div class="faq">
${w(L, 'faqH', null, 'h3')}
${q(1)}
${q(2, ['faq2link', 'https://www.fuelwatch.wa.gov.au/contact'])}
${q(3, ['faq3link', `${SITE_BASE}/privacy.html`])}
${q(4)}
</div>
</section>
<section class="credit"><p>${updatedTag(L, now, null)}</p>${w(L, 'disclaimer', null, 'p')}</section>`;
  const data = [
    { '@type': 'WebSite', name: 'Octane Almanac', url: `${SITE_BASE}/`, description: t.rootDesc(cards.length), inLanguage: ['en', 'es', 'fr', 'pt'] },
    { '@type': 'Organization', name: 'Octane Almanac', url: `${SITE_BASE}/`, logo: `${BASE}/logo.png`, email: SUPPORT_EMAIL },
    { '@type': 'MobileApplication', name: 'Octane Almanac: Fuel Prices Near Me', operatingSystem: 'iOS', applicationCategory: 'TravelApplication', url: APP_STORE, offers: { '@type': 'Offer', price: 0, priceCurrency: 'AUD' } },
  ];
  return layout({ lang: L, root: true, title: t.rootTitle, desc: t.rootDesc(cards.length), canonical: `${SITE_BASE}/`, crumbs: [{ name: 'Octane Almanac', url: `${SITE_BASE}/` }], body, modified: now.toISOString(), data });
}

/**
 * site/index.html: the root page for a run where the price step fails (then /prices/ is not built, but the
 * App Store Support URL must still work). Static, CSS inline, no numbers, no script but Google's ad tag.
 * Regenerate after changing texts or styles: node scripts/prices-site/fallback.mjs
 */
export function fallbackRoot() {
  const L = 'en';
  const t = T.en;
  const k = Object.keys(REGIONS).length;
  const chips = Object.values(REGIONS).map((cfg, i) => `<a class="chip" href="${BASE}/${cfg.slug}/">${w(L, `rn_${Object.keys(REGIONS)[i]}`)}</a>`).join('');
  const q = (n, link) => `<details${n === 1 ? ' open' : ''}><summary>${w(L, `faq${n}q`)}</summary>${w(L, `faq${n}a`, n === 1 ? { r: { k: 'regionList' }, a: { k: 'appList' } } : null, 'p')}${link ? `<p><a href="${link[1]}">${w(L, link[0])}</a></p>` : ''}</details>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.rootTitle)}</title>
<meta name="description" content="${esc(t.rootDesc(k))}">
<link rel="canonical" href="${SITE_BASE}/">
<meta property="og:title" content="${esc(t.rootTitle)}">
<meta property="og:description" content="${esc(t.rootDesc(k))}">
<meta property="og:url" content="${SITE_BASE}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Octane Almanac">
<meta name="theme-color" content="#101820">
<link rel="icon" type="image/png" sizes="192x192" href="${SITE_BASE}/favicon.png">
<link rel="apple-touch-icon" href="${SITE_BASE}/apple-touch-icon.png">
${ADSENSE_CLIENT ? `<meta name="google-adsense-account" content="${ADSENSE_CLIENT}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>\n` : ''}<style>
${STYLE}
</style>
</head>
<body>
${w(L, 'skip', null, 'a', ' class="skip" href="#main"')}
<header class="top"><div class="bar">
<a class="brand" href="${SITE_BASE}/" aria-current="page">${MARK}<span>Octane Almanac</span></a>
<nav class="menu"><a class="home" href="${BASE}/">${w(L, 'home')}</a><a class="statlink" href="${BASE}/stats/">${w(L, 'statsNav')}</a></nav>
</div></header>
<main id="main" tabindex="-1">
<section class="hero">
<p class="edition">Octane Almanac <span>formerly Pumpwise</span></p>
${w(L, 'rootH1', null, 'h1')}
<p class="lead">Prices from tens of thousands of stations in ${k} countries and states, from governments and the fuel companies themselves, updated through the day.</p>
<p><a class="btn" href="${BASE}/">See fuel prices by town${ICON_ARROW}</a></p>
${w(L, 'regions', null, 'p', ' class="poplabel"')}
<nav class="chips" aria-label="${esc(say(L, 'regions'))}">${chips}</nav>
</section>
<ul class="trust">${w(L, 'trust1', null, 'li')}${w(L, 'trust2', null, 'li')}${w(L, 'trust3', null, 'li')}</ul>
<section class="appcard" id="app" aria-labelledby="app-h">
<div class="apptext">
${w(L, 'appH', null, 'h2', ' id="app-h"')}
${w(L, 'appLead', null, 'p', ' class="lead"')}
<ul class="ticks">${w(L, 'appB1', null, 'li')}${w(L, 'appB2', null, 'li')}${w(L, 'appB3', null, 'li')}</ul>
<a class="btn" href="${APP_STORE}">${w(L, 'appLink')}${ICON_ARROW}</a>
${w(L, 'appWhere', { a: { k: 'appList' }, k }, 'p', ' class="note"')}
</div>
</section>
<section class="support" id="support" aria-labelledby="support-h">
<div class="contact">
${w(L, 'supportH', null, 'h2', ' id="support-h"')}
${w(L, 'supportLead', null, 'p')}
<a class="btn" href="mailto:${SUPPORT_EMAIL}?subject=Octane Almanac">${ICON_MAIL}<span>${SUPPORT_EMAIL}</span></a>
<p class="note">${w(L, 'independent')} <a href="${SITE_BASE}/data-licences.html">${w(L, 'sourcesLink')}</a></p>
</div>
<div class="faq">
${w(L, 'faqH', null, 'h3')}
${q(1)}
${q(2, ['faq2link', 'https://www.fuelwatch.wa.gov.au/contact'])}
${q(3, ['faq3link', `${SITE_BASE}/privacy.html`])}
${q(4)}
</div>
</section>
<section class="credit">${w(L, 'disclaimer', null, 'p')}</section>
</main>
<footer class="site"><div class="bar">
<a class="brand" href="${SITE_BASE}/">${MARK}<span>Octane Almanac</span></a>
<nav aria-label="Footer"><a href="${BASE}/">${w(L, 'home')}</a><a href="${SITE_BASE}/#app">${w(L, 'appShort')}</a><a href="${SITE_BASE}/#support">${w(L, 'support')}</a><a href="${SITE_BASE}/privacy.html">${w(L, 'privacy')}</a><a href="${SITE_BASE}/terms.html">${w(L, 'terms')}</a><a href="${SITE_BASE}/data-licences.html">${w(L, 'licences')}</a></nav>
</div></footer>
</body>
</html>
`;
}

/** The site's own "page not found" page (GitHub Pages serves /404.html for any missing page). */
function notFoundPage(cards, now) {
  const L = 'en';
  const body = `<div class="head">
${w(L, 'notFoundH', null, 'h1')}
${w(L, 'notFoundLead', null, 'p', ' class="lead"')}
</div>
${searchBox(L, '')}
<section><h2>${w(L, 'regions')} ${w(L, 'perLitreAvg', null, 'span', ' class="unit"')}</h2>
<ul class="regions">
${regionGrid(cards, L)}
</ul></section>`;
  return layout({ lang: L, title: 'Page not found | Octane Almanac', desc: 'This page does not exist. Find official fuel prices by town and city.', canonical: '', crumbs: [{ name: say(L, 'home'), k: 'home', url: `${BASE}/` }], body, modified: now.toISOString(), noindex: true });
}

export const STYLE = `:root{color-scheme:light dark;--bg:#F4F1EA;--fg:#121B26;--muted:#5A6372;--card:#FFFFFF;--card2:#EBE6DA;--border:#E0D9CB;--link:#9A5B00;--sign:#101820;--amber:#FFB000;--green:#3BE38C;--cheap:#087A43;--cheapbg:#E3F5EA;--shadow:0 1px 2px rgba(18,27,38,.06),0 4px 14px rgba(18,27,38,.06)}
@media (prefers-color-scheme:dark){:root{--bg:#0A0F15;--fg:#F3F0E8;--muted:#A4ACB7;--card:#131B24;--card2:#1A2430;--border:#24303C;--link:#FFC54D;--sign:#05090D;--cheap:#3BE38C;--cheapbg:#11281D;--shadow:none}}
*{box-sizing:border-box}
[hidden]{display:none!important}
.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.skip{position:absolute;left:8px;top:-80px;z-index:10;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:10px;background:var(--amber);color:#101820;font-weight:700;text-decoration:none}
.skip:focus{top:8px}
main:focus{outline:none}
.langwrap{display:inline-flex;align-items:center}
select.lang{min-height:44px;padding:0 28px 0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:#101820 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 9l6 6 6-6' fill='none' stroke='%23F3F0E8' stroke-width='2.2' stroke-linecap='round'/%3E%3C/svg%3E") right 8px center/14px no-repeat;color:#F3F0E8;font:inherit;font-size:15px;font-weight:600;-webkit-appearance:none;appearance:none;cursor:pointer}
select.lang:hover{background-color:#1A2430}
@media (max-width:389px){.brand span{display:none}}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
a{color:var(--link)}
.bar,main{max-width:1120px;margin:0 auto;padding:0 16px}
main{padding-top:4px;padding-bottom:48px}
.top{background:#101820;color:#F3F0E8;position:sticky;top:0;z-index:5;border-bottom:3px solid var(--amber)}
.top .bar{display:flex;align-items:center;justify-content:space-between;min-height:56px;gap:12px}
.brand{display:inline-flex;align-items:center;gap:10px;color:#F3F0E8;text-decoration:none;font-weight:800;font-size:19px;letter-spacing:-.2px;min-height:44px;min-width:44px}
.mark{flex:none;border-radius:8px}
.menu{display:flex;align-items:center;gap:4px}
.menu a{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border-radius:10px;color:#F3F0E8;text-decoration:none;font-weight:600;font-size:15px}
.menu a:hover{background:rgba(255,255,255,.08)}
.menu .findlink{background:var(--amber);color:#101820}
.menu .findlink:hover{background:#FFC54D}
@media (max-width:560px){.menu a:not(.findlink):not(.statlink){display:none}.menu .statlink{padding:0 8px;font-size:14px}.menu .findlink span{display:none}.menu .findlink{width:44px;justify-content:center;padding:0}}
.crumbs{display:flex;flex-wrap:wrap;align-items:center;font-size:14px;color:var(--muted);margin:2px 0 0}
.crumbs a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 2px;font-weight:600;text-decoration:none}
.crumbs a:hover{text-decoration:underline}
.crumbs .sep{padding:0 6px}
h1{font-size:clamp(26px,6vw,44px);line-height:1.1;letter-spacing:-.6px;margin:2px 0 6px;font-weight:800}
h2{font-size:21px;line-height:1.25;margin:32px 0 12px;font-weight:800;letter-spacing:-.2px}
h2 .unit{font-size:14px;font-weight:500;color:var(--muted);letter-spacing:0;margin-left:6px}
h3{font-size:15px;margin:20px 0 8px;color:var(--muted);letter-spacing:.5px}
.lead{font-size:18px;line-height:1.5;margin:8px 0}
.meta,.note,small{color:var(--muted);font-size:14px}
.meta{margin:2px 0 0;line-height:1.4}
.cov{display:inline-block;margin-top:6px;padding:2px 10px 2px 8px;border-radius:999px;font-size:.85em;line-height:1.5;border:1px solid var(--border);background:var(--card);color:var(--fg)}
.cov::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--cheap)}
.cov.part{font-weight:600;border-color:var(--amber)}
.cov.src::before{display:none}
.cov.src{padding-left:10px}
.cov.part::before{background:var(--amber)}
.head{margin:2px 0 12px}
.tag{display:inline-block;margin-left:8px;padding:1px 8px;border:1px solid var(--border);border-radius:999px;color:var(--muted);font-size:12px;font-weight:600;white-space:nowrap;vertical-align:2px}
.tag.warn{color:var(--link);border-color:currentColor}
/* Fuel chips: one compact row that scrolls sideways when it must; the price keeps the roadside sign look */
.fuels{display:flex;gap:8px;overflow-x:auto;margin:0 -16px 4px;padding:2px 16px 6px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
.fchip{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:4px 6px 4px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card);color:var(--fg);text-decoration:none;font:inherit;font-size:14px;font-weight:600;white-space:nowrap;cursor:pointer}
.fchip b{background:var(--sign);color:var(--green);border-radius:8px;padding:3px 8px;font:700 17px/1.2 "Arial Narrow","Roboto Condensed","Helvetica Neue",sans-serif;font-variant-numeric:tabular-nums}
.fchip[aria-current=true],.fchip[aria-pressed=true]{border:2px solid var(--amber);background:var(--card2)}
.nearfuels .fchip{padding:4px 14px}
.fchip:hover{border-color:var(--amber)}
.btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;background:var(--amber);color:#101820;font-weight:700;text-decoration:none}
.btn:hover{background:#FFC54D}
.btn.ghost{background:transparent;color:var(--link);border:1px solid var(--border);margin-top:14px}
.btn.ghost:hover{background:var(--card)}
/* Station lists: a fixed price column; the cheapest row carries a labelled Directions button */
.fuel h2{margin:16px 0 8px}
/* The rank numbers stand in the margin to the left of the card; the flag takes the first column of each row */
.list{list-style:none;margin:0 0 0 30px;padding:0;color:var(--fg);background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:var(--shadow)}
.st{position:relative;display:grid;grid-template-columns:26px minmax(0,1fr) 5.6em auto;gap:4px 10px;align-items:center;padding:10px 8px 10px 12px;border-bottom:1px solid var(--border)}
.st:first-child{border-radius:13px 13px 0 0}
.st:last-child{border-bottom:0;border-radius:0 0 13px 13px}
.st:only-child{border-radius:13px}
.st .rk{position:absolute;left:-31px;top:50%;transform:translateY(-50%);width:28px;text-align:center;color:var(--muted);font-size:13px;font-weight:800}
.st .fl{font-size:22px;line-height:1;text-align:center}
.st.first{background:var(--cheapbg)}
.st.first .rk{color:var(--cheap)}
.who{min-width:0;color:inherit;text-decoration:none}
a.who{display:block;min-height:44px}
a.who strong{color:var(--link);text-decoration:underline;text-underline-offset:2px}
.who strong{font-size:16px;line-height:1.3}
.who .addr,.who .when{display:block;color:var(--muted);font-size:13.5px;line-height:1.35}
.kick{display:block;font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:var(--cheap)}
.pp{font-weight:800;font-size:17px;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right}
.st.first .pp{color:var(--cheap);font-size:19px}
.dir{min-width:44px;height:44px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;color:var(--link);border:1px solid var(--border);text-decoration:none;font-weight:700;font-size:14px;white-space:nowrap}
.dir:hover{background:var(--card2)}
#maps-pick{position:fixed;inset:0;z-index:50;background:rgba(8,14,22,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px}
#maps-pick .card{width:100%;max-width:420px;background:var(--card);color:var(--fg);border:1px solid var(--border);border-radius:16px;padding:16px;display:grid;gap:8px}
#maps-pick .h{margin:0 0 4px;font-weight:800;font-size:17px}
#maps-pick .opt{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:12px;border:1px solid var(--border);background:var(--card2);color:var(--fg);font:inherit;font-weight:700;font-size:16px;text-decoration:none;cursor:pointer}
#maps-pick .opt.on{border-color:var(--amber);box-shadow:inset 0 0 0 1px var(--amber)}
#maps-pick .n{margin:4px 0 0;color:var(--muted);font-size:13px;line-height:1.4}
#maps-pick .x{min-height:44px;border:0;background:none;color:var(--link);font:inherit;font-weight:600;cursor:pointer}
@media (min-width:600px){#maps-pick{align-items:center}}
.st.first .dir{background:var(--amber);color:#101820;border-color:transparent}
@media (max-width:399px){.dir{padding:0}.dir .dw{display:none}.st.first .dir{grid-column:2/-1;justify-self:start;padding:0 14px}.st.first .dir .dw{display:inline}}
.i-pin{flex:none;width:20px;height:20px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5c-3.9 0-7 3-7 6.9 0 5 6 10.1 6.3 10.4.4.3.9.3 1.3 0 .3-.3 6.4-5.4 6.4-10.4 0-3.9-3.1-6.9-7-6.9z' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='12' cy='9.5' r='2.4'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5c-3.9 0-7 3-7 6.9 0 5 6 10.1 6.3 10.4.4.3.9.3 1.3 0 .3-.3 6.4-5.4 6.4-10.4 0-3.9-3.1-6.9-7-6.9z' fill='none' stroke='%23000' stroke-width='2'/%3E%3Ccircle cx='12' cy='9.5' r='2.4'/%3E%3C/svg%3E") center/contain no-repeat}
.more{margin-top:10px}
.more summary{cursor:pointer;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid var(--border);background:var(--card);font-weight:700;color:var(--link);list-style:none}
.more summary::-webkit-details-marker{display:none}
.more summary::after{content:"";width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin:-4px 0 0 10px}
.more[open] summary::after{transform:rotate(-135deg);margin-top:4px}
.more .list{margin-top:10px}
/* Place pages: lists, then the summary; two columns on wide screens */
.side .sum .lead{font-size:16px;margin:0}
.sum{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:12px 16px;margin-top:24px}
.sum .note{margin:8px 0 0}
@media (min-width:1024px){.cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:28px;align-items:start}.side{position:sticky;top:72px;max-height:calc(100vh - 84px);overflow-y:auto;padding-bottom:8px}.side .sum{margin-top:16px}.side .credit{margin-top:20px}.side h2{font-size:18px;margin-top:20px}}
/* Search */
.find{margin:14px 0 8px;position:relative}
.find.pop{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:12px;box-shadow:var(--shadow)}
.find label{display:block;font-weight:700;font-size:14px;margin-bottom:6px}
.field{display:flex;align-items:center;gap:8px;background:var(--card);border:2px solid var(--border);border-radius:14px;padding:0 6px 0 12px;color:var(--muted)}
.field:focus-within{border-color:var(--amber);box-shadow:0 0 0 3px rgba(255,176,0,.25)}
.field input{flex:1;min-width:0;height:54px;border:0;background:transparent;color:var(--fg);font:inherit;font-size:17px;outline:none}
.field button{height:44px;padding:0 16px;border:0;border-radius:10px;background:var(--amber);color:#101820;font:inherit;font-weight:700;cursor:pointer}
.hits{list-style:none;margin:6px 0 0;padding:0;background:var(--card);border-radius:14px;overflow:hidden;box-shadow:var(--shadow)}
.hits:empty{display:none}
.hits a{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:48px;padding:8px 14px;border:1px solid var(--border);border-top:0;text-decoration:none;color:var(--fg);font-weight:600}
.hits li:first-child a{border-top:1px solid var(--border);border-radius:14px 14px 0 0}
.hits li:last-child a{border-radius:0 0 14px 14px}
.hits li:only-child a{border-radius:14px}
.hits a:hover,.hits a:focus{background:var(--card2)}
.hits small{flex:none;text-align:right}
.none{color:var(--muted)}
.near{margin:12px 0 4px}
.nearbtn{border:0;font:inherit;font-weight:700;cursor:pointer}
.nearbtn:disabled{opacity:.7;cursor:progress}
.nearstatus{margin:8px 0 0;color:var(--muted);font-size:15px}
.nearstatus:empty{display:none}
.nearres h2{margin:18px 0 8px}
.nearres .fuels{margin-bottom:8px}
.seg{display:inline-flex;margin:0 0 10px;border:1px solid var(--border);border-radius:12px;overflow:hidden;background:var(--card)}
.seg button{min-height:44px;padding:0 16px;border:0;background:transparent;color:var(--fg);font:inherit;font-size:15px;font-weight:600;cursor:pointer}
.seg button[aria-pressed=true]{background:var(--amber);color:#101820}
.radius{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:12px 0 0}
.radius .seg{margin:0}
.rlabel{font-size:14px;font-weight:700;letter-spacing:.02em}
.fuelsel{min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--border);background:var(--card);color:var(--fg);font:inherit;font-size:15px;font-weight:600}
.rseg button{padding:0 12px}
.morewrap{margin:12px 0 0}
.nearmore{border:0;font:inherit;font-weight:700;cursor:pointer}
.osm a{color:inherit}
.when.cheap{color:var(--cheap);font-weight:700}
.hero .nearstatus,.hero .note{color:#C9D1DB}
.hero .nearres{background:var(--bg);color:var(--fg);border-radius:16px;padding:4px 12px 8px;margin:12px 0 0}
.hero .nearres .note{color:var(--muted)}
/* Home */
.hero{background:#101820;color:#F3F0E8;margin:0 -16px;padding:28px 16px 22px;border-radius:0 0 22px 22px}
.hero h1{color:#FFFFFF;max-width:16ch}
.hero .lead{color:#C9D1DB;max-width:56ch}
.hero .find label{color:#F3F0E8}
.hero .field{border-color:#24303C;background:#FFFFFF;color:#5A6372}
.hero .field input{color:#121B26}
.hero .hits a{color:#121B26;background:#FFFFFF;border-color:#E0D9CB}
.hero .hits a:hover,.hero .hits a:focus{background:#F4F1EA}
.hero .hits small{color:#5A6372}
.hero .none{color:#C9D1DB}
.poplabel{margin:14px 0 6px;font-size:13px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#A4ACB7}
.hero .chip{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16);color:#F3F0E8}
.hero .chip:hover{background:rgba(255,255,255,.16)}
@media (min-width:1152px){.hero{margin:0;border-radius:22px;padding:36px 32px 28px;margin-top:16px}}
.trust{list-style:none;display:flex;flex-wrap:wrap;gap:8px 20px;padding:0;margin:16px 0 0;color:var(--muted);font-size:14px;font-weight:600}
.trust li::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--cheap);margin-right:8px;vertical-align:1px}
.regions{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.region{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"code name go" "board board board";gap:10px 12px;align-items:center;background:var(--card);border:1px solid var(--border);border-radius:16px;padding:14px;text-decoration:none;color:var(--fg);box-shadow:var(--shadow);transition:transform .12s,border-color .12s}
.region:hover{transform:translateY(-2px);border-color:var(--amber)}
.region .code{grid-area:code;min-width:44px;height:44px;padding:0 8px;border-radius:12px;background:var(--amber);color:#101820;font-weight:800;font-size:15px;display:grid;place-items:center}
.region .code.flag{background:none;padding:0;font-size:36px;line-height:1}
.region .rname{grid-area:name;font-weight:800;font-size:18px;line-height:1.2}
.region .rname small{display:block;font-weight:500;margin-top:2px}
.region .go{grid-area:go;color:var(--muted)}
.region .board{grid-area:board;background:var(--sign);border-radius:12px;padding:8px 12px;display:grid;gap:2px}
.region .line{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.region .line .fuel{color:#C9D1DB;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.region .digits{color:var(--green);font:700 20px/1.2 "Arial Narrow","Roboto Condensed",sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
/* Chips, ranks and A to Z */
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--fg);text-decoration:none;font-weight:600;font-size:15px}
.chip:hover{border-color:var(--amber)}
.rank{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px}
.rank a{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 14px;background:var(--card);border:1px solid var(--border);border-radius:12px;text-decoration:none;color:var(--fg)}
.rank a:hover,.rows a:hover{border-color:var(--amber)}
@font-face{font-family:"Octane Almanac Flags";src:url("https://pumpwiseapp.com/flags.woff2") format("woff2");unicode-range:U+1F1E6-1F1FF;font-display:swap}
.flag{font-family:"Apple Color Emoji","Octane Almanac Flags","Noto Color Emoji",sans-serif;font-weight:400}
.rank .rk{flex:none;width:28px;height:28px;border-radius:50%;background:var(--sign);color:var(--green);font-weight:800;font-size:14px;display:grid;place-items:center}
.nm{flex:1;min-width:0;font-weight:700;line-height:1.25}
.nm small{display:block;font-weight:500;font-size:13px}
.rank .pp{display:flex;flex-direction:column;align-items:flex-end;line-height:1.1;font-size:16px}
.rank .pp small{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.4px}
.az{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 4px;position:sticky;top:59px;z-index:2;background:var(--bg);padding:6px 0}
.az a{min-width:44px;height:44px;display:grid;place-items:center;border-radius:10px;background:var(--card);border:1px solid var(--border);text-decoration:none;font-weight:700;color:var(--fg)}
.az a:hover{border-color:var(--amber)}
.letter{scroll-margin-top:120px}
.rows{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px}
@media (min-width:1024px){.rows{grid-template-columns:repeat(3,minmax(0,1fr))}}
.rows a{display:flex;align-items:center;gap:10px;min-height:48px;padding:6px 12px;background:var(--card);border:1px solid var(--border);border-radius:12px;text-decoration:none;color:var(--fg);font-weight:700;line-height:1.25}
.rows i{font-style:normal;font-weight:500;font-size:13px;color:var(--muted);margin-left:auto;white-space:nowrap}
.rows b{min-width:4.8em;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.rows small{font-weight:500}
.fuel{scroll-margin-top:72px}
.panel,.app{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:12px 16px;margin-top:24px}
.panel h2{margin-top:4px}
.nearby{margin-top:8px}
.fill-compare dl>div{display:flex;justify-content:space-between;gap:1rem;padding:.45rem 0;border-bottom:1px solid var(--border)}
.fill-compare dt{overflow-wrap:anywhere}.fill-compare dd{margin:0;white-space:nowrap;font-weight:700;font-variant-numeric:tabular-nums}
.credit{margin-top:36px;padding:14px 16px;border-radius:14px;background:var(--card2);color:var(--muted);font-size:14px}
.credit p{margin:4px 0}
.credit a{color:inherit;text-decoration:underline}
.credit a,.app a{display:inline-block;padding:12px 0;margin:-12px 0}
footer.site{background:#101820;color:#C9D1DB;margin-top:24px}
footer.site .bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding-top:10px;padding-bottom:10px}
footer.site nav{display:flex;flex-wrap:wrap;gap:4px}
footer.site nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 10px;color:#FFC54D;text-decoration:none;font-weight:600}
footer.site nav a:hover{text-decoration:underline}
a:focus-visible,summary:focus-visible,button:focus-visible,select:focus-visible{outline:3px solid var(--amber);outline-offset:2px}
@media (max-width:420px){.st{grid-template-columns:24px minmax(0,1fr) 5.2em auto;gap:4px 8px;padding-left:10px}.pp{font-size:16px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.region{transition:none}}
.today{display:none}
@media (min-width:1024px){
.hero.home{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:0 48px;align-items:start}
.hero.home .today{display:block}
}
.region{grid-template-columns:auto minmax(0,1fr) auto}
.region .board{min-width:0;grid-template-columns:minmax(0,1fr)}
.region .line .fuel{min-width:0}
.today{background:#070C12;border:1px solid #24303C;border-radius:16px;padding:14px 16px 12px;margin-top:4px}
.today h2{margin:0 0 4px;font-size:13px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#A4ACB7}
.today ol{list-style:none;margin:0;padding:0}
.today a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:54px;padding:6px 0;border-top:1px solid #1C2733;color:#F3F0E8;text-decoration:none}
.today li:first-child a{border-top:0}
.today a:hover b{text-decoration:underline}
.today .where{min-width:0}
.today .where b{display:block;font-size:16px;line-height:1.25}
.today .where small{display:block;color:#A4ACB7;font-size:13px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.today .digits{color:#3BE38C;font:700 24px/1.1 "Arial Narrow","Roboto Condensed",sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
.today .tnote{margin:8px 0 0;font-size:13px;color:#A4ACB7}
.appcard{margin-top:36px;background:var(--card);border:1px solid var(--border);border-radius:18px;padding:20px 16px;box-shadow:var(--shadow);display:grid;gap:20px;scroll-margin-top:72px}
@media (min-width:768px){.appcard{grid-template-columns:minmax(0,1fr) 320px;padding:28px 28px 24px;gap:36px;align-items:center}}
.appcard h2{margin:0 0 6px}
.appcard .lead{font-size:17px;margin:0 0 14px;max-width:52ch}
.ticks{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:10px}
.ticks li{position:relative;padding-left:32px;line-height:1.45}
.ticks li::before{content:"";position:absolute;left:0;top:1px;width:22px;height:22px;border-radius:50%;background:var(--cheap)}
.ticks li::after{content:"";position:absolute;left:8px;top:5px;width:5px;height:10px;border:solid var(--card);border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}
.appcard .note{margin:10px 0 0}
.appboard{background:var(--sign);border-radius:16px;padding:16px;color:#F3F0E8}
.appboard .bh{margin:0 0 10px;font-size:14px;font-weight:700;color:#C9D1DB}
.signs2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sign2{background:#070C12;border:1px solid #24303C;border-radius:12px;padding:12px 12px 10px}
.sign2 b{display:block;color:#3BE38C;font:700 36px/1 "Arial Narrow","Roboto Condensed",sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.5px}
.sign2.tmr b{color:#FFB000}
.sign2 span{display:block;margin-top:6px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#A4ACB7}
.appboard .cap{margin:10px 0 0;font-size:13px;line-height:1.45;color:#A4ACB7}
.appboard .see{display:flex;align-items:center;justify-content:space-between;min-height:44px;margin-top:8px;padding:0 12px;border-radius:10px;border:1px solid #24303C;color:#FFC54D;font-weight:700;text-decoration:none}
.appboard .see:hover{background:#1A2430}
.support{margin-top:40px;display:grid;gap:16px;scroll-margin-top:72px}
@media (min-width:1024px){.support{grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:40px;align-items:start}}
.contact{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:20px 16px;box-shadow:var(--shadow)}
@media (min-width:768px){.contact{padding:24px}}
.contact h2{margin:0 0 8px}
.contact p{margin:0 0 14px}
.contact .btn{max-width:100%}
.contact .note{margin:16px 0 0}
.faq h3{font-size:18px;color:var(--fg);letter-spacing:0;margin:4px 0 4px}
.faq details{background:var(--card);border:1px solid var(--border);border-radius:12px;margin-top:8px}
.faq summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:10px 16px;font-weight:700;cursor:pointer;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"";flex:none;width:8px;height:8px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg);margin-top:-4px}
.faq details[open] summary::after{transform:rotate(-135deg);margin-top:4px}
.faq details p{margin:0;padding:0 16px 14px}
.faq details p + p{margin-top:-4px}
.faq details a,.contact .note a{display:inline-block;padding:12px 0;margin:-12px 0}
.brand[aria-current=page]{cursor:default}
.top,.hero{background:#142e42}.top{border-bottom:4px solid #ff6a48}
.hero,.hero .field,.nearres,.region,.chip,.btn,.appcard,.panel,.list,.faq details{border-radius:5px}
.brand{font-family:Georgia,serif;font-size:clamp(17px,2vw,22px);font-style:italic;letter-spacing:-.65px;white-space:nowrap}
.edition{font:700 14px/1.4 Consolas,monospace;text-transform:uppercase;letter-spacing:.065em;margin:0 0 15px;color:#ffb38f}
.edition span{font-weight:400;text-transform:none;letter-spacing:0;color:#d0dfe9;margin-left:7px}
.hero h1{font:700 clamp(34px,4.6vw,60px)/1 Georgia,serif;letter-spacing:-.04em;max-width:17ch}
.hero .lead{max-width:52ch;color:#e6edf1}
.today{background:#0d2030;border-radius:4px;border:1px solid #547184;border-top:6px solid #ff7956;box-shadow:0 6px 0 #091d29}
.today h2{color:#ffbd96;font-family:Consolas,monospace}.today .digits,.board .digits{font-family:Consolas,monospace;letter-spacing:-.03em}
.today .digits{color:#fff0c8}.today a{border-color:#375265}
.hero .chip{border-radius:4px}.regions .region{border-radius:3px;box-shadow:none;border-left:4px solid #d85935}
@media(max-width:430px){.top .brand span{display:none}.hero h1{font-size:2.45rem}.edition{font-size:13px}}
`;

/**
 * Every page of the price site.
 * @param meta the feed's meta.json (regions, licences, generatedAt)
 * @param byRegion region id to its station list (data/v4/regions/<id>.json)
 * @returns files (path under prices/ to text), rootFiles (path at the site root to text) and counts
 */
export function buildSite(meta, byRegion, opts = {}) {
  const now = new Date(meta.generatedAt);
  const cutoff = now.getTime() - STALE_DAYS * 86400000;
  const files = new Map();
  const urls = [];
  const maps = new Map();   // sitemap name to its URLs: one per region, so Search Console reports each country
  const cards = [];
  let appPlace = null;
  // The search index: regions, pages and the towns and postcodes without a page of their own.
  // p: [name, region, slug ("" when it is the name's own slug), stations, lat, lng]; t and c: [page,
  // "Town|Town"] and [page, "postcode postcode"], each pointing at its nearest page. Kept small on purpose.
  const idx = { r: [], p: [], t: [], c: [] };
  // The feed's own folder (data/v4/...), where the "Near me" box finds the tiles.
  const dataBase = `${SITE_BASE}/data/v${meta.v ?? 4}/`;
  const stats = { regions: 0, places: 0, stations: 0, skipped: [], doubts: 0, aliases: 0, coverage: {} };
  for (const id of Object.keys(REGIONS)) {
    const cfg = REGIONS[id];
    const stations = byRegion[id];
    const status = meta.regions && meta.regions[id];
    const licence = meta.licences && meta.licences[id];
    if (!Array.isArray(stations) || !stations.length || !status) continue;
    if (!licence || licence.reuse === 'no-republish') {
      stats.skipped.push(id);
      continue;
    }
    const t = { ...T.en, ...T[cfg.lang], ...(cfg.plain ? T_PLAIN : {}), ...(cfg.company ? T_COMPANY : {}) };
    const regionUrl = `${BASE}/${cfg.slug}/`;
    const places = placesFor(id, stations).map((p) => ({ ...p, fuels: summarise(p, cfg, cutoff) })).filter((p) => p.fuels.length);
    if (!places.length) continue;
    // A rebuild can reuse yesterday's data. Keep the collection time distinct
    // from the clock used to decide whether to show a date on station rows.
    const collected = Number.isFinite(Date.parse(status.updatedAt)) ? new Date(status.updatedAt) : now;
    const delayed = now - collected > Math.max(60, 2 * CHECK_MINUTES[id]) * 60000;
    if (delayed) {
      t.regionTitle = (p) => say(cfg.lang, 'lastPrices', { p }) + ' | Octane Almanac';
      t.regionDesc = () => say(cfg.lang, 'delayed');
    }
    const ctx = { cfg, t, licence, delayed, now: collected, buildTime: now, regionUrl, dataBase };
    const ri = idx.r.push([id, cfg.slug]) - 1;
    const first = idx.p.length;
    const covered = new Set();
    for (const p of places) {
      const nearby = places.filter((q) => q !== p).map((q) => ({ q, d: km(p.lat, p.lng, q.lat, q.lng) })).sort((a, b) => a.d - b.d).slice(0, 8).map((x) => x.q);
      files.set(`${cfg.slug}/${p.slug}/index.html`, placePage(id, p, { ...ctx, nearby }));
      urls.push(`${regionUrl}${p.slug}/`);
      maps.set(cfg.slug, [...(maps.get(cfg.slug) ?? []), `${regionUrl}${p.slug}/`]);
      idx.p.push([p.name, ri, p.slug === slugify(p.name) ? '' : p.slug, p.stations.length, Math.round(p.lat * 100) / 100, Math.round(p.lng * 100) / 100]);
      for (const s of p.stations) covered.add(s);
      for (const f of p.fuels) stats.doubts += f.rows.filter((r) => r.doubt).length;
    }
    const al = aliasesFor(id, stations, places);
    const group = (pairs, sep, into) => {
      const by = new Map();
      for (const [name, i] of pairs) by.set(first + i, [...(by.get(first + i) ?? []), name]);
      for (const [i, names] of by) into.push([i, names.join(sep)]);
      stats.aliases += pairs.length;
    };
    group(al.towns, '|', idx.t);
    group(al.codes, ' ', idx.c);
    stats.coverage[id] = { stations: stations.length, onPage: covered.size, places: places.length };
    files.set(`${cfg.slug}/index.html`, regionPage(id, places, stations.length, ctx));
    urls.push(regionUrl);
    maps.set('main', [...(maps.get('main') ?? []), regionUrl]);
    const all = { name: cfg.name, stations, fuels: [] };
    all.fuels = summarise(all, cfg, cutoff);
    if (cfg.fixedDaily && all.fuels.length) {
      files.set(`${cfg.slug}/tomorrow/index.html`, tomorrowPage(id, places, all, ctx));
      urls.push(`${regionUrl}tomorrow/`);
      maps.set('main', [...maps.get('main'), `${regionUrl}tomorrow/`]);
    }
    const big = places.slice().sort((a, b) => b.stations.length - a.stations.length);
    const top = big.slice(0, 2).map((p) => ({ name: p.name, slug: p.slug, stations: p.stations.length, kind: p.fuels[0].kind, label: p.fuels[0].label, p: p.fuels[0].min.p }));
    if (id === "wa" && !appPlace && big[0]) {
      // The app card's board: the app region's biggest city, today's cheapest main fuel and tomorrow's, as on its page.
      const f = big[0].fuels[0];
      const both = f.good.filter((r) => r.s.tomorrow && r.s.tomorrow[f.kind] > 0);
      appPlace = { name: big[0].name, url: `${regionUrl}${big[0].slug}/`, label: f.label, money: cfg.money, today: f.min.p, avg: f.avg,
        tomorrow: both.length >= 2 ? Math.min(...both.map((r) => r.s.tomorrow[f.kind])) : 0 };
    }
    cards.push({ id, cfg, t, delayed, regionUrl, places: places.length, stations: stations.length, fuels: all.fuels, top, placeList: places });
    stats.prices = (stats.prices ?? 0) + stations.reduce((n, s) => n + Object.keys(s.prices ?? {}).length, 0);
    stats.regions += 1;
    stats.places += places.length;
    stats.stations += stations.length;
  }
  if (!cards.length) throw new Error('No region produced any price page.');
  const total = stats.stations.toLocaleString('en-US');
  const outages = Object.keys(REGIONS).filter(id => meta.regions?.[id]?.status === 'error');
  files.set('index.html', homePage(cards, total, now, dataBase, outages));
  urls.unshift(`${BASE}/`);
  // The Stats page: today's figures, drawn after the days recorded before (opts.history), in euros where
  // exchange rates are known (opts.fx). Today's line goes back to the caller, which keeps the history.
  const day = statsDay(cards, now, opts.fx ?? null);
  files.set('stats/index.html', statsPage({
    cards, now, days: withToday(opts.history, day), fx: opts.fx ?? null, fxDate: opts.fxDate ?? null,
    totals: { stations: stats.stations, places: stats.places, prices: stats.prices ?? 0 },
    h: { w, say, esc, money, flagOf, FLAG_COUNTRY, layout, BASE },
  }));
  urls.push(`${BASE}/stats/`);
  maps.set('main', [...(maps.get('main') ?? []), `${BASE}/stats/`]);
  maps.set('main', [`${SITE_BASE}/`, `${BASE}/`, ...(maps.get('main') ?? [])]);
  // Collection and build dates are not reliable dates of substantive changes.
  const urlset = (list) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map((u) => `<url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`;
  for (const [name, list] of maps) files.set(`sitemaps/${name}.xml`, urlset(list));
  // prices/sitemap.xml (the address Search Console knows) is the index of them all.
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...maps.keys()].map((n) => `<sitemap><loc>${BASE}/sitemaps/${n}.xml</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  files.set('places.json', JSON.stringify(idx));
  files.set('style.css', STYLE + STATS_STYLE);
  files.set('site.js', siteJs());
  // Crawlers discovering a sitemap through robots.txt need site-wide scope.
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_BASE}/sitemap.xml\n`;
  const rootFiles = new Map([['index.html', rootPage(cards, total, now, dataBase, appPlace, outages)], ['404.html', notFoundPage(cards, now)], ['robots.txt', robots]]);
  rootFiles.set('sitemap.xml', urlset([`${SITE_BASE}/`, ...urls]));
  // ads.txt names Google as the only seller of the site's ad space (AdSense asks for it).
  if (ADSENSE_CLIENT) rootFiles.set('ads.txt', `google.com, ${ADSENSE_CLIENT.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`);
  return { files, rootFiles, urls, stats: { ...stats, pages: urls.length }, day };
}

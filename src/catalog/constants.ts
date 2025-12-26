/**
 * Catalog Constants and Reference Data
 *
 * Lookup tables for resolving codes to human-readable labels.
 */

/**
 * Launch site codes to full names
 * Source: CelesTrak launch site documentation
 */
export const LAUNCH_SITES: Record<string, string> = {
  AFETR: "Cape Canaveral SFS, Florida",
  AFWTR: "Vandenberg SFB, California",
  CAS: "Canary Islands, Atlantic Ocean",
  DLS: "Dombarovsky Launch Site, Russia",
  ERAS: "Esrange, Sweden",
  FRGUI: "French Guiana Space Center (Kourou)",
  HGSTR: "Hammaguir, Algeria",
  JSC: "Jiuquan Satellite Launch Center, China",
  KODAK: "Kodiak Launch Complex, Alaska",
  KWAJ: "Kwajalein Atoll, Marshall Islands",
  KYMTR: "Kapustin Yar, Russia",
  NSC: "Naro Space Center, South Korea",
  OREN: "Orenburg, Russia",
  PKMTR: "Plesetsk Cosmodrome, Russia",
  RLLB: "Rocket Lab Launch Complex, New Zealand",
  SEAL: "Sea Launch Platform, Pacific Ocean",
  SEM: "Semnan, Iran",
  SNMLP: "San Marco Platform, Kenya",
  SRI: "Satish Dhawan Space Centre, India",
  SVOB: "Svobodny Cosmodrome, Russia",
  TANSC: "Tanegashima Space Center, Japan",
  TYMSC: "Baikonur Cosmodrome, Kazakhstan",
  UNK: "Unknown",
  UNKN: "Unknown",
  USC: "Uchinoura Space Center, Japan",
  VOSTO: "Vostochny Cosmodrome, Russia",
  WLPIS: "Wallops Island, Virginia",
  WOMRA: "Woomera, Australia",
  WSC: "Wenchang Spacecraft Launch Site, China",
  XSC: "Xichang Satellite Launch Center, China",
  YUN: "Sohae Satellite Launching Station, North Korea",
};

/**
 * Owner/country codes to full names
 * Source: CelesTrak SATCAT sources documentation
 */
export const OWNER_CODES: Record<string, string> = {
  AB: "Arab Satellite Communications Organization",
  ABS: "Asia Broadcast Satellite",
  AC: "Asia Satellite Telecommunications Company",
  ALG: "Algeria",
  ANG: "Angola",
  ARGN: "Argentina",
  ASRA: "Austria",
  AUS: "Australia",
  AZER: "Azerbaijan",
  BEL: "Belgium",
  BELA: "Belarus",
  BERM: "Bermuda",
  BGD: "Bangladesh",
  BRAZ: "Brazil",
  CA: "Canada",
  CHBZ: "China/Brazil",
  CHIL: "Chile",
  CIS: "Commonwealth of Independent States (former USSR)",
  COL: "Colombia",
  CRI: "Costa Rica",
  CZCH: "Czech Republic",
  DEN: "Denmark",
  ECU: "Ecuador",
  EGYP: "Egypt",
  ESA: "European Space Agency",
  ESRO: "European Space Research Organization",
  EST: "Estonia",
  ETH: "Ethiopia",
  EUME: "European Organization for the Exploitation of Meteorological Satellites",
  EUTE: "European Telecommunications Satellite Organization",
  FGER: "France/Germany",
  FIN: "Finland",
  FR: "France",
  FRIT: "France/Italy",
  GER: "Germany",
  GHA: "Ghana",
  GLOB: "Globalstar",
  GREC: "Greece",
  HUN: "Hungary",
  IM: "International Maritime Satellite Organization",
  IND: "India",
  INDO: "Indonesia",
  IRAN: "Iran",
  IRAQ: "Iraq",
  IRID: "Iridium",
  ISRA: "Israel",
  ISS: "International Space Station",
  IT: "Italy",
  ITSO: "International Telecommunications Satellite Organization",
  JPN: "Japan",
  KAZ: "Kazakhstan",
  KEN: "Kenya",
  LAOS: "Laos",
  LKA: "Sri Lanka",
  LTU: "Lithuania",
  LUXE: "Luxembourg",
  MA: "Morocco",
  MALA: "Malaysia",
  MEX: "Mexico",
  MMR: "Myanmar",
  MNG: "Mongolia",
  MUS: "Mauritius",
  NATO: "North Atlantic Treaty Organization",
  NETH: "Netherlands",
  NICO: "New ICO",
  NIG: "Nigeria",
  NKOR: "North Korea",
  NOR: "Norway",
  NPL: "Nepal",
  NZ: "New Zealand",
  O3B: "O3b Networks",
  ORB: "ORBCOMM",
  PAKI: "Pakistan",
  PERU: "Peru",
  POL: "Poland",
  POR: "Portugal",
  PRC: "People's Republic of China",
  QAT: "Qatar",
  RASC: "RascomStar-QAF",
  ROC: "Taiwan",
  ROM: "Romania",
  RP: "Philippines",
  RWA: "Rwanda",
  SAFR: "South Africa",
  SAUD: "Saudi Arabia",
  SDN: "Sudan",
  SES: "SES",
  SING: "Singapore",
  SKOR: "South Korea",
  SPN: "Spain",
  STCT: "Singapore/Taiwan",
  SVN: "Slovenia",
  SWED: "Sweden",
  SWTZ: "Switzerland",
  THAI: "Thailand",
  TMMC: "Turkmenistan/Monaco",
  TUN: "Tunisia",
  TURK: "Turkey",
  UAE: "United Arab Emirates",
  UK: "United Kingdom",
  UKR: "Ukraine",
  UNK: "Unknown",
  URY: "Uruguay",
  US: "United States",
  USBZ: "United States/Brazil",
  VENZ: "Venezuela",
  VTNM: "Vietnam",
  ZWE: "Zimbabwe",
};

/**
 * Operational status codes to labels
 */
export const OPERATIONAL_STATUS_LABELS: Record<string, string> = {
  "+": "Operational",
  "-": "Non-operational",
  P: "Partially Operational",
  B: "Backup/Standby",
  S: "Spare",
  X: "Extended Mission",
  D: "Decayed",
  "?": "Unknown",
};

/**
 * Object type codes to labels
 */
export const OBJECT_TYPE_LABELS: Record<string, string> = {
  PAY: "Payload",
  "R/B": "Rocket Body",
  DEB: "Debris",
  UNK: "Unknown",
};

/**
 * Orbit type codes to labels
 */
export const ORBIT_TYPE_LABELS: Record<string, string> = {
  ORB: "Orbit",
  LAN: "Landing",
  IMP: "Impact",
  DOC: "Docked",
  "R/T": "Roundtrip",
};

/**
 * Orbit center codes to labels
 */
export const ORBIT_CENTER_LABELS: Record<string, string> = {
  EA: "Earth",
  MO: "Moon",
  SU: "Sun",
  MA: "Mars",
  JU: "Jupiter",
  SA: "Saturn",
  UR: "Uranus",
  NE: "Neptune",
};

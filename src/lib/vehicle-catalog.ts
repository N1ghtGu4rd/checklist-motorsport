import { VehicleType } from "@/types/garage";

export const CURATED_CAR_MAKES: Record<string, string[]> = {
  Abarth: ["500", "595", "595 Competizione", "695", "124 Spider", "Grande Punto", "Punto Evo"],
  "Alfa Romeo": ["147", "156", "159", "Giulietta", "Giulia", "Stelvio", "MiTo", "GT", "Brera", "Spider", "4C", "75", "GTV"],
  Alpine: ["A110", "A110 S", "A110 R", "A310"],
  "Aston Martin": ["Vantage", "DB9", "DB11", "DBS", "DBX"],
  Audi: ["A1", "A3", "S3", "RS3", "A4", "S4", "RS4", "A5", "A6", "RS6", "TT", "TTS", "TTRS", "R8", "Q3", "Q5", "Q7"],
  BMW: ["Serie 1 (E87/F20)", "Serie 2 (F22/G42)", "Serie 3 (E30)", "Serie 3 (E36)", "Serie 3 (E46)", "Serie 3 (E90/E92)", "Serie 3 (F30)", "Serie 3 (G20)", "330Ci", "M3", "M2", "M4", "Serie 4", "Serie 5", "Z3", "Z4", "X1", "X3", "X5"],
  Chevrolet: ["Camaro", "Corvette", "Cruze", "Aveo", "Spark"],
  Citroën: ["Saxo VTS", "C2 VTS", "C3", "C4", "C5", "Xsara", "DS3", "Berlingo", "2CV", "AX"],
  Cupra: ["Formentor", "León", "Ateca", "Born", "Tavascan"],
  Dacia: ["Sandero", "Duster", "Logan", "Jogger", "Spring"],
  Dodge: ["Challenger", "Charger", "Viper", "RAM 1500"],
  Ferrari: ["360 Modena", "F430", "458 Italia", "488 GTB", "F8 Tributo", "296 GTB", "812 Superfast", "Roma"],
  Fiat: ["500", "Panda", "Punto", "Bravo", "Tipo", "Coupé", "Uno Turbo", "Barchetta", "124 Spider"],
  Ford: ["Fiesta", "Fiesta ST", "Focus", "Focus ST", "Focus RS", "Mustang", "Mondeo", "Puma", "Kuga", "Escort", "Sierra Cosworth", "Ranger"],
  Honda: ["Civic", "Civic Type R", "Accord", "S2000", "Integra Type R", "CRX", "Prelude", "NSX", "HR-V", "CR-V", "Jazz"],
  Hyundai: ["i20", "i20 N", "i30", "i30 N", "Kona", "Tucson", "Coupé", "Genesis Coupé"],
  Jaguar: ["F-Type", "XE", "XF", "XK", "XKR", "E-Type"],
  Jeep: ["Wrangler", "Cherokee", "Grand Cherokee", "Renegade", "Compass"],
  Kia: ["Ceed", "ProCeed", "Rio", "Sportage", "Stinger", "Picanto"],
  Lamborghini: ["Gallardo", "Huracán", "Aventador", "Urus", "Murciélago"],
  Lancia: ["Delta Integrale", "Ypsilon", "Fulvia", "Stratos", "Thema"],
  "Land Rover": ["Defender", "Discovery", "Range Rover", "Range Rover Sport", "Evoque", "Freelander"],
  Lexus: ["IS 200", "IS 250", "IS 300h", "RC F", "GS", "NX", "RX", "LFA"],
  Lotus: ["Elise", "Exige", "Evora", "Emira", "Esprit"],
  Maserati: ["GranTurismo", "Ghibli", "Quattroporte", "MC20", "Levante"],
  Mazda: ["MX-5 (NA)", "MX-5 (NB)", "MX-5 (NC)", "MX-5 (ND)", "RX-7", "RX-8", "Mazda3", "Mazda3 MPS", "Mazda6", "CX-5"],
  "Mercedes-Benz": ["Clase A", "A45 AMG", "Clase C", "C63 AMG", "Clase E", "CLA", "CLK", "SLK", "SL", "190E", "AMG GT", "Clase G"],
  MINI: ["Cooper", "Cooper S", "John Cooper Works", "Countryman", "Clubman", "Classic Mini"],
  Mitsubishi: ["Lancer Evolution", "Eclipse", "3000GT", "Montero / Pajero", "Colt", "Outlander"],
  Nissan: ["350Z", "370Z", "GT-R (R35)", "Skyline GT-R", "Silvia S13/S14/S15", "200SX", "Qashqai", "Juke", "Micra", "Navara", "Patrol"],
  Opel: ["Corsa", "Corsa OPC", "Astra", "Astra OPC", "Insignia", "Tigra", "Calibra", "Kadett GSi", "Speedster", "Manta"],
  Peugeot: ["106 Rallye", "205 GTi", "206", "206 RC", "207", "208", "208 GTi", "306", "307", "308", "308 GTi", "RCZ", "406 Coupé", "3008"],
  Porsche: ["911 (964)", "911 (993)", "911 (996)", "911 (997)", "911 (991)", "911 (992)", "Boxster", "Cayman", "944", "924", "Cayenne", "Macan", "Panamera", "Taycan"],
  Renault: ["Clio", "Clio Sport / RS", "Mégane", "Mégane RS", "5 GT Turbo", "Twingo", "Captur", "Laguna", "Kadjar", "R4", "R8"],
  SEAT: ["Ibiza", "Ibiza Cupra", "León", "León FR", "León Cupra", "Arona", "Ateca", "Toledo", "Córdoba", "Altea", "600", "124", "1430"],
  Skoda: ["Octavia", "Octavia RS", "Fabia", "Superb", "Kamiq", "Karoq", "Kodiaq"],
  Subaru: ["Impreza WRX / STI", "BRZ", "Forester", "Legacy", "Outback", "XV"],
  Suzuki: ["Swift", "Swift Sport", "Jimny", "Vitara", "Samurai", "Ignis"],
  Tesla: ["Model 3", "Model Y", "Model S", "Model X"],
  Toyota: ["GT86", "GR86", "GR Yaris", "Supra (MK4)", "GR Supra (MK5)", "Celica", "MR2", "Corolla", "Yaris", "C-HR", "RAV4", "Land Cruiser", "Hilux"],
  Volkswagen: ["Golf MK1/MK2/MK3", "Golf MK4", "Golf MK5/MK6", "Golf MK7/MK8", "Golf GTI", "Golf R", "Polo", "Polo GTI", "Scirocco", "Passat", "Corrado", "Beetle", "Transporter T4/T5/T6", "Tiguan"],
  Volvo: ["240", "850 T-5R", "C30", "S40", "V40", "S60", "V60", "XC40", "XC60", "XC90"],
};

export const CURATED_MOTO_MAKES: Record<string, string[]> = {
  Aprilia: ["RS 125", "RS 457", "RS 660", "RSV4", "RSV Mille", "Tuono 660", "Tuono V4", "Shiver 750/900", "Dorsoduro", "Tuareg 660", "SR 50"],
  Benelli: ["TRK 502", "TRK 702", "Leoncino 500", "BN 125", "752S", "Tornado"],
  Beta: ["RR 125", "RR 250 2T", "RR 300 2T", "RR 350/430/480 4T", "Evo Trial", "Alp"],
  "BMW Motorrad": ["R 1200 GS", "R 1250 GS", "R 1300 GS", "F 750/850/900 GS", "S 1000 RR", "S 1000 R", "S 1000 XR", "F 900 R", "R nineT", "G 310 R/GS", "K 75", "K 100"],
  Bultaco: ["Sherpa T", "Frontera", "Metralla", "Pursang", "Lobito"],
  CFMoto: ["450SR", "450MT", "650NK", "700CL-X", "800MT", "800NK"],
  Derbi: ["Senda 50", "GPR 50/125", "Variant", "Terra 125", "Mulhacén"],
  Ducati: ["Monster 696/796/821/937", "Panigale V2", "Panigale V4", "848/1098/1198", "916/996/998", "Multistrada V2/V4/1200", "Hypermotard", "Scrambler", "Streetfighter V2/V4", "Diavel", "SuperSport"],
  GasGas: ["EC 250/300", "EC 350F", "MC 125/250/450", "TXT Racing Trial", "SM 700", "ES 700"],
  "Harley-Davidson": ["Sportster 883/1200", "Iron 883", "Forty-Eight", "Softail", "Fat Boy", "Street Bob", "Road King", "Street Glide", "Pan America 1250"],
  Honda: ["CB500F", "CB500X", "CB650R", "CB750 Hornet", "CB1000R", "CBR125R", "CBR500R", "CBR600F", "CBR600RR", "CBR1000RR Fireblade", "CRF250/300L", "CRF450R", "Africa Twin CRF1000/1100L", "Transalp XL750", "NC750X", "Rebel 500", "PCX 125", "SH125/300/350", "Forza 125/350", "X-ADV 750", "VFR 750/800"],
  Husqvarna: ["Svartpilen 125/401/701", "Vitpilen 401/701", "701 Supermoto", "701 Enduro", "TE 250/300", "FE 350/450/501", "Norden 901"],
  Indian: ["Scout", "Scout Bobber", "FTR 1200", "Chief", "Chieftain"],
  Kawasaki: ["Z125", "Z400", "Z650", "Z750", "Z800", "Z900", "Z1000", "Ninja 400", "Ninja 650", "Ninja ZX-6R", "Ninja ZX-10R", "Ninja H2", "Versys 650", "Versys 1000", "Vulcan S", "ER-6n/f", "KX250/450", "KLR 650"],
  KTM: ["125 Duke", "390 Duke", "790 Duke", "890 Duke", "1290 Super Duke R", "RC 125/390", "390 Adventure", "790/890 Adventure", "1290 Super Adventure", "EXC 250/300 TPI/TBI", "EXC-F 350/450/500", "690 SMC R", "690 Enduro R"],
  Kymco: ["Agility 125", "Super Dink 125/300/350", "AK 550", "DTX 125/350"],
  Montesa: ["Cota 4RT", "Cota 247/348/349", "Impala", "Enduro H6/H7"],
  "Moto Guzzi": ["V7", "V9", "V85 TT", "V100 Mandello", "Stelvio", "California"],
  "MV Agusta": ["Brutale 675/800/1000", "F3 675/800", "F4", "Dragster 800", "Turismo Veloce"],
  Piaggio: ["Liberty 125", "Medley 125", "Beverly 300/400", "MP3 300/400/530", "Zip 50"],
  Rieju: ["MRT 50", "MRT 125", "RS2/RS3", "MR 250/300", "Aventura 500", "Tango 125"],
  "Royal Enfield": ["Himalayan 411/450", "Interceptor 650", "Continental GT 650", "Meteor 350", "Classic 350", "Hunter 350"],
  Sherco: ["SE 250/300 Factory", "SEF 300/450", "ST Trial", "SM-R 50/125"],
  Suzuki: ["GSX-R 600", "GSX-R 750", "GSX-R 1000", "GSX-S 750", "GSX-S 1000", "GSX-8S", "SV650", "Gladius 650", "Bandit 600/650/1200", "V-Strom 650", "V-Strom 800/1050", "Hayabusa", "DR-Z 400", "Burgman 125/400/650", "RM-Z 250/450"],
  SYM: ["Symphony 125", "Jet 14", "Cruisym 300", "Maxsym TL 508"],
  Triumph: ["Street Triple 675/765", "Speed Triple 1050/1200", "Daytona 675", "Bonneville T100/T120", "Trident 660", "Tiger 660/800/900/1200", "Scrambler 900/1200", "Thruxton", "Rocket 3"],
  Vespa: ["Primavera 50/125", "Sprint 50/125", "GTS 125/300", "PX 125/150/200", "PK 75/125"],
  Voge: ["300 Rally", "525DSX", "650DSX", "900DSX", "SR4 Max"],
  Yamaha: ["MT-03", "MT-07", "MT-09", "MT-10", "MT-125", "YZF-R125", "YZF-R3", "YZF-R6", "YZF-R7", "YZF-R1", "Ténéré 700", "Tracer 7", "Tracer 9", "XSR700", "XSR900", "FZ6 / Fazer", "FZ8", "XJ6", "TMAX 500/530/560", "XMAX 125/300", "NMAX 125", "WR250/450F", "YZ125/250"],
  Zontes: ["G1 125", "U1 125", "T350", "M350", "703F"],
};

export function getCuratedMakes(type: VehicleType): string[] {
  const dict = type === "car" ? CURATED_CAR_MAKES : CURATED_MOTO_MAKES;
  return Object.keys(dict).sort((a, b) => a.localeCompare(b, "es"));
}

export function getCuratedModels(type: VehicleType, make: string): string[] {
  const dict = type === "car" ? CURATED_CAR_MAKES : CURATED_MOTO_MAKES;
  const normalized = make.trim().toLowerCase();
  for (const [key, models] of Object.entries(dict)) {
    if (key.toLowerCase() === normalized) {
      return models;
    }
  }
  return [];
}

export function normalizeBrandName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Keep known acronyms uppercase
  const acronyms = new Set(["BMW", "KTM", "SEAT", "MINI", "SYM", "GMC", "MG", "BYD", "DS", "MV"]);
  return trimmed
    .split(/\s+/)
    .map((word) => {
      const upper = word.toUpperCase();
      if (acronyms.has(upper)) return upper;
      if (word.includes("-")) {
        return word
          .split("-")
          .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
          .join("-");
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

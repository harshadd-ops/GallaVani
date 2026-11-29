import type { CatalogItem, Customer } from "@/lib/types";

/** Demo shop catalog. Prices are per unit in paise (illustrative 2026 street prices). */
export const SEED_CATALOG: CatalogItem[] = [
  { id: "atta", name: "Aashirvaad Atta", nameHi: "आशीर्वाद आटा", speak: "atta", unit: "kg", pricePaise: 5500, maxQtyMilli: 25000,
    aliases: ["aashirvaad atta", "ashirvad atta", "aashirwad atta", "ashirwad", "aashirvaad", "atta", "aata", "gehun ka atta", "aashirvad", "आटा", "आशीर्वाद"] },
  { id: "oil", name: "Fortune Oil", nameHi: "फॉर्च्यून तेल", speak: "tel", unit: "L", pricePaise: 14500, maxQtyMilli: 15000,
    aliases: ["fortune tel", "fortune oil", "forchun tel", "fortune", "forchun", "tel", "oil", "refined", "refined tel", "sarson tel", "तेल", "फॉर्च्यून"] },
  { id: "salt", name: "Tata Salt", nameHi: "टाटा नमक", speak: "namak", unit: "pack", pricePaise: 2800, maxQtyMilli: 10000,
    aliases: ["tata namak", "tata salt", "namak", "salt", "नमक"] },
  { id: "dal", name: "Toor Dal", nameHi: "तूर दाल", speak: "toor dal", unit: "kg", pricePaise: 16000, maxQtyMilli: 10000,
    aliases: ["toor dal", "toor daal", "tur dal", "arhar dal", "arhar", "dal", "daal", "दाल", "अरहर"] },
  { id: "sugar", name: "Sugar", nameHi: "चीनी", speak: "chini", unit: "kg", pricePaise: 4400, maxQtyMilli: 20000,
    aliases: ["chini", "cheeni", "shakkar", "sakkar", "sugar", "चीनी", "शक्कर"] },
  { id: "parleg", name: "Parle-G", nameHi: "पारले-जी", speak: "Parle-G", unit: "pack", pricePaise: 1000, maxQtyMilli: 50000,
    aliases: ["parle g", "parle ji", "parleg", "parle", "biscuit", "biskut", "पारले"] },
  { id: "milk", name: "Amul Milk", nameHi: "अमूल दूध", speak: "doodh", unit: "pack", pricePaise: 3400, maxQtyMilli: 20000,
    aliases: ["amul doodh", "amul milk", "doodh", "dudh", "milk", "amul", "दूध", "अमूल"] },
  { id: "maggi", name: "Maggi", nameHi: "मैगी", speak: "Maggi", unit: "pack", pricePaise: 1400, maxQtyMilli: 50000,
    aliases: ["maggi", "magi", "maggie", "noodles", "मैगी"] },
  { id: "rice", name: "Basmati Rice", nameHi: "बासमती चावल", speak: "chawal", unit: "kg", pricePaise: 9000, maxQtyMilli: 25000,
    aliases: ["basmati chawal", "basmati", "chawal", "chaawal", "rice", "चावल"] },
  { id: "surf", name: "Surf Excel", nameHi: "सर्फ एक्सेल", speak: "Surf", unit: "pack", pricePaise: 6500, maxQtyMilli: 10000,
    aliases: ["surf excel", "surf", "sarf", "washing powder", "सर्फ"] },
  { id: "butter", name: "Amul Butter", nameHi: "अमूल बटर", speak: "makkhan", unit: "pack", pricePaise: 5800, maxQtyMilli: 10000,
    aliases: ["amul butter", "butter", "makkhan", "makhan", "मक्खन"] },
  { id: "eggs", name: "Eggs", nameHi: "अंडे", speak: "ande", unit: "dozen", pricePaise: 8400, maxQtyMilli: 10000,
    aliases: ["ande", "anda", "egg", "eggs", "अंडे", "अंडा"] },
  { id: "tea", name: "Chai Patti", nameHi: "चाय पत्ती", speak: "chai patti", unit: "kg", pricePaise: 48000, maxQtyMilli: 5000,
    aliases: ["chai patti", "chai", "chay", "tea", "tata tea", "patti", "चाय"] },
  { id: "haldi", name: "Haldi", nameHi: "हल्दी", speak: "haldi", unit: "pack", pricePaise: 3000, maxQtyMilli: 10000,
    aliases: ["haldi", "turmeric", "हल्दी"] },
  { id: "poha", name: "Poha", nameHi: "पोहा", speak: "poha", unit: "kg", pricePaise: 5000, maxQtyMilli: 10000,
    aliases: ["poha", "chivda", "पोहा"] },
  { id: "besan", name: "Besan", nameHi: "बेसन", speak: "besan", unit: "kg", pricePaise: 9500, maxQtyMilli: 10000,
    aliases: ["besan", "basan", "बेसन"] },
  { id: "soap", name: "Lux Soap", nameHi: "लक्स साबुन", speak: "sabun", unit: "pc", pricePaise: 3800, maxQtyMilli: 20000,
    aliases: ["lux sabun", "lux", "sabun", "saabun", "soap", "साबुन"] },
  { id: "paste", name: "Colgate", nameHi: "कोलगेट", speak: "Colgate", unit: "pc", pricePaise: 5500, maxQtyMilli: 10000,
    aliases: ["colgate", "kolgate", "toothpaste", "paste", "manjan", "कोलगेट"] },
];

export const SEED_CUSTOMERS: Customer[] = [
  { id: "c-ramesh-2", name: "Ramesh Sharma", aliases: ["ramesh", "ramesh sharma", "sharma ji", "ramesh bhai"], locality: "Gali 2", localityNo: 2, phone: "919800000002", waOptIn: true },
  { id: "c-ramesh-5", name: "Ramesh Sharma", aliases: ["ramesh", "ramesh sharma", "sharma ji", "ramesh bhai"], locality: "Gali 5", localityNo: 5, phone: "919800000005", waOptIn: true },
  { id: "c-sunita", name: "Sunita Devi", aliases: ["sunita", "sunita devi", "sunita ji", "sunita didi"], locality: "Gali 1", localityNo: 1, phone: "919800000011", waOptIn: true },
  { id: "c-arif", name: "Mohd. Arif", aliases: ["arif", "arif bhai", "mohammad arif", "mohd arif", "aarif"], locality: "Gali 3", localityNo: 3, phone: "919800000013", waOptIn: false },
];

/** Opening balances (paise) written as opening events on first run. */
export const SEED_OPENING: Record<string, number> = {
  "c-ramesh-2": 0,
  "c-ramesh-5": 42000,
  "c-sunita": 18000,
  "c-arif": 0,
};

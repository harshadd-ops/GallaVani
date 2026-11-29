import type { Case } from "./corpus";

/**
 * HELD-OUT set: written after the engine was tuned on corpus.ts, scored once, and NOT used for tuning.
 * Its accuracy is reported separately in eval/REPORT.md as the honest generalisation number.
 */
const S = ["c-sunita"];
const A = ["c-arif"];
const R2 = ["c-ramesh-2"];
const R5 = ["c-ramesh-5"];
const R = ["c-ramesh-2", "c-ramesh-5"];

export const HELDOUT: Case[] = ([
  ["Sunita ji ke khaate mein teen kilo chawal aur do packet namak", { intent: "CREDIT_SALE", customers: S, lines: [["rice", 3000], ["salt", 2000]] }],
  ["Arif ko chaar packet Maggi, ek Colgate", { intent: "CREDIT_SALE", customers: A, lines: [["maggi", 4000], ["paste", 1000]] }],
  ["Ramesh gali paanch ko aadha kilo chai patti", { intent: "CREDIT_SALE", customers: R5, lines: [["tea", 500]] }],
  ["Ramesh gali do ke naam dhai kilo atta likh do", { intent: "CREDIT_SALE", customers: R2, lines: [["atta", 2500]] }],
  ["Sunita ko ek kilo besan nahi, dedh kilo besan", { intent: "CREDIT_SALE", customers: S, lines: [["besan", 1500]] }],
  ["Arif ke khaate mein do litre tel aur sau rupaye jama", { intent: "CREDIT_SALE", customers: A, lines: [["oil", 2000]], cash: 10000 }],
  ["Sunita Devi ne teen sau rupaye jama kiye", { intent: "PAYMENT", customers: S, amount: 30000 }],
  ["Arif ne do sau pachaas rupaye diye", { intent: "PAYMENT", customers: A, amount: 25000 }],
  ["Ramesh gali paanch ne paanch sau rupaye jama kiye", { intent: "PAYMENT", customers: R5, amount: 50000 }],
  ["Sunita ka kitna baaki hai", { intent: "LOOKUP_BALANCE", customers: S }],
  ["aaj kitna udhaar diya", { intent: "LOOKUP_DAY" }],
  ["Sunita ko paanch Parle G aur do Maggi aur ek Surf", { intent: "CREDIT_SALE", customers: S, lines: [["parleg", 5000], ["maggi", 2000], ["surf", 1000]] }],
  ["Arif ko pau kilo haldi", { intent: "CREDIT_SALE", customers: A, lines: [["haldi", 250]], clarify: true }],
  ["Sunita ko saadhe paanch kilo atta", { intent: "CREDIT_SALE", customers: S, lines: [["atta", 5500]] }],
  ["Arif ko ek kilo poha aur aadha kilo besan, pachaas rupaye nagad", { intent: "CREDIT_SALE", customers: A, lines: [["poha", 1000], ["besan", 500]], cash: 5000 }],
  ["Ramesh ko ek litre tel", { intent: "CREDIT_SALE", customers: R, lines: [["oil", 1000]], clarify: true }],
  ["Sunita ko teen Maggi, sorry, chaar Maggi", { intent: "CREDIT_SALE", customers: S, lines: [["maggi", 4000]] }],
  ["Arif ko do darjan ande", { intent: "CREDIT_SALE", customers: A, lines: [["eggs", 2000]] }],
  ["सुनीता को एक लीटर तेल और दो किलो चीनी", { intent: "CREDIT_SALE", customers: S, lines: [["oil", 1000], ["sugar", 2000]] }],
  ["आरिफ ने पांच सौ रुपये जमा किए", { intent: "PAYMENT", customers: A, amount: 50000 }],
  ["सुनीता का बाकी कितना है", { intent: "LOOKUP_BALANCE", customers: S }],
  ["Sunita ko 1 kg dal aur 2 Lux", { intent: "CREDIT_SALE", customers: S, lines: [["dal", 1000], ["soap", 2000]] }],
  ["Arif ko ek kilo basmati aur ek Amul makkhan", { intent: "CREDIT_SALE", customers: A, lines: [["rice", 1000], ["butter", 1000]] }],
  ["teen packet doodh nagad", { intent: "CASH_SALE", lines: [["milk", 3000]] }],
  ["Gopal ke khaate mein do Parle G", { intent: "CREDIT_SALE", newCustomer: "Gopal", lines: [["parleg", 2000]] }],
  ["Sunita ko ek kilo chini aur ek kilo chini aur", { intent: "CREDIT_SALE", customers: S, lines: [["sugar", 2000]] }],
  ["pichla wala wapas lo", { intent: "UNDO" }],
  ["Arif ko do sau gram chai patti aur ek kilo shakkar", { intent: "CREDIT_SALE", customers: A, lines: [["tea", 200], ["sugar", 1000]] }],
  ["Sunita didi ke khaate mein sawa teen kilo chawal", { intent: "CREDIT_SALE", customers: S, lines: [["rice", 3250]] }],
  ["Arif ko das rupaye ka namak", { intent: "CREDIT_SALE", customers: A, lines: [["salt", 357]] }],
] as Array<[string, Case["expect"]]>).map(([text, expect], i) => ({ id: `ho-${String(i + 1).padStart(2, "0")}`, cat: "heldout", text, expect }));

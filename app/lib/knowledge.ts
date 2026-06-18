// SahhaAI clinical knowledge base.
// Field-oriented wound-care protocols + the materials a Moroccan rural clinic
// or household actually has, with what each looks like and its Darija name.
// Reviewed against WHO basic wound-management and first-aid guidance.
// THIS IS DECISION SUPPORT — a trained health worker stays in the loop.

export type Lang = "fr" | "ar" | "darija" | "en";

export interface Material {
  id: string;
  // names per language; `darija` is Latin-script Darija the nurse can say aloud
  name: Record<Lang, string>;
  looksLike: Record<Lang, string>; // plain description so a villager can find it
  emoji: string;
  note?: Record<Lang, string>;
}

export interface CareStep {
  order: number;
  text: Record<Lang, string>;
}

export interface Protocol {
  id: string;
  label: Record<Lang, string>;
  redFlags: Record<Lang, string[]>; // when to STOP and evacuate
  materials: string[]; // material ids
  steps: CareStep[];
}

// ---- Materials commonly available in Moroccan clinics / souks / homes ----
export const MATERIALS: Record<string, Material> = {
  clean_water: {
    id: "clean_water",
    name: { fr: "Eau propre / bouillie", ar: "ماء نظيف", darija: "lma n9i", en: "Clean / boiled water" },
    looksLike: { fr: "Eau claire, bouillie puis refroidie", ar: "ماء صافٍ مغلي ثم مبرد", darija: "lma safi, ghliti o brrditi", en: "Clear water, boiled then cooled" },
    emoji: "💧",
  },
  saline: {
    id: "saline",
    name: { fr: "Sérum physiologique", ar: "محلول ملحي", darija: "sirom / lma dyal lmel7", en: "Saline solution" },
    looksLike: { fr: "Petite poche/flacon transparent, liquide clair", ar: "قارورة شفافة بسائل صافٍ", darija: "9ar3a baida fiha lma safi", en: "Clear pouch/bottle of clear liquid" },
    emoji: "🧴",
  },
  antiseptic: {
    id: "antiseptic",
    name: { fr: "Antiseptique (povidone iodée / chlorhexidine)", ar: "مطهر", darija: "moTahhir / l'eau oxygénée wlla bétadine", en: "Antiseptic (povidone-iodine / chlorhexidine)" },
    looksLike: { fr: "Liquide brun-orangé (Bétadine) ou incolore", ar: "سائل بني برتقالي أو شفاف", darija: "lma loni 9hwi (bétadine) wlla bla loune", en: "Brown-orange (Betadine) or colorless liquid" },
    emoji: "🟤",
    note: { fr: "Ne pas verser dans une plaie profonde", ar: "لا يُسكب داخل جرح عميق", darija: "matsbbo7 f jr7 3mi9", en: "Do not pour into a deep wound" },
  },
  sterile_gauze: {
    id: "sterile_gauze",
    name: { fr: "Compresses stériles", ar: "شاش معقم", darija: "chach m39am", en: "Sterile gauze" },
    looksLike: { fr: "Carrés de tissu blanc dans sachet scellé", ar: "مربعات قماش أبيض في كيس مغلق", darija: "9Ta3 byaD f sachet msdod", en: "White cloth squares in a sealed packet" },
    emoji: "🧇",
  },
  bandage: {
    id: "bandage",
    name: { fr: "Bande / pansement", ar: "ضمادة", darija: "fasma / bandage", en: "Bandage" },
    looksLike: { fr: "Rouleau de tissu ou bande adhésive", ar: "لفافة قماش أو لاصق", darija: "rolo dyal lkttan wlla lsa9", en: "Roll of cloth or adhesive strip" },
    emoji: "🩹",
  },
  gloves: {
    id: "gloves",
    name: { fr: "Gants", ar: "قفازات", darija: "lgwanT", en: "Gloves" },
    looksLike: { fr: "Gants fins en latex/nitrile", ar: "قفازات رقيقة", darija: "gwanT r9a9", en: "Thin latex/nitrile gloves" },
    emoji: "🧤",
  },
  tweezers: {
    id: "tweezers",
    name: { fr: "Pince", ar: "ملقط", darija: "mel9aT / pince", en: "Tweezers" },
    looksLike: { fr: "Petite pince métallique", ar: "ملقط معدني صغير", darija: "mel9aT 9didi Sghir", en: "Small metal pincer" },
    emoji: "🤏",
  },
  clean_cloth: {
    id: "clean_cloth",
    name: { fr: "Tissu propre", ar: "قماش نظيف", darija: "kttan n9i", en: "Clean cloth" },
    looksLike: { fr: "Tissu propre repassé (pression sur saignement)", ar: "قماش نظيف", darija: "kttan n9i o m3kwi", en: "Clean ironed cloth (for pressure)" },
    emoji: "🧻",
  },
};

// ---- Protocols ----
export const PROTOCOLS: Record<string, Protocol> = {
  minor_cut: {
    id: "minor_cut",
    label: { fr: "Coupure superficielle", ar: "جرح سطحي", darija: "jr7 khfif", en: "Minor cut / abrasion" },
    redFlags: {
      fr: ["Saignement qui ne s'arrête pas après 10 min de pression", "Plaie qui béante / besoin de points", "Signes d'infection (pus, rougeur qui s'étend, fièvre)"],
      ar: ["نزيف لا يتوقف بعد 10 دقائق ضغط", "جرح متسع يحتاج خياطة", "علامات عدوى (صديد، احمرار، حمى)"],
      darija: ["dem mab9ach wa9f mn b3d 10 d9ay9 dl pression", "jr7 mfto7 bezzaf khasso couture", "3lamat lmicrob: lmedda, l7omra katzid, s5ana"],
      en: ["Bleeding won't stop after 10 min pressure", "Gaping wound needing stitches", "Infection signs (pus, spreading redness, fever)"],
    },
    materials: ["gloves", "clean_water", "saline", "antiseptic", "sterile_gauze", "bandage"],
    steps: [
      { order: 1, text: { fr: "Lavez-vous les mains, mettez des gants.", ar: "اغسل يديك والبس القفازات.", darija: "ghsel ydik o lbes lgwanT.", en: "Wash hands, put on gloves." } },
      { order: 2, text: { fr: "Rincez la plaie à l'eau propre ou au sérum.", ar: "اغسل الجرح بماء نظيف أو محلول ملحي.", darija: "ghsel jr7 b lma n9i wlla sirom.", en: "Rinse the wound with clean water or saline." } },
      { order: 3, text: { fr: "Tamponnez le pourtour avec un antiseptique.", ar: "طهّر حول الجرح.", darija: "TaHHar 7wala jr7 b moTahhir.", en: "Dab antiseptic around the wound." } },
      { order: 4, text: { fr: "Couvrez d'une compresse stérile et d'une bande.", ar: "غطِّ بشاش معقم وضمادة.", darija: "ghTTi b chach m39am o fasma.", en: "Cover with sterile gauze and a bandage." } },
      { order: 5, text: { fr: "Changez le pansement chaque jour; surveillez l'infection.", ar: "غيّر الضماد يوميًا وراقب العدوى.", darija: "bdel lpansement kol nhar o 3ss 3la lmicrob.", en: "Change dressing daily; watch for infection." } },
    ],
  },
  deep_wound: {
    id: "deep_wound",
    label: { fr: "Plaie profonde / saignement abondant", ar: "جرح عميق / نزيف", darija: "jr7 3mi9 / dem bezzaf", en: "Deep wound / heavy bleeding" },
    redFlags: {
      fr: ["Sang qui jaillit (artère) → URGENCE", "Membre froid/pâle/insensible", "Objet planté: NE PAS retirer", "Évacuer vers un centre de santé"],
      ar: ["دم يتدفق بقوة (شريان) → طارئ", "طرف بارد/شاحب/فاقد الإحساس", "جسم مغروز: لا تنزعه", "أخلِ نحو مركز صحي"],
      darija: ["dem kayTle3 b 9owwa (chiryan) → mosta3jal", "lTraf bared/SfaR/ma7ess walo", "7aja mghrouza: matchddha", "siftou l centre santé"],
      en: ["Spurting blood (artery) → EMERGENCY", "Cold/pale/numb limb", "Embedded object: do NOT remove", "Evacuate to a health center"],
    },
    materials: ["gloves", "clean_cloth", "sterile_gauze", "bandage", "saline"],
    steps: [
      { order: 1, text: { fr: "Gants. Appuyez fort directement sur la plaie.", ar: "قفازات. اضغط بقوة مباشرة على الجرح.", darija: "lgwanT. 9bel b 9owwa nichan 3la jr7.", en: "Gloves. Press hard directly on the wound." } },
      { order: 2, text: { fr: "Maintenez la pression 10 min sans regarder.", ar: "حافظ على الضغط 10 دقائق دون رفع.", darija: "khelli l'pression 10 d9ay9 bla matrf3.", en: "Hold pressure 10 min without lifting." } },
      { order: 3, text: { fr: "Surélevez le membre au-dessus du cœur.", ar: "ارفع الطرف فوق مستوى القلب.", darija: "rfe3 lTraf fo9 l9elb.", en: "Raise the limb above heart level." } },
      { order: 4, text: { fr: "Pansement compressif. Ne retirez pas un objet planté.", ar: "ضماد ضاغط. لا تنزع جسمًا مغروزًا.", darija: "fasma DaghTa. matchdd 7aja mghrouza.", en: "Pressure dressing. Don't remove embedded objects." } },
      { order: 5, text: { fr: "Évacuez immédiatement. Surveillez le choc.", ar: "أخلِ فورًا وراقب الصدمة.", darija: "sift daba o 3ss 3la l'choc.", en: "Evacuate now. Watch for shock." } },
    ],
  },
  burn: {
    id: "burn",
    label: { fr: "Brûlure", ar: "حرق", darija: "7ri9", en: "Burn" },
    redFlags: {
      fr: ["Brûlure étendue / visage / mains / parties génitales", "Cloques importantes, peau noire/blanche", "Brûlure électrique ou chimique → évacuer"],
      ar: ["حرق واسع / الوجه / اليدين", "فقاعات كبيرة، جلد أسود/أبيض", "حرق كهربائي أو كيميائي → إخلاء"],
      darija: ["7ri9 wass3 / lwjeh / lidin", "f0qa3i kbar, jeld k7el/byeD", "7ri9 dyal traw wlla chimique → sift"],
      en: ["Large burn / face / hands / genitals", "Large blisters, black/white skin", "Electrical or chemical burn → evacuate"],
    },
    materials: ["clean_water", "gloves", "sterile_gauze", "clean_cloth"],
    steps: [
      { order: 1, text: { fr: "Refroidissez à l'eau courante propre 20 min.", ar: "برّد بماء جارٍ نظيف 20 دقيقة.", darija: "brred b lma jari n9i 20 d9i9a.", en: "Cool under clean running water 20 min." } },
      { order: 2, text: { fr: "Retirez bagues/vêtements non collés.", ar: "انزع الخواتم والملابس غير الملتصقة.", darija: "7yyed lkhwatem o l7wayej li ma lsaqach.", en: "Remove rings/clothing that isn't stuck." } },
      { order: 3, text: { fr: "NE percez PAS les cloques. Pas de dentifrice/beurre.", ar: "لا تفقأ الفقاعات. لا معجون/زبدة.", darija: "matfq3ch lf0qa3i. la dentifrice la zebda.", en: "Do NOT pop blisters. No toothpaste/butter." } },
      { order: 4, text: { fr: "Couvrez sans serrer (compresse propre/film).", ar: "غطِّ برفق بشاش نظيف.", darija: "ghTTi b chwiya b chach n9i.", en: "Cover loosely (clean gauze/cling film)." } },
      { order: 5, text: { fr: "Donnez à boire si conscient; évacuez si grave.", ar: "اسقِه إن كان واعيًا؛ أخلِ إن كان خطيرًا.", darija: "39ih ila kan wa3i; sift ila kan khTir.", en: "Give fluids if conscious; evacuate if severe." } },
    ],
  },
};

export const DARIJA_PHRASES: { darija: string; en: string; fr: string }[] = [
  { darija: "wach kaywej3ek?", en: "Does it hurt?", fr: "Est-ce que ça fait mal ?" },
  { darija: "men imta hada jr7?", en: "Since when is this wound?", fr: "Depuis quand cette plaie ?" },
  { darija: "bda DaR / matel9ich", en: "Stay still / don't move", fr: "Ne bougez pas" },
  { darija: "ghadi ndawik, matkhafch", en: "I'll treat you, don't be afraid", fr: "Je vais vous soigner, n'ayez pas peur" },
  { darija: "khassek tmchi l sbitar", en: "You need to go to the hospital", fr: "Vous devez aller à l'hôpital" },
];

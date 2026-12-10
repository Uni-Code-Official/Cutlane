export type InterfaceLanguage = "en" | "hi" | "ar";
const key = "cutlane.interface-language";

const hindi: Record<string, string | undefined> = {
  Edit: "संपादन", Color: "रंग", Audio: "ऑडियो", Media: "मीडिया", Text: "टेक्स्ट", Stickers: "स्टिकर",
  Transitions: "ट्रांज़िशन", Animations: "ऐनिमेशन", Effects: "इफ़ेक्ट", Filters: "फ़िल्टर", Preview: "पूर्वावलोकन",
  Workspaces: "कार्यस्थान", "Compound clips": "संयुक्त क्लिप", Jobs: "कार्य", Export: "एक्सपोर्ट", Import: "इम्पोर्ट",
  "Open project": "प्रोजेक्ट खोलें", "Save project": "प्रोजेक्ट सहेजें", "Create project": "प्रोजेक्ट बनाएँ",
  "Keyboard shortcuts": "कीबोर्ड शॉर्टकट", Plugins: "प्लगइन", "Command palette": "कमांड खोज",
  "Editor preferences": "एडिटर की प्राथमिकताएँ", Preferences: "प्राथमिकताएँ", "Interface language": "इंटरफ़ेस की भाषा",
  "Interface scale": "इंटरफ़ेस का आकार", "High contrast": "उच्च कंट्रास्ट", "Default still duration": "स्थिर चित्र की डिफ़ॉल्ट अवधि",
  "Default title duration": "शीर्षक की डिफ़ॉल्ट अवधि", "Autosave delay": "स्वचालित सेव का अंतराल", "Local-only mode": "केवल स्थानीय मोड",
  "Project settings": "प्रोजेक्ट सेटिंग", "Close dialog": "संवाद बंद करें", "Background jobs": "बैकग्राउंड कार्य",
  "Pause queue": "कार्य कतार रोकें", "Resume queue": "कार्य कतार फिर शुरू करें", "No background jobs.": "कोई बैकग्राउंड कार्य नहीं है।",
  "Pause multicam": "मल्टीकैम रोकें", "Play multicam": "मल्टीकैम चलाएँ", "Main timeline": "मुख्य टाइमलाइन",
};

const arabic: Record<string, string | undefined> = {
  Edit: "تحرير", Color: "الألوان", Audio: "الصوت", Media: "الوسائط", Text: "النص", Stickers: "الملصقات",
  Transitions: "الانتقالات", Animations: "الحركة", Effects: "المؤثرات", Filters: "الفلاتر", Preview: "معاينة",
  Workspaces: "مساحات العمل", "Compound clips": "المقاطع المركبة", Jobs: "المهام", Export: "تصدير", Import: "استيراد",
  "Open project": "فتح مشروع", "Save project": "حفظ المشروع", "Create project": "إنشاء مشروع",
  "Keyboard shortcuts": "اختصارات لوحة المفاتيح", Plugins: "الإضافات", "Command palette": "لوحة الأوامر",
  "Editor preferences": "تفضيلات المحرر", Preferences: "التفضيلات", Settings: "الإعدادات", "Interface language": "لغة الواجهة",
  "Interface scale": "حجم الواجهة", "High contrast": "تباين عالٍ", "Default still duration": "مدة الصورة الثابتة الافتراضية",
  "Default title duration": "مدة العنوان الافتراضية", "Autosave delay": "فاصل الحفظ التلقائي", "Local-only mode": "الوضع المحلي فقط",
  "Project settings": "إعدادات المشروع", "Close dialog": "إغلاق النافذة", "Background jobs": "المهام في الخلفية",
  "Pause queue": "إيقاف قائمة الانتظار", "Resume queue": "استئناف قائمة الانتظار", "No background jobs.": "لا توجد مهام في الخلفية.",
  "Pause multicam": "إيقاف عرض الكاميرات", "Play multicam": "تشغيل عرض الكاميرات", "Main timeline": "الخط الزمني الرئيسي",
  "Asset library": "مكتبة الوسائط", "Clip inspector": "خصائص المقطع", "Project viewer": "عارض المشروع", Timeline: "الخط الزمني",
  "Layer parenting and expressions": "ربط الطبقات والتعبيرات", "Keyframe graph": "منحنى الإطارات الرئيسية",
  "Reduce room reverb": "تقليل صدى الغرفة", "Stabilize video": "تثبيت الفيديو", "Timeline index": "فهرس الخط الزمني",
};
const translations: Partial<Record<InterfaceLanguage, Record<string, string | undefined>>> = { ar: arabic, hi: hindi };

export function readInterfaceLanguage(): InterfaceLanguage {
  const language = localStorage.getItem(key);
  return language === "hi" || language === "ar" ? language : "en";
}

export function setInterfaceLanguage(language: InterfaceLanguage) {
  localStorage.setItem(key, language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
}

export function interfaceText(language: InterfaceLanguage, text: string) {
  return translations[language]?.[text] ?? text;
}

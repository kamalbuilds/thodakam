export const LANGUAGES = {
  hi: { code: 'hi-IN', name: 'Hindi', native: 'हिन्दी', caller: 'ritu_hi_customer_warm', shop: 'rahul_hi_conversational' },
  bn: { code: 'bn-IN', name: 'Bengali', native: 'বাংলা', caller: 'roopa_bn_conversational', shop: 'arnab_bn_conversation' },
  ta: { code: 'ta-IN', name: 'Tamil', native: 'தமிழ்', caller: 'thenmozhi_ta_customer', shop: 'arun_ta_customer' },
  te: { code: 'te-IN', name: 'Telugu', native: 'తెలుగు', caller: 'bindu_te_customer', shop: 'srinath_te_customer' },
  kn: { code: 'kn-IN', name: 'Kannada', native: 'ಕನ್ನಡ', caller: 'sahana_kn_customer', shop: 'darshan_kn_customer' },
  ml: { code: 'ml-IN', name: 'Malayalam', native: 'മലയാളം', caller: 'nimisha_ml_companion', shop: 'sreejith_ml_customer' },
  mr: { code: 'mr-IN', name: 'Marathi', native: 'मराठी', caller: 'ishita_mr_conversational', shop: 'nilesh_mr_conversation' },
  gu: { code: 'gu-IN', name: 'Gujarati', native: 'ગુજરાતી', caller: 'pooja_gu_customer', shop: 'bhavik_gu_conversation' },
  pa: { code: 'pa-IN', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', caller: 'anand_pa_customer', shop: 'anand_pa_conversation' },
  od: { code: 'od-IN', name: 'Odia', native: 'ଓଡ଼ିଆ', caller: 'ipsita_or_customer', shop: 'manas_or_customer' },
  en: { code: 'en-IN', name: 'English', native: 'English', caller: 'shalini_en_customer', shop: 'deven_en_conversation' },
} as const;

export type Lang = keyof typeof LANGUAGES;
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && Object.hasOwn(LANGUAGES, v);

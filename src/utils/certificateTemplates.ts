import {
  CertificateLanguage,
  CertificatePadSettings,
  CertificateRecord,
  CertificateTemplateStyle,
  CertificateType,
} from "../types";
import { toBengaliDate, toBengaliNumber, toEnglishNumber } from "./dateFormatter";

export const VALID_CERTIFICATE_LANGUAGES: CertificateLanguage[] = [
  "bn",
  "en",
  "ar",
];

export interface CertificateLanguageOption {
  id: CertificateLanguage;
  labelBn: string;
  nativeLabel: string;
  dir: "ltr" | "rtl";
}

export const CERTIFICATE_LANGUAGE_OPTIONS: CertificateLanguageOption[] = [
  { id: "bn", labelBn: "বাংলা", nativeLabel: "বাংলা", dir: "ltr" },
  { id: "en", labelBn: "ইংরেজি", nativeLabel: "English", dir: "ltr" },
  { id: "ar", labelBn: "আরবি", nativeLabel: "العربية", dir: "rtl" },
];

export const getCertificateLanguageLabel = (
  lang?: CertificateLanguage
): string => {
  switch (lang) {
    case "en":
      return "English";
    case "ar":
      return "العربية";
    default:
      return "বাংলা";
  }
};

export const getCertificateLanguageLabelBn = (
  lang?: CertificateLanguage
): string => {
  switch (lang) {
    case "en":
      return "ইংরেজি";
    case "ar":
      return "আরবি";
    default:
      return "বাংলা";
  }
};

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

const normalizeDigitsToAscii = (val: string | number): string => {
  if (val === null || val === undefined) return "";
  const str = toEnglishNumber(String(val));
  return str.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
};

export const toArabicNumber = (val: string | number): string => {
  const ascii = normalizeDigitsToAscii(val);
  return ascii.replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
};

export const formatCertificateNumber = (
  val: string | number,
  language: CertificateLanguage = "bn"
): string => {
  if (val === null || val === undefined || val === "") return "";
  if (language === "ar") return toArabicNumber(val);
  if (language === "en") return normalizeDigitsToAscii(val);
  return toBengaliNumber(normalizeDigitsToAscii(val));
};

const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const AR_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export const formatCertificateDate = (
  ddmmyyyy: string,
  language: CertificateLanguage = "bn"
): string => {
  if (!ddmmyyyy) return "";
  if (language === "bn") return toBengaliDate(ddmmyyyy);

  const clean = normalizeDigitsToAscii(ddmmyyyy).trim();
  const parts = clean.split(/[\s/-]+/).map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return formatCertificateNumber(ddmmyyyy, language);
  }
  const [day, month, year] = parts;
  const monthIdx = month - 1;
  if (monthIdx < 0 || monthIdx > 11) {
    return formatCertificateNumber(ddmmyyyy, language);
  }

  const dd = String(day).padStart(2, "0");
  if (language === "en") {
    return `${dd} ${EN_MONTHS[monthIdx]} ${year}`;
  }
  return `${toArabicNumber(dd)} ${AR_MONTHS[monthIdx]} ${toArabicNumber(year)} م`;
};

export interface CertificateTypeInfo {
  type: CertificateType;
  titleBn: string;
  titleEn: string;
  titleAr: string;
  prefix: string;
  shortDesc: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  defaultPurpose: string;
  defaultAchievement: string;
  defaultCharacter: string;
  defaultPurposeByLang: Record<CertificateLanguage, string>;
  defaultAchievementByLang: Record<CertificateLanguage, string>;
  defaultCharacterByLang: Record<CertificateLanguage, string>;
}

export const CERTIFICATE_TYPE_META: Record<CertificateType, CertificateTypeInfo> = {
  testimonial: {
    type: "testimonial",
    titleBn: "প্রশংসা পত্র",
    titleEn: "Testimonial",
    titleAr: "شهادة حُسن السيرة والسلوك",
    prefix: "PR",
    shortDesc: "শিক্ষার্থীর উত্তম চরিত্র, শৃঙ্খলা, আচার-আচরণ ও প্রাতিষ্ঠানিক সুনামের সনদ",
    accentBg: "bg-emerald-50 dark:bg-emerald-950/40",
    accentText: "text-emerald-700 dark:text-emerald-300",
    accentBorder: "border-emerald-200 dark:border-emerald-800/60",
    defaultPurpose: "উচ্চতর শ্রেণিতে ভর্তি ও দাপ্তরিক প্রয়োজনে",
    defaultAchievement: "",
    defaultCharacter: "অত্যন্ত ভদ্র, বিনয়ী, নিয়মানুবর্তী এবং প্রশংসনীয়",
    defaultPurposeByLang: {
      bn: "উচ্চতর শ্রেণিতে ভর্তি ও দাপ্তরিক প্রয়োজনে",
      en: "for higher admission and official purposes",
      ar: "للتحاق بالصفوف العليا والأغراض الرسمية",
    },
    defaultAchievementByLang: {
      bn: "",
      en: "",
      ar: "",
    },
    defaultCharacterByLang: {
      bn: "অত্যন্ত ভদ্র, বিনয়ী, নিয়মানুবর্তী এবং প্রশংসনীয়",
      en: "courteous, disciplined, diligent, and highly praiseworthy",
      ar: "حسن الخلق، ملتزم بالآداب والنظام، ومحمود السيرة والسلوك",
    },
  },
  bonafide: {
    type: "bonafide",
    titleBn: "প্রত্যয়ন পত্র",
    titleEn: "Bonafide Certificate",
    titleAr: "شهادة إثبات قيد وانتظام",
    prefix: "PT",
    shortDesc: "বর্তমান বা পূর্ববর্তী শিক্ষাবর্ষে নিয়মিত অধ্যয়নরত থাকার দাপ্তরিক প্রত্যয়ন",
    accentBg: "bg-sky-50 dark:bg-sky-950/40",
    accentText: "text-sky-700 dark:text-sky-300",
    accentBorder: "border-sky-200 dark:border-sky-800/60",
    defaultPurpose: "পাসপোর্ট / জন্ম নিবন্ধন / বৃত্তি ও প্রাতিষ্ঠানিক যাচাইকরণের জন্য",
    defaultAchievement: "",
    defaultCharacter: "ভালো ও সন্তোষজনক",
    defaultPurposeByLang: {
      bn: "পাসপোর্ট / জন্ম নিবন্ধন / বৃত্তি ও প্রাতিষ্ঠানিক যাচাইকরণের জন্য",
      en: "passport, birth registration, scholarship, or official verification",
      ar: "لأغراض جواز السفر أو المنح الدراسية أو التحقق الرسمي",
    },
    defaultAchievementByLang: {
      bn: "",
      en: "",
      ar: "",
    },
    defaultCharacterByLang: {
      bn: "ভালো ও সন্তোষজনক",
      en: "good and satisfactory",
      ar: "طيب ومُرضٍ",
    },
  },
  transfer: {
    type: "transfer",
    titleBn: "ছাড়পত্র",
    titleEn: "Transfer Certificate",
    titleAr: "شهادة انتقال وإخلاء طرف",
    prefix: "TC",
    shortDesc: "প্রতিষ্ঠান ত্যাগ, বকেয়া নিষ্পত্তি ও অন্যত্র ভর্তির ছাড়পত্র সনদ",
    accentBg: "bg-amber-50 dark:bg-amber-950/40",
    accentText: "text-amber-700 dark:text-amber-300",
    accentBorder: "border-amber-200 dark:border-amber-800/60",
    defaultPurpose: "অভিভাবকের আবেদন ও পারিবারিক স্থানান্তরের কারণে",
    defaultAchievement: "",
    defaultCharacter: "উত্তম ও শৃঙ্খলাপরায়ণ",
    defaultPurposeByLang: {
      bn: "অভিভাবকের আবেদন ও পারিবারিক স্থানান্তরের কারণে",
      en: "at the request of the guardian and family relocation",
      ar: "بناءً على طلب ولي الأمر وظروف الانتقال العائلي",
    },
    defaultAchievementByLang: {
      bn: "",
      en: "",
      ar: "",
    },
    defaultCharacterByLang: {
      bn: "উত্তম ও শৃঙ্খলাপরায়ণ",
      en: "good, respectful, and disciplined",
      ar: "حسن الخلق ومنضبط السلوك",
    },
  },
  merit: {
    type: "merit",
    titleBn: "কৃতিত্ব পত্র",
    titleEn: "Certificate of Merit",
    titleAr: "شهادة تقدير وتفوّق",
    prefix: "KR",
    shortDesc: "হিফজ সমাপনী, পরীক্ষায় শীর্ষস্থান ও প্রতিযোগিতায় অসামান্য সাফল্যের সম্মাননা",
    accentBg: "bg-violet-50 dark:bg-violet-950/40",
    accentText: "text-violet-700 dark:text-violet-300",
    accentBorder: "border-violet-200 dark:border-violet-800/60",
    defaultPurpose: "বিশেষ কৃতিত্ব ও মেধার স্বীকৃতিস্বরূপ",
    defaultAchievement: "বার্ষিক পরীক্ষায় কৃতিত্বপূর্ণ ফলাফল এবং দ্বীনি ও নৈতিক শিক্ষায় অসাধারণ সাফল্য",
    defaultCharacter: "আদর্শবান ও মেধাবী",
    defaultPurposeByLang: {
      bn: "বিশেষ কৃতিত্ব ও মেধার স্বীকৃতিস্বরূপ",
      en: "in recognition of outstanding academic merit and distinction",
      ar: "تقديراً لتفوقه العلمي وتميزه الملحوظ",
    },
    defaultAchievementByLang: {
      bn: "বার্ষিক পরীক্ষায় কৃতিত্বপূর্ণ ফলাফল এবং দ্বীনি ও নৈতিক শিক্ষায় অসাধারণ সাফল্য",
      en: "outstanding performance in the Annual Examination and excellence in religious and moral studies",
      ar: "التفوق الباهر في الامتحان السنوي والتميز في العلوم الشرعية والأخلاقية",
    },
    defaultCharacterByLang: {
      bn: "আদর্শবান ও মেধাবী",
      en: "exemplary, talented, and dedicated",
      ar: "قدوة حسنة، مجتهد، ومتفوق",
    },
  },
};

export const getCertificateTitle = (
  type: CertificateType,
  language: CertificateLanguage = "bn"
): string => {
  const meta = CERTIFICATE_TYPE_META[type];
  if (language === "en") return meta.titleEn;
  if (language === "ar") return meta.titleAr;
  return meta.titleBn;
};

export interface CertificateFrameLabels {
  orgFallback: string;
  bismillahSub: string;
  established: string;
  code: string;
  phone: string;
  email: string;
  memoNo: string;
  date: string;
  studentName: string;
  classLabel: string;
  fatherName: string;
  motherName: string;
  rollNo: string;
  idLabel: string;
  academicYear: string;
  address: string;
  preparedBy: string;
  officeVerifier: string;
  qrCaption: string;
  officialSeal: string;
  defaultPrincipalTitle: string;
  digitalCertificate: string;
  emptyBodyPlaceholder: string;
}

export const CERTIFICATE_UI_LABELS: Record<
  CertificateLanguage,
  CertificateFrameLabels
> = {
  bn: {
    orgFallback: "প্রতিষ্ঠানের নাম",
    bismillahSub: "বিসমিল্লাহির রাহমানির রাহিম",
    established: "স্থাপিত",
    code: "কোড",
    phone: "মোবাইল",
    email: "ইমেইল",
    memoNo: "স্মারক নং",
    date: "তারিখ",
    studentName: "শিক্ষার্থীর নাম",
    classLabel: "শ্রেণি / জামাত",
    fatherName: "পিতার নাম",
    motherName: "মাতার নাম",
    rollNo: "রোল নম্বর",
    idLabel: "আইডি",
    academicYear: "শিক্ষাবর্ষ",
    address: "স্থায়ী ঠিকানা",
    preparedBy: "প্রস্তুতকারীর স্বাক্ষর",
    officeVerifier: "দাপ্তরিক ও যাচাইকারী",
    qrCaption: "যাচাইকরণ QR কোড",
    officialSeal: "প্রতিষ্ঠানের সিলমোহর",
    defaultPrincipalTitle: "মুহতামিম / অধ্যক্ষ",
    digitalCertificate: "ডিজিটাল সনদপত্র",
    emptyBodyPlaceholder: "সনদপত্রের বিবরণ এখানে প্রদর্শিত হবে...",
  },
  en: {
    orgFallback: "Institution Name",
    bismillahSub: "In the Name of Allah, the Most Gracious, the Most Merciful",
    established: "Est.",
    code: "Code",
    phone: "Phone",
    email: "Email",
    memoNo: "Memo No.",
    date: "Date",
    studentName: "Student Name",
    classLabel: "Class / Grade",
    fatherName: "Father's Name",
    motherName: "Mother's Name",
    rollNo: "Roll No.",
    idLabel: "ID",
    academicYear: "Academic Year",
    address: "Permanent Address",
    preparedBy: "Prepared By",
    officeVerifier: "Office & Verifier",
    qrCaption: "Verification QR",
    officialSeal: "Official Seal",
    defaultPrincipalTitle: "Principal / Muhtamim",
    digitalCertificate: "Digital Certificate",
    emptyBodyPlaceholder: "Certificate content will appear here...",
  },
  ar: {
    orgFallback: "اسم المؤسسة التعليمية",
    bismillahSub: "",
    established: "تأسست",
    code: "الرمز",
    phone: "هاتف",
    email: "البريد",
    memoNo: "الرقم المرجعي",
    date: "التاريخ",
    studentName: "اسم الطالب",
    classLabel: "الصف / الفصل",
    fatherName: "اسم الأب",
    motherName: "اسم الأم",
    rollNo: "رقم الجلوس",
    idLabel: "رقم القيد",
    academicYear: "العام الدراسي",
    address: "العنوان الدائم",
    preparedBy: "توقيع المُعِدّ",
    officeVerifier: "الشؤون الإدارية والتدقيق",
    qrCaption: "رمز التحقق QR",
    officialSeal: "الختم الرسمي",
    defaultPrincipalTitle: "المدير / المهتمم",
    digitalCertificate: "شهادة رقمية",
    emptyBodyPlaceholder: "سيظهر نص الشهادة هنا...",
  },
};

export const resolveLocalizedPad = (
  pad: CertificatePadSettings,
  orgNameFallback: string,
  language: CertificateLanguage = "bn"
) => {
  const labels = CERTIFICATE_UI_LABELS[language];

  const resolvedOrgName =
    language === "en"
      ? pad.orgNameEn?.trim() || pad.orgNameBn?.trim() || orgNameFallback || labels.orgFallback
      : language === "ar"
      ? pad.orgNameAr?.trim() || pad.orgNameBn?.trim() || orgNameFallback || labels.orgFallback
      : pad.orgNameBn?.trim() || orgNameFallback || labels.orgFallback;

  const resolvedAddress =
    language === "en"
      ? pad.addressEn?.trim() || pad.address?.trim() || ""
      : language === "ar"
      ? pad.addressAr?.trim() || pad.address?.trim() || ""
      : pad.address?.trim() || "";

  const resolvedPrincipalTitle =
    language === "en"
      ? pad.principalTitleEn?.trim() || labels.defaultPrincipalTitle
      : language === "ar"
      ? pad.principalTitleAr?.trim() || labels.defaultPrincipalTitle
      : pad.principalTitle?.trim() || labels.defaultPrincipalTitle;

  const resolvedPrincipalName =
    language === "en"
      ? pad.principalNameEn?.trim() || pad.principalName?.trim() || ""
      : language === "ar"
      ? pad.principalNameAr?.trim() || pad.principalName?.trim() || ""
      : pad.principalName?.trim() || "";

  return {
    orgName: resolvedOrgName,
    address: resolvedAddress,
    principalTitle: resolvedPrincipalTitle,
    principalName: resolvedPrincipalName,
  };
};

export const TEMPLATE_STYLE_OPTIONS: {
  id: CertificateTemplateStyle;
  name: string;
  desc: string;
}[] = [
  {
    id: "classic",
    name: "ক্লাসিক ইসলামিক ফ্রেম",
    desc: "মাদরাসা উপযোগী সবুজ ও সোনালি ডাবল বর্ডার",
  },
  {
    id: "royal",
    name: "রাজকীয় সম্মাননা ফ্রেম",
    desc: "সোনালি ও গাঢ় নীল রঙের অভিজাত বর্ডার",
  },
  {
    id: "minimal",
    name: "আধুনিক অফিসিয়াল প্যাড",
    desc: "পরিচ্ছন্ন দাপ্তরিক হেডার ও মিনিমাল লাইন বর্ডার",
  },
];

export interface CertificateBodyParams {
  orgName: string;
  studentName: string;
  fatherName: string;
  motherName?: string;
  address?: string;
  className: string;
  roll: number | string;
  studentUid?: string;
  academicYear: string;
  purposeOrReason?: string;
  achievementDetails?: string;
  characterRemarks?: string;
}

export const buildCertificateBody = (
  type: CertificateType,
  params: CertificateBodyParams,
  language: CertificateLanguage = "bn"
): string => {
  const {
    orgName,
    studentName,
    fatherName,
    motherName,
    address,
    className,
    roll,
    studentUid,
    academicYear,
    purposeOrReason,
    achievementDetails,
    characterRemarks,
  } = params;

  const meta = CERTIFICATE_TYPE_META[type];
  const sName = studentName?.trim() || "....................";
  const fName = fatherName?.trim() || "....................";
  const clsText = className?.trim() || "....................";
  const charText = characterRemarks?.trim() || meta.defaultCharacterByLang[language];

  if (language === "en") {
    const mText = motherName?.trim() ? `, Mother: ${motherName.trim()}` : "";
    const addrText = address?.trim() ? `, residing at ${address.trim()}` : "";
    const rollText = roll ? formatCertificateNumber(roll, "en") : ".....";
    const uidText = studentUid
      ? ` (Student ID: ${formatCertificateNumber(studentUid, "en")})`
      : "";
    const yearText =
      academicYear?.trim() || String(new Date().getFullYear());
    const orgText = orgName?.trim() || "our institution";

    switch (type) {
      case "testimonial":
        return `This is to certify that ${sName}, son/daughter of ${fName}${mText}${addrText}, has been a regular and dedicated student of ${clsText} at ${orgText} during the academic year ${yearText}, bearing Roll No. ${rollText}${uidText}.\n\nDuring the period of study at this institution, to the best of my knowledge, the student faithfully observed all rules, regulations, and etiquette of the institution and was never involved in any activity contrary to law, ethics, or institutional discipline. The student's moral character and conduct are ${charText}.\n\nI wish the student a bright future and every success in both religious and worldly endeavors.`;

      case "bonafide": {
        const purposeLine = purposeOrReason?.trim()
          ? `This certificate is issued for ${purposeOrReason.trim()}.`
          : "This bonafide certificate is issued for official purposes.";
        return `This is to certify that ${sName}, son/daughter of ${fName}${mText}${addrText}, is a bonafide and regular student of ${clsText} at ${orgText} for the academic year ${yearText}. According to the institutional attendance and admission register, the student's Roll No. is ${rollText}${uidText}.\n\nThe student's attendance and academic progress are satisfactory, and to the best of my knowledge, the student's conduct and character are ${charText}. ${purposeLine}\n\nI wish the student continued progress and well-being in life.`;
      }

      case "transfer": {
        const reasonLine = purposeOrReason?.trim()
          ? `This Transfer Certificate is hereby granted ${purposeOrReason.trim()}.`
          : "This Transfer Certificate is hereby granted at the request of the guardian.";
        return `This is to certify that ${sName}, son/daughter of ${fName}${mText}${addrText}, was a regular student of ${clsText} at ${orgText} during the academic year ${yearText}, bearing Roll No. ${rollText}${uidText}.\n\n${reasonLine} All institutional tuition fees and dues have been cleared in full up to date. To the best of my knowledge, the student's conduct and character during the stay at this institution were ${charText}.\n\nWe have no objection to the student's admission into any suitable institution. I wish the student all the very best in future studies and life.`;
      }

      case "merit": {
        const achieveText = achievementDetails?.trim()
          ? achievementDetails.trim()
          : meta.defaultAchievementByLang.en;
        return `It is with great pride and pleasure that this Certificate of Merit is awarded to ${sName}, son/daughter of ${fName}${mText}, a student of ${clsText} (Roll No. ${rollText}${uidText}) at ${orgText} during the academic year ${yearText}, in recognition of "${achieveText}".\n\nIn appreciation of the student's tireless perseverance, intellect, humility, and ${charText} conduct, this honor is conferred by the institution.\n\nMay Almighty Allah accept these noble efforts for the service of faith and humanity and grant even greater achievements in the days ahead.`;
      }
    }
  }

  if (language === "ar") {
    const mText = motherName?.trim() ? `، واسم أمه: ${motherName.trim()}` : "";
    const addrText = address?.trim() ? `، المقيم في: ${address.trim()}` : "";
    const rollText = roll ? formatCertificateNumber(roll, "ar") : ".....";
    const uidText = studentUid
      ? ` (رقم القيد: ${formatCertificateNumber(studentUid, "ar")})`
      : "";
    const yearText = academicYear?.trim()
      ? formatCertificateNumber(academicYear.trim(), "ar")
      : formatCertificateNumber(new Date().getFullYear(), "ar");
    const orgText = orgName?.trim() || "مؤسستنا التعليمية";

    switch (type) {
      case "testimonial":
        return `تشهد إدارة ${orgText} بأن الطالب/الطالبة: ${sName}، ابن/ابنة السيد: ${fName}${mText}${addrText}، كان/ما زال طالباً منتظماً ومجتهداً في الصف: ${clsText} خلال العام الدراسي ${yearText}، ورقم جلوسه ${rollText}${uidText}.\n\nوقد عُرف عنه طوال فترة دراسته في المؤسسة التزامه التام بالأنظمة واللوائح والآداب الشرعية، ولم يُسجَّل بحقه أي سلوك مخالف للشرع أو القانون أو نظام المؤسسة، وهو ${charText}.\n\nنسأل الله العلي القدير أن يوفقه في دينه ودنياه، وأن يكتب له مستقبلاً زاهراً ونجاحاً مستمراً.`;

      case "bonafide": {
        const purposeLine = purposeOrReason?.trim()
          ? `وقد أُعطيت له هذه الشهادة ${purposeOrReason.trim()}.`
          : "وقد أُعطيت له هذه الشهادة بناءً على طلبه لتقديمها إلى الجهات المعنية.";
        return `تشهد إدارة ${orgText} بأن الطالب/الطالبة: ${sName}، ابن/ابنة السيد: ${fName}${mText}${addrText}، مُقيَّد ومنتظم حالياً في الدراسة بالصف: ${clsText} للعام الدراسي ${yearText}، وذلك حسب سجلات القيد والحضور الرسمية بالمؤسسة، ورقم جلوسه ${rollText}${uidText}.\n\nوإن مواظبته ومستواه الدراسي مُرضيان، وسلوكه وأخلاقه ${charText}. ${purposeLine}\n\nسائلين المولى عز وجل له دوام التوفيق والسداد والنجاح.`;
      }

      case "transfer": {
        const reasonLine = purposeOrReason?.trim()
          ? `وقد مُنح شهادة الانتقال وإخلاء الطرف هذه ${purposeOrReason.trim()}.`
          : "وقد مُنح شهادة الانتقال وإخلاء الطرف هذه بناءً على طلب ولي أمره.";
        return `تشهد إدارة ${orgText} بأن الطالب/الطالبة: ${sName}، ابن/ابنة السيد: ${fName}${mText}${addrText}، كان طالباً منتظماً في الصف: ${clsText} خلال العام الدراسي ${yearText}، وكان رقم جلوسه ${rollText}${uidText}.\n\n${reasonLine} وقد قام بتسوية جميع الرسوم والمستحقات المالية المترتبة عليه للمؤسسة بالكامل، كما كان طوال فترة إقامته ودراسته ${charText}.\n\nوعليه، لا مانع لدينا من التحاقه بأي مؤسسة تعليمية مناسبة، ونتمنى له كل التوفيق والخير في مسيرته العلمية المقبلة.`;
      }

      case "merit": {
        const achieveText = achievementDetails?.trim()
          ? achievementDetails.trim()
          : meta.defaultAchievementByLang.ar;
        return `تتشرّف إدارة ${orgText} بمنح شهادة التقدير والتفوّق هذه للطالب/للطالبة: ${sName}، ابن/ابنة السيد: ${fName}${mText}، في الصف: ${clsText} (رقم الجلوس: ${rollText}${uidText}) للعام الدراسي ${yearText}، وذلك تقديراً لما حققه من "${achieveText}" مما رفع اسم المؤسسة وشرفها.\n\nوتُمنح له هذه الشهادة اعترافاً بجهده الدؤوب، ومثابرته، وتواضعه، وكونه ${charText}.\n\nسائلين الله تعالى أن يتقبل منه، وينفع به الدين والأمة، ويبارك في علمه وعمله، ويوفقه لمزيد من التفوّق والنجاح.`;
      }
    }
  }

  // Default: Bengali ('bn')
  const mText = motherName?.trim() ? `, মাতা: ${motherName.trim()}` : "";
  const addrText = address?.trim() ? `, ঠিকানা: ${address.trim()}` : "";
  const rollText = roll ? toBengaliNumber(roll) : ".....";
  const uidText = studentUid ? ` (আইডি: ${toBengaliNumber(studentUid)})` : "";
  const yearText = academicYear?.trim() || toBengaliNumber(new Date().getFullYear());
  const orgText = orgName?.trim() || "আমাদের প্রতিষ্ঠান";

  switch (type) {
    case "testimonial":
      return `এই মর্মে সাদরে প্রশংসা ও প্রত্যয়ন করা যাচ্ছে যে, ${sName}, পিতা: ${fName}${mText}${addrText} — ${orgText}-এর ${yearText} শিক্ষাবর্ষে ${clsText} শ্রেণির একজন নিয়মিত ও মেধাবী শিক্ষার্থী ছিল/আছে। তার শ্রেণি রোল নম্বর ${rollText}${uidText}।\n\nপ্রতিষ্ঠানে অধ্যয়নকালে আমার জানামতে সে প্রতিষ্ঠানের সকল নিয়ম-কানুন ও আদব-কায়দা যথাযথভাবে মেনে চলেছে এবং রাষ্ট্র বা শরিয়তবিরোধী কোনো কর্মকাণ্ডে জড়িত ছিল না। তার স্বভাব-চরিত্র ${charText}।\n\nআমি তার উজ্জ্বল ভবিষ্যৎ, দ্বীনি ও দুনিয়াবি সর্বাঙ্গীণ সফলতা কামনা করি।`;

    case "bonafide": {
      const purposeLine = purposeOrReason?.trim()
        ? `উক্ত সনদটি ${purposeOrReason.trim()} প্রদান করা হলো।`
        : "দাপ্তরিক প্রয়োজনে এই প্রত্যয়ন পত্রটি প্রদান করা হলো।";
      return `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${sName}, পিতা: ${fName}${mText}${addrText} — ${orgText}-এর ${yearText} শিক্ষাবর্ষের ${clsText} শ্রেণিতে নিয়মিত অধ্যয়নরত একজন শিক্ষার্থী। প্রতিষ্ঠানের হাজিরা খাতা ও ভর্তি রেজিস্টার অনুযায়ী তার রোল নম্বর ${rollText}${uidText}।\n\nপ্রতিষ্ঠানে তার উপস্থিতি ও পড়াশোনার মান সন্তোষজনক এবং আমার জানামতে তার চরিত্র ${charText}। ${purposeLine}\n\nআমি তার উত্তরোত্তর উন্নতি ও কল্যাণ কামনা করছি।`;
    }

    case "transfer": {
      const reasonLine = purposeOrReason?.trim()
        ? purposeOrReason.trim()
        : "অভিভাবকের আবেদনক্রমে";
      return `এই মর্মে ছাড়পত্র প্রদান করা যাচ্ছে যে, ${sName}, পিতা: ${fName}${mText}${addrText} — অত্র ${orgText}-এর ${yearText} শিক্ষাবর্ষে ${clsText} শ্রেণির একজন নিয়মিত শিক্ষার্থী ছিল। তার শ্রেণি রোল নম্বর ছিল ${rollText}${uidText}।\n\n${reasonLine} অদ্য তাকে অত্র প্রতিষ্ঠান থেকে ছাড়পত্র প্রদান করা হলো। প্রতিষ্ঠানের সকল বেতন, ফি ও অন্যান্য যাবতীয় পাওনাদি পরিশোধিত রয়েছে। আমার জানামতে অধ্যয়নকালে তার আচার-আচরণ ও চরিত্র ${charText} ছিল।\n\nযে কোনো উপযুক্ত প্রতিষ্ঠানে তার ভর্তির ব্যাপারে আমাদের কোনো আপত্তি নেই। আমি তার সর্বাঙ্গীণ মঙ্গল ও সাফল্য কামনা করি।`;
    }

    case "merit": {
      const achieveText = achievementDetails?.trim()
        ? achievementDetails.trim()
        : meta.defaultAchievementByLang.bn;
      return `অত্যন্ত আনন্দের সাথে এই কৃতিত্ব ও সম্মাননা পত্র প্রদান করা হচ্ছে যে, ${sName}, পিতা: ${fName}${mText} — ${orgText}-এর ${yearText} শিক্ষাবর্ষের ${clsText} শ্রেণির রোল নম্বর ${rollText}${uidText}-এর শিক্ষার্থী হিসেবে "${achieveText}" অর্জন করে প্রতিষ্ঠানের সুনাম বৃদ্ধি করেছে।\n\nতার নিরলস পরিশ্রম, মেধা, বিনয় ও ${charText} আচরণের স্বীকৃতিস্বরূপ তাকে এই বিশেষ কৃতিত্ব পত্র প্রদান করা হলো।\n\nমহান আল্লাহ তাআলা তাকে দ্বীন ও মানবতার কল্যাণে কবুল করুন এবং আগামী দিনে আরও বড় সাফল্য দান করুন।`;
    }
  }
};

export const generateNextMemoNumber = (
  type: CertificateType,
  existingCertificates: CertificateRecord[]
): string => {
  const prefix = CERTIFICATE_TYPE_META[type].prefix;
  const year = new Date().getFullYear();
  const sameTypeThisYear = existingCertificates.filter(
    (c) =>
      c.certificateType === type &&
      c.memoNumber?.includes(`${year}`)
  );

  let maxSerial = sameTypeThisYear.length;
  sameTypeThisYear.forEach((c) => {
    const parts = c.memoNumber.split(/[/-]/);
    const lastPart = parts[parts.length - 1];
    const num = parseInt(lastPart, 10);
    if (!isNaN(num) && num > maxSerial) {
      maxSerial = num;
    }
  });

  const nextSerial = String(maxSerial + 1).padStart(4, "0");
  return `${prefix}/${year}/${nextSerial}`;
};

export const getTodayDDMMYYYY = (): string => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd} ${mm} ${yyyy}`;
};

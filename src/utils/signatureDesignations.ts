import {
  HeadDesignationPreset,
  LeftSignaturePreset,
  OrgSignatureSettings,
} from "../types";

export interface DesignationOption<T extends string> {
  value: T;
  titleBn: string;
  hintBn: string;
  signatureBn: string;
  signatureEn: string;
  signatureAr: string;
}

export const HEAD_DESIGNATION_OPTIONS: DesignationOption<HeadDesignationPreset>[] = [
  {
    value: "muhtamim",
    titleBn: "মুহতামিম",
    hintBn: "কওমি মাদরাসার জন্য",
    signatureBn: "মুহতামিমের স্বাক্ষর",
    signatureEn: "Muhtamim's Signature",
    signatureAr: "توقيع المهتمم",
  },
  {
    value: "principal",
    titleBn: "অধ্যক্ষ",
    hintBn: "কলেজ / কামিল ও ফাজিল মাদরাসার জন্য",
    signatureBn: "অধ্যক্ষের স্বাক্ষর",
    signatureEn: "Principal's Signature",
    signatureAr: "توقيع المدير",
  },
  {
    value: "head_teacher",
    titleBn: "প্রধান শিক্ষক",
    hintBn: "স্কুল / নুরানি মাদরাসার জন্য",
    signatureBn: "প্রধান শিক্ষকের স্বাক্ষর",
    signatureEn: "Head Teacher's Signature",
    signatureAr: "توقيع مدير المدرسة",
  },
  {
    value: "superintendent",
    titleBn: "সুপারিনটেনডেন্ট",
    hintBn: "দাখিল মাদরাসার জন্য",
    signatureBn: "সুপারিনটেনডেন্টের স্বাক্ষর",
    signatureEn: "Superintendent's Signature",
    signatureAr: "توقيع المشرف",
  },
  {
    value: "custom",
    titleBn: "অন্যান্য / কাস্টম",
    hintBn: "নিজের মতো পদবি লিখুন",
    signatureBn: "",
    signatureEn: "",
    signatureAr: "",
  },
];

export const LEFT_SIGNATURE_OPTIONS: DesignationOption<LeftSignaturePreset>[] = [
  {
    value: "class_teacher",
    titleBn: "শ্রেণি শিক্ষক",
    hintBn: "সাধারণত শ্রেণি শিক্ষকের স্বাক্ষর",
    signatureBn: "শ্রেণি শিক্ষকের স্বাক্ষর",
    signatureEn: "Class Teacher's Signature",
    signatureAr: "توقيع معلم الفصل",
  },
  {
    value: "nazem_talimat",
    titleBn: "নাযেমে তা'লীমাত",
    hintBn: "মাদরাসার শিক্ষা সচিব / নাযেমে তা'লীমাত",
    signatureBn: "নাযেমে তা'লীমাতের স্বাক্ষর",
    signatureEn: "Nazem-e-Talimat's Signature",
    signatureAr: "توقيع ناظم التعليمات",
  },
  {
    value: "exam_controller",
    titleBn: "পরীক্ষা নিয়ন্ত্রক",
    hintBn: "পরীক্ষা নিয়ন্ত্রক / নাযেমুল ইমতিহান",
    signatureBn: "পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর",
    signatureEn: "Controller of Examinations",
    signatureAr: "توقيع مراقب الامتحانات",
  },
  {
    value: "custom",
    titleBn: "অন্যান্য / কাস্টম",
    hintBn: "নিজের মতো পদবি লিখুন",
    signatureBn: "",
    signatureEn: "",
    signatureAr: "",
  },
];

const normalizeHeadPreset = (raw?: string): HeadDesignationPreset | undefined => {
  if (!raw) return undefined;
  if (
    raw === "muhtamim" ||
    raw === "principal" ||
    raw === "head_teacher" ||
    raw === "superintendent" ||
    raw === "custom"
  ) {
    return raw;
  }
  const byTitle = HEAD_DESIGNATION_OPTIONS.find((opt) => opt.titleBn === raw.trim());
  return byTitle ? byTitle.value : "custom";
};

const normalizeLeftPreset = (raw?: string): LeftSignaturePreset | undefined => {
  if (!raw) return undefined;
  if (
    raw === "class_teacher" ||
    raw === "nazem_talimat" ||
    raw === "exam_controller" ||
    raw === "custom"
  ) {
    return raw;
  }
  const byTitle = LEFT_SIGNATURE_OPTIONS.find((opt) => opt.titleBn === raw.trim());
  return byTitle ? byTitle.value : "custom";
};

/**
 * Safely extracts signature designation settings from an `organizations/{orgId}` document.
 */
export const extractSignatureSettings = (orgData: any): OrgSignatureSettings => {
  if (!orgData || typeof orgData !== "object") return {};

  const headDesignation = normalizeHeadPreset(orgData.headDesignation);
  const headDesignationCustom =
    typeof orgData.headDesignationCustom === "string"
      ? orgData.headDesignationCustom
      : headDesignation === "custom" &&
          typeof orgData.headDesignation === "string" &&
          orgData.headDesignation !== "custom"
        ? orgData.headDesignation
        : "";

  const leftSignatureDesignation = normalizeLeftPreset(orgData.leftSignatureDesignation);
  const leftSignatureCustom =
    typeof orgData.leftSignatureCustom === "string"
      ? orgData.leftSignatureCustom
      : leftSignatureDesignation === "custom" &&
          typeof orgData.leftSignatureDesignation === "string" &&
          orgData.leftSignatureDesignation !== "custom"
        ? orgData.leftSignatureDesignation
        : "";

  return {
    headDesignation,
    headDesignationCustom,
    headName: typeof orgData.headName === "string" ? orgData.headName : "",
    leftSignatureDesignation,
    leftSignatureCustom,
    leftSignatureName:
      typeof orgData.leftSignatureName === "string" ? orgData.leftSignatureName : "",
  };
};

/**
 * Resolves the plain Bengali title of the institution head (for Certificates, Settings preview, etc.).
 */
export const resolveHeadTitleBn = (
  settings?: OrgSignatureSettings | null,
  fallback = "মুহতামিম / অধ্যক্ষ"
): string => {
  if (!settings?.headDesignation) return fallback;
  if (settings.headDesignation === "custom") {
    return settings.headDesignationCustom?.trim() || fallback;
  }
  const match = HEAD_DESIGNATION_OPTIONS.find(
    (opt) => opt.value === settings.headDesignation
  );
  return match?.titleBn || fallback;
};

/**
 * Resolves the plain Bengali title of the left-side signatory.
 */
export const resolveLeftTitleBn = (
  settings?: OrgSignatureSettings | null,
  fallback = "শ্রেণি শিক্ষক"
): string => {
  if (!settings?.leftSignatureDesignation) return fallback;
  if (settings.leftSignatureDesignation === "custom") {
    return settings.leftSignatureCustom?.trim() || fallback;
  }
  const match = LEFT_SIGNATURE_OPTIONS.find(
    (opt) => opt.value === settings.leftSignatureDesignation
  );
  return match?.titleBn || fallback;
};

const formatCustomSignatureLabel = (
  customTitle: string,
  lang: "bn" | "en" | "ar"
): string => {
  const clean = customTitle.trim();
  if (lang === "bn") {
    if (clean.includes("স্বাক্ষর")) return clean;
    return `স্বাক্ষর (${clean})`;
  }
  if (lang === "ar") {
    if (clean.includes("توقيع")) return clean;
    return `توقيع (${clean})`;
  }
  if (clean.toLowerCase().includes("signature")) return clean;
  return `${clean} (Signature)`;
};

/**
 * Resolves the localized signature label for the institution head (right side of marksheets/tabulation sheets).
 */
export const resolveHeadSignatureLabel = (
  settings: OrgSignatureSettings | null | undefined,
  lang: "bn" | "en" | "ar" = "bn",
  fallback = "অধ্যক্ষের স্বাক্ষর"
): string => {
  if (!settings?.headDesignation) return fallback;

  if (settings.headDesignation === "custom") {
    const custom = settings.headDesignationCustom?.trim();
    return custom ? formatCustomSignatureLabel(custom, lang) : fallback;
  }

  const match = HEAD_DESIGNATION_OPTIONS.find(
    (opt) => opt.value === settings.headDesignation
  );
  if (!match) return fallback;

  if (lang === "en") return match.signatureEn || fallback;
  if (lang === "ar") return match.signatureAr || fallback;
  return match.signatureBn || fallback;
};

/**
 * Resolves the localized signature label for the left-side signatory (class teacher / nazem / controller).
 */
export const resolveLeftSignatureLabel = (
  settings: OrgSignatureSettings | null | undefined,
  lang: "bn" | "en" | "ar" = "bn",
  fallback = "শ্রেণি শিক্ষকের স্বাক্ষর"
): string => {
  if (!settings?.leftSignatureDesignation) return fallback;

  if (settings.leftSignatureDesignation === "custom") {
    const custom = settings.leftSignatureCustom?.trim();
    return custom ? formatCustomSignatureLabel(custom, lang) : fallback;
  }

  const match = LEFT_SIGNATURE_OPTIONS.find(
    (opt) => opt.value === settings.leftSignatureDesignation
  );
  if (!match) return fallback;

  if (lang === "en") return match.signatureEn || fallback;
  if (lang === "ar") return match.signatureAr || fallback;
  return match.signatureBn || fallback;
};

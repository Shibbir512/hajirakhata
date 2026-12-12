import {
  StudentList,
  StudentListCategory,
  StudentListScope,
  StudentListType,
} from "../types";
import { toBengaliNumber } from "./dateFormatter";

export const STUDENT_LIST_TYPE_META: Record<
  StudentListType,
  {
    label: string;
    shortDesc: string;
    accentText: string;
    iconBg: string;
  }
> = {
  cleaning: {
    label: "পরিচ্ছন্নতা ও দায়িত্ব",
    shortDesc: "রুম, ফ্যান, জানলা ও ফ্লোর পরিষ্কারের দল",
    accentText: "text-emerald-600 dark:text-emerald-400",
    iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  study: {
    label: "পড়া শোনা ও তদারকি",
    shortDesc: "পড়া না পারা বা পরে শোনার ছাত্র তালিকা",
    accentText: "text-sky-600 dark:text-sky-400",
    iconBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  discipline: {
    label: "অনুপস্থিত ও বিচার",
    shortDesc: "হাজিরায় অনুপস্থিত বা তলবকৃত ছাত্রদের তালিকা",
    accentText: "text-amber-600 dark:text-amber-400",
    iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  event: {
    label: "অনুষ্ঠান ও কর্মসূচি",
    shortDesc: "মাহফিল, প্রতিযোগিতা বা দায়িত্ব বণ্টন",
    accentText: "text-violet-600 dark:text-violet-400",
    iconBg: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  },
  general: {
    label: "সাধারণ তালিকা",
    shortDesc: "যেকোনো প্রয়োজনে কাস্টম ছাত্র লিস্ট",
    accentText: "text-[#0F5C7A] dark:text-teal-300",
    iconBg: "bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300",
  },
};

export interface StudentListTemplate {
  id: string;
  title: string;
  defaultTitle: string;
  description: string;
  listType: StudentListType;
  scope: StudentListScope;
  categories: Array<{ name: string; color: string }>;
}

export const STUDENT_LIST_TEMPLATES: StudentListTemplate[] = [
  {
    id: "room-cleaning",
    title: "রুম পরিষ্কারের দল",
    defaultTitle: "কক্ষ পরিষ্কারের দায়িত্ব তালিকা",
    description: "দলভিত্তিক রুম পরিষ্কারের দায়িত্ব বণ্টন",
    listType: "cleaning",
    scope: "multi_class",
    categories: [
      { name: "ফ্যান পরিষ্কার", color: "teal" },
      { name: "জানলা ও গ্রিল", color: "sky" },
      { name: "ফ্লোর পরিষ্কার", color: "emerald" },
    ],
  },
  {
    id: "lesson-followup",
    title: "পড়া পরে শোনা",
    defaultTitle: "পড়া না পারা / পরে শোনার তালিকা",
    description: "যাদের পড়া শোনা বাকি আছে তাদের তালিকা",
    listType: "study",
    scope: "single_class",
    categories: [],
  },
  {
    id: "absent-hearing",
    title: "অনুপস্থিত / বিচার",
    defaultTitle: "বিচারে অনুপস্থিত ছাত্রদের তালিকা",
    description: "হাজিরায় অনুপস্থিত ও ডাক পাওয়ার পর অনুপস্থিত ছাত্রদের তালিকা",
    listType: "discipline",
    scope: "multi_class",
    categories: [],
  },
  {
    id: "custom-blank",
    title: "কাস্টম তালিকা",
    defaultTitle: "",
    description: "",
    listType: "general",
    scope: "single_class",
    categories: [],
  },
];

export const CATEGORY_COLORS: Array<{
  key: string;
  label: string;
  dot: string;
  softBg: string;
  text: string;
  border: string;
}> = [
  {
    key: "teal",
    label: "টিল",
    dot: "bg-teal-500",
    softBg: "bg-teal-500/10",
    text: "text-teal-700 dark:text-teal-300",
    border: "border-teal-200 dark:border-teal-800/70",
  },
  {
    key: "sky",
    label: "আকাশি",
    dot: "bg-sky-500",
    softBg: "bg-sky-500/10",
    text: "text-sky-700 dark:text-sky-300",
    border: "border-sky-200 dark:border-sky-800/70",
  },
  {
    key: "emerald",
    label: "সবুজ",
    dot: "bg-emerald-500",
    softBg: "bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800/70",
  },
  {
    key: "amber",
    label: "সোনালি",
    dot: "bg-amber-500",
    softBg: "bg-amber-500/10",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-200 dark:border-amber-800/70",
  },
  {
    key: "violet",
    label: "বেগুনি",
    dot: "bg-violet-500",
    softBg: "bg-violet-500/10",
    text: "text-violet-700 dark:text-violet-300",
    border: "border-violet-200 dark:border-violet-800/70",
  },
  {
    key: "rose",
    label: "গোলাপি",
    dot: "bg-rose-500",
    softBg: "bg-rose-500/10",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800/70",
  },
];

export function getCategoryColorStyle(colorKey?: string) {
  return CATEGORY_COLORS.find((c) => c.key === colorKey) || CATEGORY_COLORS[0];
}

/** Returns today's date in Firestore standard en-GB format: "dd mm yyyy" */
export function getTodayEnGB(): string {
  return new Date()
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
    .replace(/\//g, " ");
}

/** Convert "dd mm yyyy" -> "yyyy-mm-dd" for <input type="date" /> */
export function enGBToInputDate(dateStr: string): string {
  const parts = (dateStr || "").trim().split(" ");
  if (parts.length !== 3) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const [dd, mm, yyyy] = parts;
  return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
}

/** Convert "yyyy-mm-dd" -> "dd mm yyyy" */
export function inputDateToEnGB(iso: string): string {
  const parts = (iso || "").trim().split("-");
  if (parts.length !== 3) return getTodayEnGB();
  const [yyyy, mm, dd] = parts;
  return `${dd.padStart(2, "0")} ${mm.padStart(2, "0")} ${yyyy}`;
}

/** Format "dd mm yyyy" nicely in Bengali: "১২/১২/২০২৬" */
export function formatListDateBn(dateStr: string): string {
  const parts = (dateStr || "").trim().split(" ");
  if (parts.length !== 3) return toBengaliNumber(dateStr || "");
  return toBengaliNumber(`${parts[0]}/${parts[1]}/${parts[2]}`);
}

export function getScopeDisplayLabel(list: Pick<StudentList, "scope" | "classNames">): string {
  if (list.scope === "single_class") {
    return list.classNames?.[0] || "নির্দিষ্ট জামাত";
  }
  if (!list.classNames || list.classNames.length === 0) {
    return "একাধিক জামাত";
  }
  if (list.classNames.length <= 2) {
    return list.classNames.join(", ");
  }
  return `${list.classNames[0]}, ${list.classNames[1]} ও আরও ${toBengaliNumber(
    list.classNames.length - 2
  )}টি জামাত`;
}

/** Build WhatsApp / clipboard-ready Bengali formatted text for a StudentList */
export function formatStudentListAsText(
  list: StudentList,
  orgName?: string | null
): string {
  const lines: string[] = [];
  if (orgName) {
    lines.push(`*${orgName}*`);
  }
  lines.push(`📋 *${list.title}*`);
  lines.push(
    `তারিখ: ${formatListDateBn(list.date)} | জামাত: ${getScopeDisplayLabel(list)}`
  );
  if (list.description?.trim()) {
    lines.push(`বিবরণ: ${list.description.trim()}`);
  }
  const doneCount = list.items.filter((i) => i.isDone).length;
  lines.push(
    `মোট: ${toBengaliNumber(list.items.length)} জন (সম্পন্ন: ${toBengaliNumber(doneCount)} জন)`
  );
  lines.push("");

  const formatItemLine = (
    item: StudentList["items"][number],
    index: number
  ) => {
    const mark = item.isDone ? "✅" : "⬜";
    const rollPart =
      item.roll !== undefined && item.roll !== null
        ? ` (রোল: ${toBengaliNumber(item.roll)})`
        : "";
    const classPart =
      list.scope === "multi_class" && item.className
        ? ` — ${item.className}`
        : "";
    const notePart = item.note?.trim() ? ` [${item.note.trim()}]` : "";
    return `${mark} ${toBengaliNumber(index + 1)}. ${item.studentName}${rollPart}${classPart}${notePart}`;
  };

  if (list.categories.length > 0) {
    const validCatIds = new Set(list.categories.map((c) => c.id));
    list.categories.forEach((cat: StudentListCategory) => {
      const catItems = list.items.filter((item) => item.categoryId === cat.id);
      lines.push(
        `*▸ ${cat.name}* (${toBengaliNumber(catItems.length)} জন)`
      );
      if (catItems.length === 0) {
        lines.push("  (কেউ যুক্ত নেই)");
      } else {
        catItems.forEach((item, idx) => lines.push(formatItemLine(item, idx)));
      }
      lines.push("");
    });

    const uncategorized = list.items.filter(
      (item) => !item.categoryId || !validCatIds.has(item.categoryId)
    );
    if (uncategorized.length > 0) {
      lines.push(
        `*▸ অন্যান্য* (${toBengaliNumber(uncategorized.length)} জন)`
      );
      uncategorized.forEach((item, idx) =>
        lines.push(formatItemLine(item, idx))
      );
      lines.push("");
    }
  } else {
    if (list.items.length === 0) {
      lines.push("(তালিকায় এখনো কোনো ছাত্র যুক্ত করা হয়নি)");
    } else {
      list.items.forEach((item, idx) => lines.push(formatItemLine(item, idx)));
    }
  }

  return lines.join("\n").trim();
}

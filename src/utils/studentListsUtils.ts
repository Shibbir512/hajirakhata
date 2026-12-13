import {
  StudentList,
  StudentListCategory,
  StudentListItem,
  StudentListItemStatus,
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
  cardHint: string;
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
    cardHint: "ফ্যান, জানলা ও ফ্লোরের ৩টি দল তৈরি থাকবে",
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
    cardHint: "পড়া না পারা বা বাকি থাকা ছাত্রদের তালিকা",
    defaultTitle: "পড়া না পারা / পরে শোনার তালিকা",
    description: "যাদের পড়া শোনা বাকি আছে তাদের তালিকা",
    listType: "study",
    scope: "single_class",
    categories: [],
  },
  {
    id: "absent-hearing",
    title: "অনুপস্থিত ও বিচার",
    cardHint: "হাজিরায় অনুপস্থিত বা ডাকা ছাত্রদের হিসাব",
    defaultTitle: "বিচারে অনুপস্থিত ছাত্রদের তালিকা",
    description: "হাজিরায় অনুপস্থিত ও ডাক পাওয়ার পর অনুপস্থিত ছাত্রদের তালিকা",
    listType: "discipline",
    scope: "multi_class",
    categories: [],
  },
  {
    id: "custom-blank",
    title: "নতুন কাস্টম তালিকা",
    cardHint: "নিজের মতো করে যেকোনো কাজের তালিকা",
    defaultTitle: "",
    description: "",
    listType: "general",
    scope: "single_class",
    categories: [],
  },
];

export interface ListTitleTheme {
  key: string;
  topBar: string;
  titleText: string;
  detailTitleText: string;
  iconBg: string;
  progressBar: string;
  hoverBorder: string;
}

export const LIST_TITLE_THEMES: Record<StudentListType, ListTitleTheme> = {
  cleaning: {
    key: "cleaning",
    topBar: "from-emerald-500 via-teal-500 to-cyan-500",
    titleText: "text-emerald-700 dark:text-emerald-300",
    detailTitleText:
      "bg-gradient-to-r from-emerald-700 via-teal-600 to-cyan-600 dark:from-emerald-300 dark:via-teal-300 dark:to-cyan-300 bg-clip-text text-transparent",
    iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
    progressBar: "from-emerald-500 to-teal-500",
    hoverBorder: "hover:border-emerald-400/70 dark:hover:border-emerald-500/50",
  },
  study: {
    key: "study",
    topBar: "from-blue-500 via-indigo-500 to-sky-500",
    titleText: "text-blue-700 dark:text-sky-300",
    detailTitleText:
      "bg-gradient-to-r from-blue-700 via-indigo-600 to-sky-600 dark:from-sky-300 dark:via-blue-300 dark:to-indigo-300 bg-clip-text text-transparent",
    iconBg: "bg-blue-500/12 text-blue-600 dark:text-sky-300",
    progressBar: "from-blue-500 to-indigo-500",
    hoverBorder: "hover:border-blue-400/70 dark:hover:border-sky-500/50",
  },
  discipline: {
    key: "discipline",
    topBar: "from-rose-500 via-orange-500 to-amber-500",
    titleText: "text-rose-700 dark:text-rose-300",
    detailTitleText:
      "bg-gradient-to-r from-rose-700 via-orange-600 to-amber-600 dark:from-rose-300 dark:via-orange-300 dark:to-amber-300 bg-clip-text text-transparent",
    iconBg: "bg-rose-500/12 text-rose-600 dark:text-rose-300",
    progressBar: "from-rose-500 to-amber-500",
    hoverBorder: "hover:border-rose-400/70 dark:hover:border-rose-500/50",
  },
  event: {
    key: "event",
    topBar: "from-violet-500 via-purple-500 to-fuchsia-500",
    titleText: "text-violet-700 dark:text-violet-300",
    detailTitleText:
      "bg-gradient-to-r from-violet-700 via-purple-600 to-fuchsia-600 dark:from-violet-300 dark:via-purple-300 dark:to-fuchsia-300 bg-clip-text text-transparent",
    iconBg: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
    progressBar: "from-violet-500 to-fuchsia-500",
    hoverBorder: "hover:border-violet-400/70 dark:hover:border-violet-500/50",
  },
  general: {
    key: "general",
    topBar: "from-[#0F5C7A] via-cyan-600 to-teal-500",
    titleText: "text-[#0F5C7A] dark:text-teal-300",
    detailTitleText:
      "bg-gradient-to-r from-[#0F5C7A] via-cyan-700 to-teal-600 dark:from-teal-300 dark:via-cyan-300 dark:to-sky-300 bg-clip-text text-transparent",
    iconBg: "bg-[#0F5C7A]/12 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300",
    progressBar: "from-[#0F5C7A] to-[#14B8A6]",
    hoverBorder: "hover:border-[#0F5C7A]/60 dark:hover:border-teal-500/50",
  },
};

const EXTRA_GENERAL_TITLE_THEMES: ListTitleTheme[] = [
  LIST_TITLE_THEMES.general,
  LIST_TITLE_THEMES.cleaning,
  LIST_TITLE_THEMES.study,
  LIST_TITLE_THEMES.event,
  LIST_TITLE_THEMES.discipline,
];

export function getListTitleTheme(
  listType: StudentListType,
  listId?: string
): ListTitleTheme {
  if (listType !== "general") {
    return LIST_TITLE_THEMES[listType] || LIST_TITLE_THEMES.general;
  }
  if (!listId) return LIST_TITLE_THEMES.general;
  let hash = 0;
  for (let i = 0; i < listId.length; i++) {
    hash = (hash * 31 + listId.charCodeAt(i)) >>> 0;
  }
  return EXTRA_GENERAL_TITLE_THEMES[hash % EXTRA_GENERAL_TITLE_THEMES.length];
}

export interface CategoryColorTheme {
  key: string;
  label: string;
  dot: string;
  softBg: string;
  headerBg: string;
  text: string;
  border: string;
  cardBorder: string;
  tabActive: string;
  tabInactive: string;
}

export const CATEGORY_COLORS: CategoryColorTheme[] = [
  {
    key: "teal",
    label: "টিল",
    dot: "bg-teal-500",
    softBg: "bg-teal-500/10",
    headerBg: "bg-teal-50/90 dark:bg-teal-950/35",
    text: "text-teal-700 dark:text-teal-300",
    border: "border-teal-200 dark:border-teal-800/70",
    cardBorder: "border-teal-200/80 dark:border-teal-800/60",
    tabActive: "bg-teal-600 text-white border-teal-600 shadow-xs",
    tabInactive:
      "bg-teal-50/70 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 border-teal-200/80 dark:border-teal-800/60 hover:bg-teal-100/80 dark:hover:bg-teal-950/50",
  },
  {
    key: "sky",
    label: "আকাশি",
    dot: "bg-sky-500",
    softBg: "bg-sky-500/10",
    headerBg: "bg-sky-50/90 dark:bg-sky-950/35",
    text: "text-sky-700 dark:text-sky-300",
    border: "border-sky-200 dark:border-sky-800/70",
    cardBorder: "border-sky-200/80 dark:border-sky-800/60",
    tabActive: "bg-sky-600 text-white border-sky-600 shadow-xs",
    tabInactive:
      "bg-sky-50/70 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/60 hover:bg-sky-100/80 dark:hover:bg-sky-950/50",
  },
  {
    key: "emerald",
    label: "সবুজ",
    dot: "bg-emerald-500",
    softBg: "bg-emerald-500/10",
    headerBg: "bg-emerald-50/90 dark:bg-emerald-950/35",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800/70",
    cardBorder: "border-emerald-200/80 dark:border-emerald-800/60",
    tabActive: "bg-emerald-600 text-white border-emerald-600 shadow-xs",
    tabInactive:
      "bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50",
  },
  {
    key: "amber",
    label: "সোনালি",
    dot: "bg-amber-500",
    softBg: "bg-amber-500/10",
    headerBg: "bg-amber-50/90 dark:bg-amber-950/35",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-200 dark:border-amber-800/70",
    cardBorder: "border-amber-200/80 dark:border-amber-800/60",
    tabActive: "bg-amber-600 text-white border-amber-600 shadow-xs",
    tabInactive:
      "bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60 hover:bg-amber-100/80 dark:hover:bg-amber-950/50",
  },
  {
    key: "violet",
    label: "বেগুনি",
    dot: "bg-violet-500",
    softBg: "bg-violet-500/10",
    headerBg: "bg-violet-50/90 dark:bg-violet-950/35",
    text: "text-violet-700 dark:text-violet-300",
    border: "border-violet-200 dark:border-violet-800/70",
    cardBorder: "border-violet-200/80 dark:border-violet-800/60",
    tabActive: "bg-violet-600 text-white border-violet-600 shadow-xs",
    tabInactive:
      "bg-violet-50/70 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-800/60 hover:bg-violet-100/80 dark:hover:bg-violet-950/50",
  },
  {
    key: "rose",
    label: "গোলাপি",
    dot: "bg-rose-500",
    softBg: "bg-rose-500/10",
    headerBg: "bg-rose-50/90 dark:bg-rose-950/35",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800/70",
    cardBorder: "border-rose-200/80 dark:border-rose-800/60",
    tabActive: "bg-rose-600 text-white border-rose-600 shadow-xs",
    tabInactive:
      "bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60 hover:bg-rose-100/80 dark:hover:bg-rose-950/50",
  },
  {
    key: "indigo",
    label: "নীল",
    dot: "bg-indigo-500",
    softBg: "bg-indigo-500/10",
    headerBg: "bg-indigo-50/90 dark:bg-indigo-950/35",
    text: "text-indigo-700 dark:text-indigo-300",
    border: "border-indigo-200 dark:border-indigo-800/70",
    cardBorder: "border-indigo-200/80 dark:border-indigo-800/60",
    tabActive: "bg-indigo-600 text-white border-indigo-600 shadow-xs",
    tabInactive:
      "bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-800/60 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/50",
  },
  {
    key: "orange",
    label: "কমলা",
    dot: "bg-orange-500",
    softBg: "bg-orange-500/10",
    headerBg: "bg-orange-50/90 dark:bg-orange-950/35",
    text: "text-orange-700 dark:text-orange-300",
    border: "border-orange-200 dark:border-orange-800/70",
    cardBorder: "border-orange-200/80 dark:border-orange-800/60",
    tabActive: "bg-orange-600 text-white border-orange-600 shadow-xs",
    tabInactive:
      "bg-orange-50/70 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border-orange-200/80 dark:border-orange-800/60 hover:bg-orange-100/80 dark:hover:bg-orange-950/50",
  },
];

export function getCategoryColorStyle(
  colorKey?: string,
  fallbackIndex?: number
): CategoryColorTheme {
  const matched = CATEGORY_COLORS.find((c) => c.key === colorKey);
  if (matched) return matched;
  if (typeof fallbackIndex === "number" && fallbackIndex >= 0) {
    return CATEGORY_COLORS[fallbackIndex % CATEGORY_COLORS.length];
  }
  return CATEGORY_COLORS[0];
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

/** Returns yesterday's date in Firestore standard en-GB format: "dd mm yyyy" */
export function getYesterdayEnGB(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
    .replace(/\//g, " ");
}

/** Format "dd mm yyyy" nicely in Bengali: "১২/১২/২০২৬" */
export function formatListDateBn(dateStr: string): string {
  const parts = (dateStr || "").trim().split(" ");
  if (parts.length !== 3) return toBengaliNumber(dateStr || "");
  return toBengaliNumber(`${parts[0]}/${parts[1]}/${parts[2]}`);
}

/** Short Bengali date "dd/mm" from "dd mm yyyy" */
export function formatShortDateBn(dateStr: string): string {
  const parts = (dateStr || "").trim().split(" ");
  if (parts.length !== 3) return toBengaliNumber(dateStr || "");
  return toBengaliNumber(`${parts[0]}/${parts[1]}`);
}

/** Format stored attendance time ("09 15 30-AM" or "02:30 PM") cleanly in Bengali */
export function formatAttendanceTimeBn(timeStr?: string): string {
  if (!timeStr) return "";
  const cleaned = timeStr.trim();
  const match = cleaned.match(/^(\d{1,2})[\s:](\d{2})(?:[\s:]\d{2})?[-\s]*(AM|PM)?$/i);
  if (!match) return toBengaliNumber(cleaned);

  const hourNum = parseInt(match[1], 10);
  const minuteStr = match[2];
  const meridiem = (match[3] || "").toUpperCase();

  let periodLabel = "";
  if (meridiem === "AM") {
    periodLabel = hourNum === 12 || hourNum < 5 ? "রাত" : "সকাল";
  } else if (meridiem === "PM") {
    if (hourNum === 12 || hourNum < 4) periodLabel = "দুপুর";
    else if (hourNum < 6) periodLabel = "বিকাল";
    else if (hourNum < 8) periodLabel = "সন্ধ্যা";
    else periodLabel = "রাত";
  }

  const hh = String(hourNum).padStart(2, "0");
  return periodLabel
    ? `${periodLabel} ${toBengaliNumber(`${hh}:${minuteStr}`)}`
    : toBengaliNumber(`${hh}:${minuteStr}`);
}

/** Ordinal session label in Bengali: 1 -> "১ম বার", 2 -> "২য় বার", etc. */
export function getBengaliOrdinalSession(order: number): string {
  if (order === 1) return "১ম বার";
  if (order === 2) return "২য় বার";
  if (order === 3) return "৩য় বার";
  if (order === 4) return "৪র্থ বার";
  if (order === 5) return "৫ম বার";
  if (order === 6) return "৬ষ্ঠ বার";
  if (order === 7) return "৭ম বার";
  if (order === 8) return "৮ম বার";
  if (order === 9) return "৯ম বার";
  if (order === 10) return "১০ম বার";
  return `${toBengaliNumber(order)} তম বার`;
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

export interface ItemStatusTheme {
  id: StudentListItemStatus;
  label: string;
  shortLabel: string;
  printLabel: string;
  copyEmoji: string;
  badgeClass: string;
  activeBtnClass: string;
  inactiveBtnClass: string;
  rowBgClass: string;
  checkboxClass: string;
}

export const ITEM_STATUS_META: Record<StudentListItemStatus, ItemStatusTheme> = {
  done: {
    id: "done",
    label: "সম্পন্ন",
    shortLabel: "সম্পন্ন",
    printLabel: "✓ সম্পন্ন",
    copyEmoji: "✅",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60",
    activeBtnClass:
      "bg-emerald-600 text-white border-emerald-600 shadow-xs",
    inactiveBtnClass:
      "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300",
    rowBgClass: "bg-emerald-50/45 dark:bg-emerald-950/15",
    checkboxClass: "bg-emerald-500 border-emerald-500 text-white",
  },
  present: {
    id: "present",
    label: "উপস্থিত",
    shortLabel: "উপস্থিত",
    printLabel: "✓ উপস্থিত",
    copyEmoji: "☑️",
    badgeClass:
      "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/60",
    activeBtnClass:
      "bg-sky-600 text-white border-sky-600 shadow-xs",
    inactiveBtnClass:
      "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300",
    rowBgClass: "bg-sky-50/45 dark:bg-sky-950/15",
    checkboxClass: "bg-sky-500 border-sky-500 text-white",
  },
  absent: {
    id: "absent",
    label: "অনুপস্থিত",
    shortLabel: "অনুপস্থিত",
    printLabel: "✕ অনুপস্থিত",
    copyEmoji: "❌",
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60",
    activeBtnClass:
      "bg-rose-600 text-white border-rose-600 shadow-xs",
    inactiveBtnClass:
      "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-400 hover:text-rose-700 dark:hover:text-rose-300",
    rowBgClass: "bg-rose-50/40 dark:bg-rose-950/15",
    checkboxClass: "bg-rose-500 border-rose-500 text-white",
  },
  pending: {
    id: "pending",
    label: "বাকি",
    shortLabel: "বাকি",
    printLabel: "☐ বাকি",
    copyEmoji: "⬜",
    badgeClass:
      "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60",
    activeBtnClass:
      "bg-amber-500 text-white border-amber-500 shadow-xs",
    inactiveBtnClass:
      "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    rowBgClass: "",
    checkboxClass:
      "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-[#0F5C7A]",
  },
};

export function getItemStatus(item: Pick<StudentListItem, "isDone" | "itemStatus">): StudentListItemStatus {
  if (
    item.itemStatus === "done" ||
    item.itemStatus === "present" ||
    item.itemStatus === "absent" ||
    item.itemStatus === "pending"
  ) {
    return item.itemStatus;
  }
  return item.isDone ? "done" : "pending";
}

export function isItemChecked(item: Pick<StudentListItem, "isDone" | "itemStatus">): boolean {
  const st = getItemStatus(item);
  return st === "done" || st === "present";
}

export function getDefaultCheckStatus(listType: StudentListType): "done" | "present" {
  return listType === "discipline" || listType === "event" ? "present" : "done";
}

export function getDefaultInitialItemStatus(
  listType: StudentListType
): StudentListItemStatus {
  return listType === "discipline" ? "absent" : "pending";
}

export function getListStatusSummary(items: StudentListItem[]) {
  let done = 0;
  let present = 0;
  let absent = 0;
  let pending = 0;

  for (const item of items) {
    const st = getItemStatus(item);
    if (st === "done") done++;
    else if (st === "present") present++;
    else if (st === "absent") absent++;
    else pending++;
  }

  const total = items.length;
  const checked = done + present;
  const progressPct = total > 0 ? Math.round((checked / total) * 100) : 0;

  return { total, done, present, absent, pending, checked, progressPct };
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
  const summary = getListStatusSummary(list.items);
  const summaryParts: string[] = [`মোট: ${toBengaliNumber(summary.total)} জন`];
  if (summary.done > 0) summaryParts.push(`সম্পন্ন: ${toBengaliNumber(summary.done)}`);
  if (summary.present > 0) summaryParts.push(`উপস্থিত: ${toBengaliNumber(summary.present)}`);
  if (summary.absent > 0) summaryParts.push(`অনুপস্থিত: ${toBengaliNumber(summary.absent)}`);
  if (summary.pending > 0) summaryParts.push(`বাকি: ${toBengaliNumber(summary.pending)}`);
  lines.push(summaryParts.join(" | "));
  lines.push("");

  const formatItemLine = (
    item: StudentList["items"][number],
    index: number
  ) => {
    const st = getItemStatus(item);
    const meta = ITEM_STATUS_META[st];
    const mark = meta.copyEmoji;
    const statusTag = st !== "pending" ? ` (${meta.label})` : "";
    const rollPart =
      item.roll !== undefined && item.roll !== null
        ? ` (রোল: ${toBengaliNumber(item.roll)})`
        : "";
    const classPart =
      list.scope === "multi_class" && item.className
        ? ` — ${item.className}`
        : "";
    const notePart = item.note?.trim() ? ` [${item.note.trim()}]` : "";
    return `${mark} ${toBengaliNumber(index + 1)}. ${item.studentName}${rollPart}${classPart}${statusTag}${notePart}`;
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

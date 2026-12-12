import type { NavigateFunction } from "react-router-dom";

export interface RouteMeta {
  title: string;
  parentPath: string;
  parentLabel?: string;
  isRoot?: boolean;
}

export function getRouteMeta(pathname: string): RouteMeta {
  const path = pathname.replace(/\/+$/, "") || "/";

  if (path === "/") {
    return { title: "ড্যাশবোর্ড", parentPath: "/", isRoot: true };
  }

  // Attendance routes
  if (path === "/attendance") {
    return { title: "হাজিরা নিন", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/attendance/history")) {
    return { title: "হাজিরা ইতিহাস", parentPath: "/attendance", parentLabel: "হাজিরা নিন" };
  }
  if (path.startsWith("/attendance/reports")) {
    return { title: "হাজিরা রিপোর্ট", parentPath: "/attendance", parentLabel: "হাজিরা নিন" };
  }
  if (path.startsWith("/attendance/leave")) {
    return { title: "ছুটি ব্যবস্থাপনা", parentPath: "/attendance", parentLabel: "হাজিরা নিন" };
  }
  if (path.startsWith("/attendance/struck-off")) {
    return { title: "নাম কাটা শিক্ষার্থী", parentPath: "/attendance", parentLabel: "হাজিরা নিন" };
  }
  if (path === "/reports") {
    return { title: "হাজিরা রিপোর্ট", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }

  // Students & Classes routes
  if (path === "/students") {
    return { title: "শিক্ষার্থী তালিকা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path === "/student-lists") {
    return { title: "ছাত্র লিস্ট ও দল", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/student-lists/")) {
    return { title: "লিস্টের বিস্তারিত", parentPath: "/student-lists", parentLabel: "ছাত্র লিস্ট ও দল" };
  }
  if (path.startsWith("/student-profile")) {
    return { title: "শিক্ষার্থী প্রোফাইল", parentPath: "/students", parentLabel: "শিক্ষার্থী তালিকা" };
  }
  if (path === "/alumni") {
    return { title: "প্রাক্তন শিক্ষার্থী", parentPath: "/students", parentLabel: "শিক্ষার্থী তালিকা" };
  }
  if (path === "/classes") {
    return { title: "শ্রেণি ব্যবস্থাপনা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/classes/")) {
    return { title: "শ্রেণির বিবরণ", parentPath: "/classes", parentLabel: "শ্রেণি ব্যবস্থাপনা" };
  }

  // Results routes
  if (path.startsWith("/result-entry")) {
    return { title: "ফলাফল এন্ট্রি", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/result-reports")) {
    return { title: "ফলাফল রিপোর্ট", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/result-settings")) {
    return { title: "ফলাফল সেটিংস", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/result-search")) {
    return { title: "ফলাফল অনুসন্ধান", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/marksheet")) {
    return { title: "মার্কশিট", parentPath: "/result-reports", parentLabel: "ফলাফল রিপোর্ট" };
  }

  // Fees routes
  if (path.startsWith("/fees/collection")) {
    return { title: "ফি আদায় এন্ট্রি", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/fees/reports")) {
    return { title: "ফি আদায় রিপোর্ট", parentPath: "/fees/collection", parentLabel: "ফি আদায়" };
  }
  if (path.startsWith("/fees/setup")) {
    return { title: "শ্রেণিভিত্তিক ফি নির্ধারণ", parentPath: "/fees/collection", parentLabel: "ফি আদায়" };
  }
  if (path.startsWith("/fees/categories")) {
    return { title: "ফি খাত", parentPath: "/fees/collection", parentLabel: "ফি আদায়" };
  }

  // Certificate routes
  if (path === "/certificates") {
    return { title: "সনদপত্র কেন্দ্র", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path === "/certificates/create/testimonial") {
    return { title: "প্রশংসা পত্র", parentPath: "/certificates", parentLabel: "সনদপত্র কেন্দ্র" };
  }
  if (path === "/certificates/create/bonafide") {
    return { title: "প্রত্যয়ন পত্র", parentPath: "/certificates", parentLabel: "সনদপত্র কেন্দ্র" };
  }
  if (path === "/certificates/create/transfer") {
    return { title: "ছাড়পত্র", parentPath: "/certificates", parentLabel: "সনদপত্র কেন্দ্র" };
  }
  if (path === "/certificates/create/merit") {
    return { title: "কৃতিত্ব পত্র", parentPath: "/certificates", parentLabel: "সনদপত্র কেন্দ্র" };
  }
  if (path.startsWith("/certificates/create")) {
    return { title: "সনদপত্র তৈরি", parentPath: "/certificates", parentLabel: "সনদপত্র কেন্দ্র" };
  }
  if (path.startsWith("/certificates/history")) {
    return { title: "সনদপত্র ইতিহাস", parentPath: "/certificates", parentLabel: "সনদপত্র কেন্দ্র" };
  }

  // Academic & Administration routes
  if (path.startsWith("/calendar")) {
    return { title: "ক্যালেন্ডার", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/holidays")) {
    return { title: "ছুটির তালিকা", parentPath: "/calendar", parentLabel: "ক্যালেন্ডার" };
  }
  if (path.startsWith("/subjects")) {
    return { title: "বিষয় ব্যবস্থাপনা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/exams")) {
    return { title: "পরীক্ষা ব্যবস্থাপনা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/academic-years")) {
    return { title: "শিক্ষাবর্ষ ব্যবস্থাপনা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/announcements")) {
    return { title: "ঘোষণা ও নোটিশ", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/settings")) {
    return { title: "সিস্টেম সেটিংস", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/help")) {
    return { title: "ব্যবহার নির্দেশিকা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/super-admin")) {
    return { title: "সুপার অ্যাডমিন ড্যাশবোর্ড", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }
  if (path.startsWith("/org-management")) {
    return { title: "প্রতিষ্ঠান পরিবর্তন", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
  }

  return { title: "হাজিরা খাতা", parentPath: "/", parentLabel: "ড্যাশবোর্ড" };
}

// Track internal navigation depth so smart back knows whether navigate(-1) stays inside the app
export function hasInternalHistory(): boolean {
  if (typeof window === "undefined") return false;
  const state = window.history.state as { idx?: number } | null;
  if (state && typeof state.idx === "number") {
    return state.idx > 0;
  }
  return window.history.length > 1;
}

export function performSmartBack(navigate: NavigateFunction, pathname: string): void {
  const meta = getRouteMeta(pathname);
  if (meta.isRoot) return;

  if (hasInternalHistory()) {
    navigate(-1);
  } else {
    navigate(meta.parentPath || "/", { replace: true });
  }
}

// Global LIFO stack for closing open overlays (bottom sheets, drawers, presentation mode) before navigating back
type BackHandlerEntry = {
  id: symbol;
  handler: () => boolean;
};

const backHandlerStack: BackHandlerEntry[] = [];

export function registerBackHandler(handler: () => boolean): () => void {
  const id = Symbol("back-handler");
  backHandlerStack.push({ id, handler });

  return () => {
    const index = backHandlerStack.findIndex((entry) => entry.id === id);
    if (index !== -1) {
      backHandlerStack.splice(index, 1);
    }
  };
}

export function runTopBackHandler(): boolean {
  for (let i = backHandlerStack.length - 1; i >= 0; i--) {
    const handled = backHandlerStack[i].handler();
    if (handled) {
      return true;
    }
  }
  return false;
}

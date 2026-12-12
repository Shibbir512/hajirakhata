import React, { useState, useEffect, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { SUPER_ADMIN_EMAILS } from "../constants";
import {
  LayoutDashboard,
  CalendarCheck,
  GraduationCap,
  Users,
  Settings,
  HelpCircle,
  BookOpen,
  BarChart3,
  ShieldAlert,
  Book,
  FileText,
  ClipboardEdit,
  CalendarDays,
  Search,
  Megaphone,
  Building2,
  LogOut,
  UserCircle,
  MoreHorizontal,
  X,
  CreditCard,
  ChevronRight,
  ChevronDown,
  Award,
  ScrollText,
  FileCheck2,
  FileOutput,
  Trophy,
  History,
  Wallet,
  Sliders,
  ListChecks,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { registerBackHandler } from "../utils/navigation";

type TabId = "dashboard" | "attendance" | "students" | "results" | "more";

const BottomNavigation: React.FC = () => {
  const { user, photoURL, orgId, logout, role } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeSheet, setActiveSheet] = useState<TabId | null>(null);
  const [expandedMoreGroup, setExpandedMoreGroup] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const isSuperAdmin = Boolean(user?.email && SUPER_ADMIN_EMAILS.includes(user.email));

  // Close sheet on route change & pre-expand matching group when opening More
  useEffect(() => {
    setActiveSheet(null);
  }, [location.pathname]);

  useEffect(() => {
    if (activeSheet === "more") {
      if (location.pathname.startsWith("/fees")) {
        setExpandedMoreGroup("fees");
      } else if (location.pathname.startsWith("/certificates")) {
        setExpandedMoreGroup("certificates");
      } else if (
        location.pathname.startsWith("/calendar") ||
        location.pathname.startsWith("/subjects") ||
        location.pathname.startsWith("/exams") ||
        location.pathname.startsWith("/academic-years") ||
        location.pathname.startsWith("/announcements")
      ) {
        setExpandedMoreGroup("academic");
      } else {
        setExpandedMoreGroup(null);
      }
    }
  }, [activeSheet, location.pathname]);

  // Close open sheet on hardware/header back before navigating away
  useEffect(() => {
    if (!activeSheet) return;
    return registerBackHandler(() => {
      setActiveSheet(null);
      return true;
    });
  }, [activeSheet]);

  // Handle ESC or outside click
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveSheet(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!orgId && !isSuperAdmin) return null;

  // Active state checking
  const isDashboardActive = location.pathname === "/";
  const isAttendanceActive =
    location.pathname.startsWith("/attendance") || location.pathname === "/reports";
  const isStudentsActive =
    location.pathname.startsWith("/students") ||
    location.pathname.startsWith("/student-lists") ||
    location.pathname.startsWith("/classes") ||
    location.pathname.startsWith("/alumni");
  const isResultsActive =
    location.pathname.startsWith("/result") ||
    location.pathname.startsWith("/marksheet");
  const isMoreActive =
    location.pathname.startsWith("/fees") ||
    location.pathname.startsWith("/certificates") ||
    location.pathname.startsWith("/calendar") ||
    location.pathname.startsWith("/subjects") ||
    location.pathname.startsWith("/exams") ||
    location.pathname.startsWith("/academic-years") ||
    location.pathname.startsWith("/announcements") ||
    location.pathname.startsWith("/settings") ||
    location.pathname.startsWith("/help") ||
    location.pathname.startsWith("/super-admin") ||
    location.pathname.startsWith("/org-management");

  const handleTabClick = (tabId: TabId) => {
    if (tabId === "dashboard") {
      navigate("/");
      setActiveSheet(null);
    } else {
      setActiveSheet(activeSheet === tabId ? null : tabId);
    }
  };

  // Submenu configuration
  const attendanceItems = [
    { name: "হাজিরা নিন", path: "/attendance", desc: "দৈনিক উপস্থিতি গ্রহণ", icon: CalendarCheck, color: "text-emerald-500 bg-emerald-500/10" },
    { name: "হাজিরা ইতিহাস", path: "/attendance/history", desc: "পূর্ববর্তী হাজিরা রেকর্ড", icon: CalendarCheck, color: "text-blue-500 bg-blue-500/10" },
    { name: "হাজিরা রিপোর্ট", path: "/reports", desc: "বিশ্লেষণ ও প্রিন্ট ভিউ", icon: BarChart3, color: "text-teal-500 bg-teal-500/10" },
    { name: "ছুটি ব্যবস্থাপনা", path: "/attendance/leave", desc: "শিক্ষার্থীদের ছুটির আবেদন", icon: CalendarDays, color: "text-amber-500 bg-amber-500/10" },
    { name: "নাম কাটা শিক্ষার্থী", path: "/attendance/struck-off", desc: "খারিজ বা স্থগিত তালিকা", icon: Users, color: "text-rose-500 bg-rose-500/10" },
  ];

  const studentItems = [
    { name: "শিক্ষার্থী তালিকা", path: "/students", desc: "সকল সক্রিয় ও আর্কাইভ শিক্ষার্থী", icon: Users, color: "text-teal-500 bg-teal-500/10" },
    { name: "ছাত্র লিস্ট ও দল", path: "/student-lists", desc: "কাজ, পড়া শোনা ও বিশেষ তালিকা", icon: ListChecks, color: "text-indigo-500 bg-indigo-500/10" },
    { name: "শ্রেণি ব্যবস্থাপনা", path: "/classes", desc: "শ্রেণি ও শাখা পরিচালনা", icon: BookOpen, color: "text-blue-500 bg-blue-500/10" },
    { name: "প্রাক্তন শিক্ষার্থী", path: "/alumni", desc: "অ্যালামনাই ও উত্তীর্ণ ছাত্র", icon: GraduationCap, color: "text-purple-500 bg-purple-500/10" },
  ];

  const resultItems = [
    { name: "ফলাফল এন্ট্রি", path: "/result-entry", desc: "নম্বর ইনপুট ও আপডেট", icon: ClipboardEdit, color: "text-emerald-500 bg-emerald-500/10" },
    { name: "ফলাফল রিপোর্ট", path: "/result-reports", desc: "ট্যাবুলেশন ও সারাংশ", icon: FileText, color: "text-blue-500 bg-blue-500/10" },
    { name: "মার্কশিট", path: "/marksheet", desc: "মুদ্রণযোগ্য রেজাল্ট কার্ড", icon: GraduationCap, color: "text-amber-500 bg-amber-500/10" },
    { name: "ফলাফল অনুসন্ধান", path: "/result-search", desc: "রোল দিয়ে সরাসরি দেখুন", icon: Search, color: "text-cyan-500 bg-cyan-500/10" },
    ...(role === "admin"
      ? [{ name: "ফলাফল সেটিংস", path: "/result-settings", desc: "গ্রেডিং ও নম্বর বণ্টন", icon: Settings, color: "text-purple-500 bg-purple-500/10" }]
      : []),
  ];

  const feeItems = [
    { name: "ফি আদায়", path: "/fees/collection", icon: CreditCard },
    { name: "ফি রিপোর্ট", path: "/fees/reports", icon: BarChart3 },
    { name: "ফি সেটআপ", path: "/fees/setup", icon: Sliders },
    { name: "ফি খাত", path: "/fees/categories", icon: BookOpen },
  ];

  const certificateItems = [
    { name: "সনদপত্র ড্যাশবোর্ড", path: "/certificates", icon: ScrollText },
    { name: "প্রশংসা পত্র", path: "/certificates/create/testimonial", icon: Award },
    { name: "প্রত্যয়ন পত্র", path: "/certificates/create/bonafide", icon: FileCheck2 },
    { name: "ছাড়পত্র", path: "/certificates/create/transfer", icon: FileOutput },
    { name: "কৃতিত্ব পত্র", path: "/certificates/create/merit", icon: Trophy },
    { name: "ইস্যু ইতিহাস", path: "/certificates/history", icon: History },
  ];

  const academicManagementItems = [
    { name: "ক্যালেন্ডার", path: "/calendar", icon: CalendarDays },
    { name: "বিষয় ব্যবস্থাপনা", path: "/subjects", icon: Book },
    { name: "পরীক্ষা ব্যবস্থাপনা", path: "/exams", icon: FileText },
    { name: "শিক্ষাবর্ষ", path: "/academic-years", icon: CalendarDays },
    { name: "ঘোষণা ও নোটিশ", path: "/announcements", icon: Megaphone },
  ];

  const moreQuickShortcuts = [
    {
      name: "ফি আদায়",
      sub: "বেতন ও রিসিট",
      path: "/fees/collection",
      icon: Wallet,
      iconTone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
    },
    {
      name: "সনদপত্র কেন্দ্র",
      sub: "৩ ভাষায় সনদ",
      path: "/certificates",
      icon: ScrollText,
      iconTone: "text-[#0F5C7A] dark:text-teal-300 bg-[#0F5C7A]/10 dark:bg-teal-500/15",
    },
    {
      name: "ঘোষণা",
      sub: "প্রতিষ্ঠানের নোটিশ",
      path: "/announcements",
      icon: Megaphone,
      iconTone: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
    },
    {
      name: "সহায়তা ও গাইড",
      sub: "ব্যবহার নির্দেশিকা",
      path: "/help",
      icon: HelpCircle,
      iconTone: "text-sky-600 dark:text-sky-400 bg-sky-500/10",
    },
  ];

  const moreCollapsibleGroups = [
    {
      id: "fees",
      title: "ফি ব্যবস্থাপনা",
      meta: "৪টি অপশন",
      icon: Wallet,
      iconTone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
      items: feeItems,
    },
    {
      id: "certificates",
      title: "সনদপত্র ও ইতিহাস",
      meta: "৬টি অপশন",
      icon: Award,
      iconTone: "text-[#0F5C7A] dark:text-teal-300 bg-[#0F5C7A]/10 dark:bg-teal-500/15",
      items: certificateItems,
    },
    {
      id: "academic",
      title: "একাডেমিক পরিচালনা",
      meta: "৫টি অপশন",
      icon: BookOpen,
      iconTone: "text-sky-600 dark:text-sky-400 bg-sky-500/10",
      items: academicManagementItems,
    },
  ];

  const systemUtilityItems = [
    {
      name: "সিস্টেম সেটিংস",
      desc: "প্রতিষ্ঠান, নোটিফিকেশন ও ব্যাকআপ",
      path: "/settings",
      icon: Settings,
    },
    {
      name: "প্রতিষ্ঠান পরিবর্তন",
      desc: "অন্য প্রতিষ্ঠানে প্রবেশ বা তৈরি",
      path: "/org-management",
      icon: Building2,
    },
    ...(isSuperAdmin
      ? [
          {
            name: "সুপার অ্যাডমিন",
            desc: "সকল প্রতিষ্ঠান নিয়ন্ত্রণ",
            path: "/super-admin",
            icon: ShieldAlert,
          },
        ]
      : []),
  ];

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 print:hidden select-none">
      {/* Backdrop overlay */}
      <AnimatePresence>
        {activeSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActiveSheet(null)}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40"
          />
        )}
      </AnimatePresence>

      {/* Sliding Bottom Drawer */}
      <AnimatePresence>
        {activeSheet && (
          <motion.div
            ref={sheetRef}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 max-h-[82vh] flex flex-col bg-white dark:bg-[#111C2E] rounded-t-[28px] shadow-2xl border-t border-slate-200/80 dark:border-slate-800 overflow-hidden"
            style={{ paddingBottom: "max(env(safe-area-inset-bottom), 16px)" }}
          >
            {/* Drawer Drag Handle & Header */}
            <div className="shrink-0 pt-2.5 pb-3 px-5 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-[#111C2E]">
              <div className="w-10 h-1 bg-slate-300/90 dark:bg-slate-700 rounded-full mx-auto mb-2.5" />
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-bold text-slate-800 dark:text-slate-100">
                  {activeSheet === "more"
                    ? "মেনু ও সেটিংস"
                    : activeSheet === "attendance"
                    ? "হাজিরা খাতা"
                    : activeSheet === "students"
                    ? "শিক্ষার্থী ও শ্রেণি"
                    : "পরীক্ষা ও ফলাফল"}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSheet(null)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="বন্ধ করুন"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Content per Tab */}
            <div className="overflow-y-auto hide-scrollbar px-4 py-4 space-y-4">
              {/* 1. ATTENDANCE SHEET */}
              {activeSheet === "attendance" && (
                <div>
                  <div className="flex items-center gap-2 mb-3 px-1">
                    <div className="w-8 h-8 rounded-lg bg-teal-500/10 flex items-center justify-center text-[#0F5C7A] dark:text-teal-400">
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 dark:text-slate-100 text-[16px]">হাজিরা খাতা ও একশন</h3>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400">দৈনিক হাজিরা গ্রহণ, ছুটি ও রিপোর্ট</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {attendanceItems.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => setActiveSheet(null)}
                          className={clsx(
                            "flex items-center justify-between p-3.5 rounded-2xl transition-all border",
                            isActive
                              ? "bg-[#0F5C7A]/10 dark:bg-teal-500/15 border-[#0F5C7A]/30 dark:border-teal-500/30 text-[#0F5C7A] dark:text-teal-300 font-semibold shadow-sm"
                              : "bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          )}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", item.color)}>
                              <item.icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 text-left">
                              <p className="text-[15px] font-semibold leading-tight truncate">{item.name}</p>
                              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{item.desc}</p>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 ml-2" />
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. STUDENTS SHEET */}
              {activeSheet === "students" && (
                <div>
                  <div className="flex items-center gap-2 mb-3 px-1">
                    <div className="w-8 h-8 rounded-lg bg-teal-500/10 flex items-center justify-center text-[#0F5C7A] dark:text-teal-400">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 dark:text-slate-100 text-[16px]">শিক্ষার্থী ও শ্রেণি</h3>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400">ছাত্র তালিকা, নতুন ভর্তি ও শ্রেণি</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {studentItems.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => setActiveSheet(null)}
                          className={clsx(
                            "flex items-center justify-between p-3.5 rounded-2xl transition-all border",
                            isActive
                              ? "bg-[#0F5C7A]/10 dark:bg-teal-500/15 border-[#0F5C7A]/30 dark:border-teal-500/30 text-[#0F5C7A] dark:text-teal-300 font-semibold shadow-sm"
                              : "bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          )}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", item.color)}>
                              <item.icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 text-left">
                              <p className="text-[15px] font-semibold leading-tight truncate">{item.name}</p>
                              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{item.desc}</p>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 ml-2" />
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. RESULTS SHEET */}
              {activeSheet === "results" && (
                <div>
                  <div className="flex items-center gap-2 mb-3 px-1">
                    <div className="w-8 h-8 rounded-lg bg-teal-500/10 flex items-center justify-center text-[#0F5C7A] dark:text-teal-400">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 dark:text-slate-100 text-[16px]">পরীক্ষা ও ফলাফল</h3>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400">নম্বর এন্ট্রি, মার্কশিট ও সার্চ</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {resultItems.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => setActiveSheet(null)}
                          className={clsx(
                            "flex items-center justify-between p-3.5 rounded-2xl transition-all border",
                            isActive
                              ? "bg-[#0F5C7A]/10 dark:bg-teal-500/15 border-[#0F5C7A]/30 dark:border-teal-500/30 text-[#0F5C7A] dark:text-teal-300 font-semibold shadow-sm"
                              : "bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          )}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", item.color)}>
                              <item.icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 text-left">
                              <p className="text-[15px] font-semibold leading-tight truncate">{item.name}</p>
                              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{item.desc}</p>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 ml-2" />
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. MORE MENU SHEET — Minimal & Organized */}
              {activeSheet === "more" && (
                <div className="space-y-4 pb-2">
                  {/* Minimal Profile Row */}
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#0F5C7A] text-white flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
                        {photoURL ? (
                          <img
                            src={photoURL}
                            alt="প্রোফাইল"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>
                            {user?.displayName?.[0] ||
                              user?.email?.[0]?.toUpperCase() ||
                              "U"}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[14px] text-slate-800 dark:text-slate-100 truncate leading-tight">
                          {user?.displayName || "ব্যবহারকারী"}
                        </p>
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {user?.email}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveSheet(null);
                        logout();
                      }}
                      className="px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>লগআউট</span>
                    </button>
                  </div>

                  {/* Quick Access 2x2 Minimal Tiles */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {moreQuickShortcuts.map((item) => {
                      const isActive =
                        location.pathname === item.path ||
                        (item.path === "/certificates" &&
                          location.pathname.startsWith("/certificates"));
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => setActiveSheet(null)}
                          className={clsx(
                            "flex items-center gap-3 p-3 min-h-[60px] rounded-2xl border transition-all active:scale-[0.98]",
                            isActive
                              ? "bg-[#0F5C7A]/8 dark:bg-teal-500/15 border-[#0F5C7A]/40 dark:border-teal-500/40"
                              : "bg-white dark:bg-[#0F172A]/70 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                          )}
                        >
                          <div
                            className={clsx(
                              "w-9 h-9 rounded-xl flex items-center justify-center shrink-0",
                              item.iconTone
                            )}
                          >
                            <item.icon className="w-[18px] h-[18px]" />
                          </div>
                          <div className="min-w-0">
                            <p
                              className={clsx(
                                "text-[13.5px] font-bold leading-tight truncate",
                                isActive
                                  ? "text-[#0F5C7A] dark:text-teal-300"
                                  : "text-slate-800 dark:text-slate-100"
                              )}
                            >
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {item.sub}
                            </p>
                          </div>
                        </NavLink>
                      );
                    })}
                  </div>

                  {/* Collapsible Module Groups (Clean Hairline Card) */}
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A]/60 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                    {moreCollapsibleGroups.map((group) => {
                      const isExpanded = expandedMoreGroup === group.id;
                      const hasActiveChild = group.items.some(
                        (child) => location.pathname === child.path
                      );
                      const GroupIcon = group.icon;

                      return (
                        <div key={group.id}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMoreGroup(isExpanded ? null : group.id)
                            }
                            className="w-full flex items-center justify-between px-3.5 py-3 min-h-[54px] hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={clsx(
                                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                                  group.iconTone
                                )}
                              >
                                <GroupIcon className="w-4 h-4" />
                              </div>
                              <div className="text-left min-w-0">
                                <p
                                  className={clsx(
                                    "text-[14px] font-bold leading-tight truncate",
                                    hasActiveChild
                                      ? "text-[#0F5C7A] dark:text-teal-300"
                                      : "text-slate-800 dark:text-slate-100"
                                  )}
                                >
                                  {group.title}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                {group.meta}
                              </span>
                              <ChevronDown
                                className={clsx(
                                  "w-4 h-4 text-slate-400 transition-transform duration-200",
                                  isExpanded &&
                                    "rotate-180 text-[#0F5C7A] dark:text-teal-400"
                                )}
                              />
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="bg-slate-50/70 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800/70 divide-y divide-slate-100/90 dark:divide-slate-800/60">
                              {group.items.map((item) => {
                                const isActive = location.pathname === item.path;
                                return (
                                  <NavLink
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => setActiveSheet(null)}
                                    className={clsx(
                                      "flex items-center justify-between pl-12 pr-4 py-2.5 min-h-[44px] text-[13.5px] transition-colors",
                                      isActive
                                        ? "bg-[#0F5C7A]/8 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 font-bold"
                                        : "text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                                    )}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <item.icon
                                        className={clsx(
                                          "w-4 h-4 shrink-0",
                                          isActive
                                            ? "text-[#0F5C7A] dark:text-teal-300"
                                            : "text-slate-400 dark:text-slate-500"
                                        )}
                                      />
                                      <span className="truncate">{item.name}</span>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                                  </NavLink>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* System & Account Hairline List */}
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A]/60 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                    {systemUtilityItems.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => setActiveSheet(null)}
                          className={clsx(
                            "flex items-center justify-between px-3.5 py-3 min-h-[54px] transition-colors",
                            isActive
                              ? "bg-[#0F5C7A]/8 dark:bg-teal-500/15"
                              : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={clsx(
                                "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                                isActive
                                  ? "bg-[#0F5C7A]/15 text-[#0F5C7A] dark:text-teal-300"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                              )}
                            >
                              <item.icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p
                                className={clsx(
                                  "text-[14px] font-bold leading-tight truncate",
                                  isActive
                                    ? "text-[#0F5C7A] dark:text-teal-300"
                                    : "text-slate-800 dark:text-slate-100"
                                )}
                              >
                                {item.name}
                              </p>
                              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {item.desc}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main 5-Button Bottom Bar */}
      <nav
        className="flex items-center justify-around h-[68px] px-1 shadow-[0_-4px_24px_rgba(0,0,0,0.15)] bg-gradient-to-r from-[#0F5C7A] via-[#0C6C8A] to-[#14B8A6] dark:from-[#0A3344] dark:via-[#092B3A] dark:to-[#0F5C7A] border-t border-white/10"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 6px)" }}
        aria-label="মোবাইল নেভিগেশন"
      >
        {/* 1. Dashboard (Home) */}
        <button
          onClick={() => handleTabClick("dashboard")}
          className={clsx(
            "flex flex-col items-center justify-center flex-1 h-full py-1 transition-all duration-200 group relative",
            isDashboardActive && !activeSheet ? "text-white" : "text-white/60 hover:text-white/90"
          )}
        >
          <div
            className={clsx(
              "flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200",
              isDashboardActive && !activeSheet ? "bg-white/20 shadow-sm scale-105" : "bg-transparent group-hover:bg-white/10"
            )}
          >
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold tracking-tight mt-0.5">হোম</span>
          {isDashboardActive && !activeSheet && (
            <motion.div layoutId="bottomNavIndicator" className="w-1.5 h-1.5 rounded-full bg-teal-300 absolute -bottom-0.5" />
          )}
        </button>

        {/* 2. Attendance (Hajira Khata) */}
        <button
          onClick={() => handleTabClick("attendance")}
          className={clsx(
            "flex flex-col items-center justify-center flex-1 h-full py-1 transition-all duration-200 group relative",
            isAttendanceActive || activeSheet === "attendance" ? "text-white" : "text-white/60 hover:text-white/90"
          )}
        >
          <div
            className={clsx(
              "flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200",
              isAttendanceActive || activeSheet === "attendance" ? "bg-white/20 shadow-sm scale-105" : "bg-transparent group-hover:bg-white/10"
            )}
          >
            <CalendarCheck className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold tracking-tight mt-0.5">হাজিরা খাতা</span>
          {(isAttendanceActive || activeSheet === "attendance") && (
            <motion.div layoutId="bottomNavIndicator" className="w-1.5 h-1.5 rounded-full bg-teal-300 absolute -bottom-0.5" />
          )}
        </button>

        {/* 3. Students */}
        <button
          onClick={() => handleTabClick("students")}
          className={clsx(
            "flex flex-col items-center justify-center flex-1 h-full py-1 transition-all duration-200 group relative",
            isStudentsActive || activeSheet === "students" ? "text-white" : "text-white/60 hover:text-white/90"
          )}
        >
          <div
            className={clsx(
              "flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200",
              isStudentsActive || activeSheet === "students" ? "bg-white/20 shadow-sm scale-105" : "bg-transparent group-hover:bg-white/10"
            )}
          >
            <Users className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold tracking-tight mt-0.5">শিক্ষার্থী</span>
          {(isStudentsActive || activeSheet === "students") && (
            <motion.div layoutId="bottomNavIndicator" className="w-1.5 h-1.5 rounded-full bg-teal-300 absolute -bottom-0.5" />
          )}
        </button>

        {/* 4. Results */}
        <button
          onClick={() => handleTabClick("results")}
          className={clsx(
            "flex flex-col items-center justify-center flex-1 h-full py-1 transition-all duration-200 group relative",
            isResultsActive || activeSheet === "results" ? "text-white" : "text-white/60 hover:text-white/90"
          )}
        >
          <div
            className={clsx(
              "flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200",
              isResultsActive || activeSheet === "results" ? "bg-white/20 shadow-sm scale-105" : "bg-transparent group-hover:bg-white/10"
            )}
          >
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold tracking-tight mt-0.5">ফলাফল</span>
          {(isResultsActive || activeSheet === "results") && (
            <motion.div layoutId="bottomNavIndicator" className="w-1.5 h-1.5 rounded-full bg-teal-300 absolute -bottom-0.5" />
          )}
        </button>

        {/* 5. More (Grid / Menu) */}
        <button
          onClick={() => handleTabClick("more")}
          className={clsx(
            "flex flex-col items-center justify-center flex-1 h-full py-1 transition-all duration-200 group relative",
            isMoreActive || activeSheet === "more" ? "text-white" : "text-white/60 hover:text-white/90"
          )}
        >
          <div
            className={clsx(
              "flex items-center justify-center w-11 h-8 rounded-full transition-all duration-200",
              isMoreActive || activeSheet === "more" ? "bg-white/20 shadow-sm scale-105" : "bg-transparent group-hover:bg-white/10"
            )}
          >
            <MoreHorizontal className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold tracking-tight mt-0.5">আরও</span>
          {(isMoreActive || activeSheet === "more") && (
            <motion.div layoutId="bottomNavIndicator" className="w-1.5 h-1.5 rounded-full bg-teal-300 absolute -bottom-0.5" />
          )}
        </button>
      </nav>
    </div>
  );
};

export default BottomNavigation;

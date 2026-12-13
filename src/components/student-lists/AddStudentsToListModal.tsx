import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Search,
  Check,
  UserPlus,
  Users,
  UserX,
  Loader2,
  StickyNote,
  Calendar,
  Clock,
} from "lucide-react";
import clsx from "clsx";
import {
  ClassData,
  Student,
  StudentList,
  StudentListItem,
} from "../../types";
import {
  AbsentByDateResult,
  AbsentStudentCandidate,
} from "../../hooks/useStudentLists";
import { toBengaliNumber, toEnglishNumber } from "../../utils/dateFormatter";
import {
  enGBToInputDate,
  formatListDateBn,
  formatShortDateBn,
  getBengaliOrdinalSession,
  getCategoryColorStyle,
  getDefaultInitialItemStatus,
  getTodayEnGB,
  getYesterdayEnGB,
  inputDateToEnGB,
} from "../../utils/studentListsUtils";
import { registerBackHandler } from "../../utils/navigation";

interface AddStudentsToListModalProps {
  isOpen: boolean;
  onClose: () => void;
  list: StudentList;
  classes: ClassData[];
  studentsByClass: { [classId: string]: Student[] };
  defaultCategoryId?: string;
  onFetchAbsentByDate: (dateEnGB: string) => Promise<AbsentByDateResult>;
  onFetchRecentAttendanceDates: () => Promise<string[]>;
  onAddItems: (
    newItems: StudentListItem[],
    metaUpdate?: { classIds?: string[]; classNames?: string[] }
  ) => Promise<void>;
}

export const AddStudentsToListModal: React.FC<AddStudentsToListModalProps> = ({
  isOpen,
  onClose,
  list,
  classes,
  studentsByClass,
  defaultCategoryId,
  onFetchAbsentByDate,
  onFetchRecentAttendanceDates,
  onAddItems,
}) => {
  const [mode, setMode] = useState<"existing" | "manual">("existing");
  const [targetCategoryId, setTargetCategoryId] = useState<string>("");
  const [activeClassFilter, setActiveClassFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(
    new Set()
  );
  const [batchNote, setBatchNote] = useState("");

  // Absent filter state (supports date picker, quick dates, and individual attendance sessions/rounds)
  const [showAbsentFilter, setShowAbsentFilter] = useState(false);
  const [absentDateEnGB, setAbsentDateEnGB] = useState<string>(() => getTodayEnGB());
  const [absentSessionFilter, setAbsentSessionFilter] = useState<string>("all");
  const [absentResultCache, setAbsentResultCache] = useState<
    Record<string, AbsentByDateResult>
  >({});
  const [recentAttendanceDates, setRecentAttendanceDates] = useState<string[]>([]);
  const [recentDatesLoaded, setRecentDatesLoaded] = useState(false);
  const [loadingAbsent, setLoadingAbsent] = useState(false);
  const latestDateReqRef = useRef(0);

  // Manual entry state
  const [manualName, setManualName] = useState("");
  const [manualRoll, setManualRoll] = useState("");
  const [manualClassId, setManualClassId] = useState("");
  const [manualNote, setManualNote] = useState("");

  const [saving, setSaving] = useState(false);

  const todayEnGB = useMemo(() => getTodayEnGB(), [isOpen]);
  const yesterdayEnGB = useMemo(() => getYesterdayEnGB(), [isOpen]);
  const defaultInitialStatus = getDefaultInitialItemStatus(list.listType);

  useEffect(() => {
    if (!isOpen) return;
    setMode("existing");
    setTargetCategoryId(
      defaultCategoryId ?? (list.categories[0]?.id || "")
    );
    if (list.scope === "single_class" && list.classIds.length === 1) {
      setActiveClassFilter(list.classIds[0]);
      setManualClassId(list.classIds[0]);
    } else {
      setActiveClassFilter("all");
      setManualClassId(list.classIds[0] || classes[0]?.id || "");
    }
    setSearchQuery("");
    setSelectedStudentIds(new Set());
    setBatchNote("");
    setShowAbsentFilter(false);
    setAbsentDateEnGB(getTodayEnGB());
    setAbsentSessionFilter("all");
    setAbsentResultCache({});
    setRecentAttendanceDates([]);
    setRecentDatesLoaded(false);
    setLoadingAbsent(false);
    latestDateReqRef.current += 1;
    setManualName("");
    setManualRoll("");
    setManualNote("");
  }, [isOpen, defaultCategoryId, list.id, list.scope]);

  // Reset session filter when switching class filter so orphaned session IDs don't hide results
  useEffect(() => {
    setAbsentSessionFilter("all");
  }, [activeClassFilter]);

  // Register hardware/header back handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    const unreg = registerBackHandler(() => {
      onClose();
      return true;
    });
    return () => {
      window.removeEventListener("keydown", handleKey);
      unreg();
    };
  }, [isOpen, onClose]);

  const classMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes]
  );

  // Existing studentId -> category name map (to warn / prevent duplicates)
  const existingStudentMap = useMemo(() => {
    const catMap = new Map(list.categories.map((c) => [c.id, c.name]));
    const map = new Map<string, string>();
    list.items.forEach((item) => {
      if (item.studentId) {
        map.set(
          item.studentId,
          (item.categoryId && catMap.get(item.categoryId)) || "যুক্ত আছে"
        );
      }
    });
    return map;
  }, [list.items, list.categories]);

  // Ordered classes for filter bar (put list's selected classes first)
  const orderedClasses = useMemo(() => {
    const preferredSet = new Set(list.classIds || []);
    const preferred = classes.filter((c) => preferredSet.has(c.id));
    const others = classes.filter((c) => !preferredSet.has(c.id));
    return [...preferred, ...others];
  }, [classes, list.classIds]);

  const loadAbsentForDate = useCallback(
    async (dateStr: string) => {
      const normalized = dateStr.trim() || getTodayEnGB();
      setAbsentDateEnGB(normalized);
      setAbsentSessionFilter("all");

      if (absentResultCache[normalized]) {
        setLoadingAbsent(false);
        return;
      }

      const reqId = ++latestDateReqRef.current;
      setLoadingAbsent(true);
      try {
        const res = await onFetchAbsentByDate(normalized);
        if (latestDateReqRef.current !== reqId) return;
        setAbsentResultCache((prev) => ({ ...prev, [normalized]: res }));
      } finally {
        if (latestDateReqRef.current === reqId) {
          setLoadingAbsent(false);
        }
      }
    },
    [absentResultCache, onFetchAbsentByDate]
  );

  const handleToggleAbsentFilter = async () => {
    if (showAbsentFilter) {
      setShowAbsentFilter(false);
      return;
    }
    setShowAbsentFilter(true);
    const promises: Array<Promise<any>> = [loadAbsentForDate(absentDateEnGB)];
    if (!recentDatesLoaded) {
      promises.push(
        onFetchRecentAttendanceDates()
          .then((dates) => {
            setRecentAttendanceDates(dates);
            setRecentDatesLoaded(true);
          })
          .catch(() => {
            setRecentDatesLoaded(true);
          })
      );
    }
    await Promise.all(promises);
  };

  const currentAbsentResult = absentResultCache[absentDateEnGB] || null;

  // Quick recent date chips excluding Today & Yesterday (up to 4 extra real attendance dates)
  const extraRecentDates = useMemo(
    () =>
      recentAttendanceDates
        .filter((d) => d !== todayEnGB && d !== yesterdayEnGB)
        .slice(0, 4),
    [recentAttendanceDates, todayEnGB, yesterdayEnGB]
  );

  // Sessions matching current class filter (used when a single class is selected)
  const sessionsForActiveClass = useMemo(() => {
    if (!currentAbsentResult || activeClassFilter === "all") return [];
    return currentAbsentResult.sessions
      .filter((s) => s.classId === activeClassFilter)
      .slice()
      .sort((a, b) => a.sessionOrder - b.sessionOrder);
  }, [currentAbsentResult, activeClassFilter]);

  // Round options (১ম বার, ২য় বার...) when viewing "সকল জামাত"
  const roundSummaryOptions = useMemo(() => {
    if (
      !currentAbsentResult ||
      activeClassFilter !== "all" ||
      currentAbsentResult.maxSessionOrder <= 0
    ) {
      return [];
    }
    const listRounds: Array<{ order: number; count: number }> = [];
    for (let order = 1; order <= currentAbsentResult.maxSessionOrder; order++) {
      const seen = new Set<string>();
      currentAbsentResult.sessions.forEach((sec) => {
        if (sec.sessionOrder === order) {
          sec.absentStudents.forEach((st) => seen.add(st.studentId));
        }
      });
      listRounds.push({ order, count: seen.size });
    }
    return listRounds;
  }, [currentAbsentResult, activeClassFilter]);

  // Total unique absent count for current date + current class filter (across all rounds)
  const totalAbsentCountForClass = useMemo(() => {
    if (!currentAbsentResult) return 0;
    if (activeClassFilter === "all") {
      return currentAbsentResult.combinedAbsents.length;
    }
    return currentAbsentResult.combinedAbsents.filter(
      (s) => s.classId === activeClassFilter
    ).length;
  }, [currentAbsentResult, activeClassFilter]);

  // Flattened candidate students
  const candidateStudents = useMemo<AbsentStudentCandidate[]>(() => {
    if (showAbsentFilter) {
      if (!currentAbsentResult) return [];

      let baseList: AbsentStudentCandidate[] = [];
      if (absentSessionFilter === "all") {
        baseList = currentAbsentResult.combinedAbsents;
      } else if (absentSessionFilter.startsWith("session:")) {
        const targetSessionId = absentSessionFilter.slice("session:".length);
        const matched = currentAbsentResult.sessions.find(
          (s) => s.sessionId === targetSessionId
        );
        baseList = matched ? matched.absentStudents : [];
      } else if (absentSessionFilter.startsWith("order:")) {
        const orderNum = parseInt(
          absentSessionFilter.slice("order:".length),
          10
        );
        const dedup = new Map<string, AbsentStudentCandidate>();
        currentAbsentResult.sessions.forEach((sec) => {
          if (sec.sessionOrder !== orderNum) return;
          sec.absentStudents.forEach((st) => {
            if (!dedup.has(st.studentId)) {
              dedup.set(st.studentId, st);
            }
          });
        });
        baseList = Array.from(dedup.values()).sort((a, b) => {
          const clsCmp = a.className.localeCompare(b.className);
          if (clsCmp !== 0) return clsCmp;
          return (a.roll ?? 9999) - (b.roll ?? 9999);
        });
      }

      return baseList
        .filter((s) =>
          activeClassFilter === "all" ? true : s.classId === activeClassFilter
        )
        .filter((s) => {
          const q = searchQuery.trim().toLowerCase();
          if (!q) return true;
          const qEng = toEnglishNumber(q);
          return (
            s.studentName.toLowerCase().includes(q) ||
            (s.roll !== undefined && String(s.roll).includes(qEng)) ||
            s.className.toLowerCase().includes(q)
          );
        });
    }

    const result: AbsentStudentCandidate[] = [];
    const targetClasses =
      activeClassFilter === "all"
        ? orderedClasses
        : orderedClasses.filter((c) => c.id === activeClassFilter);

    targetClasses.forEach((cls) => {
      const listForClass = (studentsByClass[cls.id] || [])
        .filter((s) => s.isActive !== false)
        .slice()
        .sort((a, b) => (a.roll || 0) - (b.roll || 0));

      listForClass.forEach((st) => {
        result.push({
          studentId: st.id,
          studentName: st.name,
          roll: st.roll,
          classId: cls.id,
          className: cls.name,
        });
      });
    });

    const q = searchQuery.trim().toLowerCase();
    if (!q) return result;
    const qEng = toEnglishNumber(q);
    return result.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        (s.roll !== undefined && String(s.roll).includes(qEng)) ||
        s.className.toLowerCase().includes(q)
    );
  }, [
    showAbsentFilter,
    currentAbsentResult,
    absentSessionFilter,
    activeClassFilter,
    orderedClasses,
    studentsByClass,
    searchQuery,
  ]);

  const toggleStudent = (studentId: string) => {
    if (existingStudentMap.has(studentId)) return;
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const selectableVisible = useMemo(
    () => candidateStudents.filter((s) => !existingStudentMap.has(s.studentId)),
    [candidateStudents, existingStudentMap]
  );

  const handleSelectAllVisible = () => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      selectableVisible.forEach((s) => next.add(s.studentId));
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedStudentIds(new Set());
  };

  const handleConfirmAddExisting = async () => {
    if (selectedStudentIds.size === 0 || saving) return;

    // Build lookup across all cached absent dates + all active students so cross-date selections never vanish
    const lookup = new Map<string, AbsentStudentCandidate>();
    Object.values(absentResultCache).forEach((res) => {
      res.combinedAbsents.forEach((s) => lookup.set(s.studentId, s));
      res.sessions.forEach((sec) => {
        sec.absentStudents.forEach((s) => lookup.set(s.studentId, s));
      });
    });
    classes.forEach((cls) => {
      (studentsByClass[cls.id] || []).forEach((st) => {
        lookup.set(st.id, {
          studentId: st.id,
          studentName: st.name,
          roll: st.roll,
          classId: cls.id,
          className: cls.name,
        });
      });
    });

    const now = Date.now();
    const trimmedNote = batchNote.trim().slice(0, 240);
    const itemsToAdd: StudentListItem[] = [];
    const addedClassIds = new Set<string>(list.classIds || []);

    let idx = 0;
    selectedStudentIds.forEach((sid) => {
      const info = lookup.get(sid);
      if (!info) return;
      if (info.classId) addedClassIds.add(info.classId);
      itemsToAdd.push({
        id: `item_${now}_${idx++}_${Math.random().toString(36).slice(2, 5)}`,
        studentId: info.studentId,
        studentName: info.studentName,
        roll: info.roll,
        classId: info.classId,
        className: info.className,
        categoryId: targetCategoryId || undefined,
        isDone: false,
        itemStatus: defaultInitialStatus,
        note: trimmedNote || undefined,
        addedAt: now,
      });
    });

    if (itemsToAdd.length === 0) return;

    // Sync classIds/classNames if multi-class list gained students from additional classes
    let metaUpdate: { classIds?: string[]; classNames?: string[] } | undefined;
    if (list.scope === "multi_class") {
      const nextClassIds = Array.from(addedClassIds);
      const nextClassNames = nextClassIds
        .map((id) => classMap.get(id))
        .filter((n): n is string => Boolean(n));
      metaUpdate = { classIds: nextClassIds, classNames: nextClassNames };
    }

    setSaving(true);
    try {
      await onAddItems(itemsToAdd, metaUpdate);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = manualName.trim();
    if (!name || saving) return;

    const parsedRoll = manualRoll.trim()
      ? parseInt(toEnglishNumber(manualRoll.trim()), 10)
      : undefined;

    const clsName = manualClassId ? classMap.get(manualClassId) : undefined;
    const now = Date.now();

    const newItem: StudentListItem = {
      id: `item_${now}_m_${Math.random().toString(36).slice(2, 5)}`,
      studentName: name.slice(0, 120),
      roll:
        parsedRoll !== undefined && !isNaN(parsedRoll) ? parsedRoll : undefined,
      classId: manualClassId || undefined,
      className: clsName,
      categoryId: targetCategoryId || undefined,
      isDone: false,
      itemStatus: defaultInitialStatus,
      note: manualNote.trim().slice(0, 240) || undefined,
      addedAt: now,
    };

    setSaving(true);
    try {
      await onAddItems([newItem]);
      setManualName("");
      setManualRoll("");
      setManualNote("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === "undefined") return null;

  const hasSessionsForCurrentView =
    activeClassFilter === "all"
      ? roundSummaryOptions.length > 0
      : sessionsForActiveClass.length > 0;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          {/* Modal / Bottom Sheet */}
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#111C2E] rounded-t-[28px] sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-5 pt-3 sm:pt-5 pb-3.5 border-b border-slate-100 dark:border-slate-800 space-y-3">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                    তালিকায় ছাত্র যোগ করুন
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {list.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="বন্ধ করুন"
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Target Category Picker (if list has categories) */}
              {list.categories.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11.5px] font-bold text-slate-500 dark:text-slate-400">
                    কোন ক্যাটাগরি / দলে যুক্ত করবেন?
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                    {list.categories.map((cat, idx) => {
                      const cStyle = getCategoryColorStyle(cat.color, idx);
                      const active = targetCategoryId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setTargetCategoryId(cat.id)}
                          className={clsx(
                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]",
                            active ? cStyle.tabActive : cStyle.tabInactive
                          )}
                        >
                          <span
                            className={clsx(
                              "w-2 h-2 rounded-full",
                              active ? "bg-white" : cStyle.dot
                            )}
                          />
                          <span>{cat.name}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setTargetCategoryId("")}
                      className={clsx(
                        "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]",
                        targetCategoryId === ""
                          ? "bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-transparent"
                          : "bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                      )}
                    >
                      ক্যাটাগরি ছাড়া
                    </button>
                  </div>
                </div>
              )}

              {/* Mode Switch: From Students List vs Manual Entry */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode("existing")}
                  className={clsx(
                    "h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                    mode === "existing"
                      ? "bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-teal-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  )}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>তালিকা থেকে বাছাই</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("manual")}
                  className={clsx(
                    "h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                    mode === "manual"
                      ? "bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-teal-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  )}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>নিজে নাম লিখুন</span>
                </button>
              </div>
            </div>

            {mode === "existing" ? (
              <>
                {/* Filter & Search Bar */}
                <div className="shrink-0 px-5 py-3 border-b border-slate-100 dark:border-slate-800/80 space-y-2.5 bg-slate-50/50 dark:bg-slate-900/30">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="নাম, রোল বা জামাত দিয়ে খুঁজুন..."
                        className="w-full h-[42px] pl-9 pr-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-[#0F5C7A] dark:focus:border-teal-400 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAbsentFilter}
                      className={clsx(
                        "h-[42px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer",
                        showAbsentFilter
                          ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                          : "bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      )}
                    >
                      {loadingAbsent ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserX className="w-3.5 h-3.5" />
                      )}
                      <span>অনুপস্থিত আনুন</span>
                    </button>
                  </div>

                  {/* Date & Session / Round Picker Panel when Absent Mode is Active */}
                  {showAbsentFilter && (
                    <div className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 p-2.5 sm:p-3 space-y-2">
                      {/* Date Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide flex-1 min-w-0">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 shrink-0 mr-0.5">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>তারিখ:</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => loadAbsentForDate(todayEnGB)}
                            className={clsx(
                              "px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                              absentDateEnGB === todayEnGB
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200/80 dark:border-slate-700 hover:border-rose-400"
                            )}
                          >
                            আজ
                          </button>
                          <button
                            type="button"
                            onClick={() => loadAbsentForDate(yesterdayEnGB)}
                            className={clsx(
                              "px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                              absentDateEnGB === yesterdayEnGB
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200/80 dark:border-slate-700 hover:border-rose-400"
                            )}
                          >
                            গতকাল
                          </button>
                          {extraRecentDates.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => loadAbsentForDate(d)}
                              className={clsx(
                                "px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums",
                                absentDateEnGB === d
                                  ? "bg-rose-600 text-white border-rose-600"
                                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200/80 dark:border-slate-700 hover:border-rose-400"
                              )}
                            >
                              {formatShortDateBn(d)}
                            </button>
                          ))}
                        </div>

                        {/* Custom Calendar Date Picker */}
                        <input
                          type="date"
                          aria-label="তারিখ নির্বাচন করুন"
                          value={enGBToInputDate(absentDateEnGB)}
                          max={enGBToInputDate(todayEnGB)}
                          onChange={(e) => {
                            if (e.target.value) {
                              loadAbsentForDate(inputDateToEnGB(e.target.value));
                            }
                          }}
                          className="h-[30px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-700 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-rose-500 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* Session / Round Row */}
                      {!loadingAbsent && hasSessionsForCurrentView && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide pt-0.5 border-t border-rose-200/60 dark:border-rose-900/40">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 shrink-0 mr-0.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>বার:</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setAbsentSessionFilter("all")}
                            className={clsx(
                              "px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums",
                              absentSessionFilter === "all"
                                ? "bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 border-transparent"
                                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200/70 dark:border-slate-700 hover:border-slate-400"
                            )}
                          >
                            সব বার ({toBengaliNumber(totalAbsentCountForClass)})
                          </button>

                          {activeClassFilter === "all"
                            ? roundSummaryOptions.map((opt) => {
                                const filterKey = `order:${opt.order}`;
                                const isActive =
                                  absentSessionFilter === filterKey;
                                return (
                                  <button
                                    key={filterKey}
                                    type="button"
                                    onClick={() =>
                                      setAbsentSessionFilter(filterKey)
                                    }
                                    className={clsx(
                                      "px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums",
                                      isActive
                                        ? "bg-rose-600 text-white border-rose-600"
                                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200/70 dark:border-slate-700 hover:border-rose-400"
                                    )}
                                  >
                                    {getBengaliOrdinalSession(opt.order)} (
                                    {toBengaliNumber(opt.count)})
                                  </button>
                                );
                              })
                            : sessionsForActiveClass.map((sec) => {
                                const filterKey = `session:${sec.sessionId}`;
                                const isActive =
                                  absentSessionFilter === filterKey;
                                return (
                                  <button
                                    key={filterKey}
                                    type="button"
                                    onClick={() =>
                                      setAbsentSessionFilter(filterKey)
                                    }
                                    className={clsx(
                                      "px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums",
                                      isActive
                                        ? "bg-rose-600 text-white border-rose-600"
                                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-rose-200/70 dark:border-slate-700 hover:border-rose-400"
                                    )}
                                  >
                                    {getBengaliOrdinalSession(sec.sessionOrder)}
                                    {sec.timeLabel ? ` · ${sec.timeLabel}` : ""}{" "}
                                    ({toBengaliNumber(sec.absentStudents.length)})
                                  </button>
                                );
                              })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Horizontal Class Filter Buttons */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                    <button
                      type="button"
                      onClick={() => setActiveClassFilter("all")}
                      className={clsx(
                        "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                        activeClassFilter === "all"
                          ? "bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900"
                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      )}
                    >
                      সকল জামাত
                    </button>
                    {orderedClasses.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setActiveClassFilter(cls.id)}
                        className={clsx(
                          "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                          activeClassFilter === cls.id
                            ? "bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        )}
                      >
                        {cls.name}
                      </button>
                    ))}
                  </div>

                  {/* Selection Summary & Select All */}
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      পাওয়া গেছে {toBengaliNumber(candidateStudents.length)} জন ·
                      নির্বাচিত{" "}
                      <strong className="text-[#0F5C7A] dark:text-teal-300">
                        {toBengaliNumber(selectedStudentIds.size)}
                      </strong>{" "}
                      জন
                    </span>
                    <div className="flex items-center gap-3">
                      {selectableVisible.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSelectAllVisible}
                          className="font-bold text-[#0F5C7A] dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          সব নির্বাচন ({toBengaliNumber(selectableVisible.length)})
                        </button>
                      )}
                      {selectedStudentIds.size > 0 && (
                        <button
                          type="button"
                          onClick={handleClearSelection}
                          className="font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          মুছুন
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Scrollable Student Rows */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 min-h-[200px]">
                  {showAbsentFilter && loadingAbsent ? (
                    <div className="py-12 px-6 flex flex-col items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <Loader2 className="w-5 h-5 animate-spin text-rose-500" />
                      <span>অনুপস্থিত ছাত্রদের তথ্য লোড হচ্ছে...</span>
                    </div>
                  ) : (
                    <>
                      {candidateStudents.map((st) => {
                        const alreadyStatus = existingStudentMap.get(st.studentId);
                        const isSelected = selectedStudentIds.has(st.studentId);
                        const absentSessionNote = showAbsentFilter
                          ? absentSessionFilter === "all" &&
                            (st.absentCountOnDate || 1) > 1
                            ? `${toBengaliNumber(st.absentCountOnDate || 1)} বারে অনুপস্থিত`
                            : st.sessionOrder
                              ? `${getBengaliOrdinalSession(st.sessionOrder)}${
                                  st.sessionTimeLabel
                                    ? ` · ${st.sessionTimeLabel}`
                                    : ""
                                }`
                              : ""
                          : "";

                        return (
                          <button
                            key={st.studentId}
                            type="button"
                            disabled={Boolean(alreadyStatus)}
                            onClick={() => toggleStudent(st.studentId)}
                            className={clsx(
                              "w-full flex items-center justify-between gap-3 px-5 py-3 min-h-[56px] text-left transition-colors",
                              alreadyStatus
                                ? "opacity-55 bg-slate-50/60 dark:bg-slate-900/30 cursor-not-allowed"
                                : isSelected
                                  ? "bg-[#0F5C7A]/8 dark:bg-teal-500/12 cursor-pointer"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={clsx(
                                  "w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors",
                                  alreadyStatus
                                    ? "bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-500"
                                    : isSelected
                                      ? "bg-[#0F5C7A] border-[#0F5C7A] text-white"
                                      : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                                )}
                              >
                                {(isSelected || alreadyStatus) && (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                                  {st.studentName}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                  {st.className}
                                  {st.roll !== undefined
                                    ? ` · রোল ${toBengaliNumber(st.roll)}`
                                    : ""}
                                  {absentSessionNote ? (
                                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                      {` · ${absentSessionNote}`}
                                    </span>
                                  ) : null}
                                </p>
                              </div>
                            </div>

                            {alreadyStatus && (
                              <span className="text-[11.5px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                                {alreadyStatus}
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {candidateStudents.length === 0 && (
                        <div className="py-12 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
                          {showAbsentFilter
                            ? currentAbsentResult &&
                              currentAbsentResult.sessions.length === 0
                              ? `${formatListDateBn(absentDateEnGB)} তারিখে কোনো হাজিরা রেকর্ড পাওয়া যায়নি।`
                              : `${formatListDateBn(absentDateEnGB)} তারিখের নির্বাচিত সেশনে কোনো অনুপস্থিত শিক্ষার্থী পাওয়া যায়নি।`
                            : "এই ফিল্টারে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।"}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Sticky Footer with Optional Batch Note + Submit */}
                <div
                  className="shrink-0 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 space-y-2.5"
                  style={{
                    paddingBottom: "max(env(safe-area-inset-bottom), 14px)",
                  }}
                >
                  {defaultInitialStatus === "absent" && (
                    <p className="text-[11.5px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                      <UserX className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        বিচারের তালিকায় যুক্ত করা ছাত্রদের স্ট্যাটাস বাই ডিফল্ট
                        &quot;অনুপস্থিত&quot; হিসেবে থাকবে।
                      </span>
                    </p>
                  )}
                  {selectedStudentIds.size > 0 && (
                    <div className="relative">
                      <StickyNote className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        maxLength={240}
                        value={batchNote}
                        onChange={(e) => setBatchNote(e.target.value)}
                        placeholder="সবার জন্য ঐচ্ছিক নোট (যেমন: দলনেতা, সূরা বাকি...)"
                        className="w-full h-[40px] pl-9 pr-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-[#0F5C7A]"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={onClose}
                      className="h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold cursor-pointer"
                    >
                      বন্ধ করুন
                    </button>
                    <button
                      type="button"
                      disabled={selectedStudentIds.size === 0 || saving}
                      onClick={handleConfirmAddExisting}
                      className="flex-1 sm:flex-initial h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white text-sm font-bold shadow-sm hover:opacity-95 disabled:opacity-45 transition-all cursor-pointer whitespace-nowrap tabular-nums"
                    >
                      {saving
                        ? "যুক্ত হচ্ছে..."
                        : `নির্বাচিত (${toBengaliNumber(selectedStudentIds.size)} জন) যোগ করুন`}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Manual Quick-Add Form */
              <form
                onSubmit={handleConfirmManualAdd}
                className="flex-1 overflow-y-auto px-5 py-5 space-y-4"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  কোনো ছাত্র সিস্টেমে না থাকলে বা অস্থায়ী কাউকে যুক্ত করতে চাইলে
                  এখান থেকে সরাসরি নাম লিখে যোগ করুন।
                </p>

                {defaultInitialStatus === "absent" && (
                  <p className="text-[11.5px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 bg-rose-50/80 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50 rounded-xl px-3 py-2">
                    <UserX className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      এই তালিকায় যুক্ত করা ছাত্রের স্ট্যাটাস বাই ডিফল্ট
                      &quot;অনুপস্থিত&quot; থাকবে।
                    </span>
                  </p>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    ছাত্রের নাম <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="ছাত্রের পূর্ণ নাম লিখুন"
                    className="w-full h-[46px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-[#0F5C7A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      রোল (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={manualRoll}
                      onChange={(e) => setManualRoll(e.target.value)}
                      placeholder="যেমন: ১২"
                      className="w-full h-[46px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#0F5C7A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      জামাত (ঐচ্ছিক)
                    </label>
                    <select
                      value={manualClassId}
                      onChange={(e) => setManualClassId(e.target.value)}
                      className="w-full h-[46px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#0F5C7A]"
                    >
                      <option value="">নির্বাচন করুন</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    নোট / মন্তব্য (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="যেমন: দলনেতা, আগামীকাল পড়া শোনাবে..."
                    className="w-full h-[46px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#0F5C7A]"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={!manualName.trim() || saving}
                    className="h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white text-sm font-bold shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
                  >
                    {saving ? "যুক্ত হচ্ছে..." : "তালিকায় যোগ করুন"}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  ListChecks,
  Sparkles,
  BookOpenCheck,
  UserX,
  CalendarHeart,
  Copy,
  Files,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Pencil,
  ArrowRight,
  Users,
  ClipboardCheck,
  AlertTriangle,
} from "lucide-react";
import clsx from "clsx";
import toast from "react-hot-toast";
import { useAuth } from "../hooks/useAuth";
import { useClasses } from "../hooks/useClasses";
import { useStudentLists } from "../hooks/useStudentLists";
import { StudentList, StudentListType } from "../types";
import { toBengaliNumber } from "../utils/dateFormatter";
import {
  STUDENT_LIST_TEMPLATES,
  STUDENT_LIST_TYPE_META,
  StudentListTemplate,
  formatListDateBn,
  formatStudentListAsText,
  getCategoryColorStyle,
  getListStatusSummary,
  getListTitleTheme,
  getScopeDisplayLabel,
  isItemChecked,
} from "../utils/studentListsUtils";
import { ClassSelect } from "../components/ClassSelect";
import { CreateEditListModal } from "../components/student-lists/CreateEditListModal";

const LIST_TYPE_ICONS: Record<StudentListType, React.ElementType> = {
  cleaning: Sparkles,
  study: BookOpenCheck,
  discipline: UserX,
  event: CalendarHeart,
  general: ListChecks,
};

const StudentLists: React.FC = () => {
  const { user, orgId, orgName, role } = useAuth();
  const navigate = useNavigate();
  const { classes } = useClasses(orgId, user, role);
  const {
    lists,
    loading,
    createList,
    updateListMeta,
    toggleListStatus,
    duplicateList,
    deleteList,
  } = useStudentLists(orgId, user);

  const [statusFilter, setStatusFilter] = useState<"active" | "completed" | "all">("active");
  const [classFilter, setClassFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<StudentList | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<StudentListTemplate | null>(null);
  const [confirmDeleteList, setConfirmDeleteList] = useState<StudentList | null>(null);

  const canCreateOrEdit = role === "admin" || role === "super_admin" || role === "teacher" || role === "moderator";

  const canDeleteList = (list: StudentList) =>
    role === "admin" ||
    role === "super_admin" ||
    (canCreateOrEdit && list.createdByUid === user?.uid);

  // KPI metrics
  const stats = useMemo(() => {
    const activeLists = lists.filter((l) => l.status !== "completed");
    const completedLists = lists.filter((l) => l.status === "completed");
    const totalActiveStudents = activeLists.reduce(
      (sum, l) => sum + (l.items?.length || 0),
      0
    );
    const totalDoneItems = activeLists.reduce(
      (sum, l) => sum + (l.items?.filter((i) => isItemChecked(i)).length || 0),
      0
    );
    return {
      activeCount: activeLists.length,
      completedCount: completedLists.length,
      totalActiveStudents,
      totalDoneItems,
    };
  }, [lists]);

  const classFilterOptions = useMemo(() => {
    return [
      { id: "__multi__", name: "একাধিক জামাত (সম্মিলিত)" },
      ...classes.map((c) => ({ id: c.id, name: c.name })),
    ];
  }, [classes]);

  const filteredLists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lists.filter((list) => {
      if (statusFilter === "active" && list.status === "completed") return false;
      if (statusFilter === "completed" && list.status !== "completed") return false;

      if (classFilter === "__multi__") {
        if (list.scope !== "multi_class") return false;
      } else if (classFilter) {
        const hasClassInScope = (list.classIds || []).includes(classFilter);
        const hasStudentInClass = (list.items || []).some(
          (i) => i.classId === classFilter
        );
        if (!hasClassInScope && !hasStudentInClass) return false;
      }

      if (!q) return true;
      const inTitle = list.title.toLowerCase().includes(q);
      const inDesc = (list.description || "").toLowerCase().includes(q);
      const inCategories = (list.categories || []).some((c) =>
        c.name.toLowerCase().includes(q)
      );
      const inStudents = (list.items || []).some((i) =>
        i.studentName.toLowerCase().includes(q)
      );
      const inClasses = (list.classNames || []).some((cn) =>
        cn.toLowerCase().includes(q)
      );
      return inTitle || inDesc || inCategories || inStudents || inClasses;
    });
  }, [lists, statusFilter, classFilter, searchQuery]);

  const openCreateModal = (template: StudentListTemplate | null = null) => {
    setEditingList(null);
    setSelectedTemplate(template);
    setIsModalOpen(true);
  };

  const openEditModal = (list: StudentList, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTemplate(null);
    setEditingList(list);
    setIsModalOpen(true);
  };

  const handleCopyText = async (list: StudentList, e: React.MouseEvent) => {
    e.stopPropagation();
    const text = formatStudentListAsText(list, orgName);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("লিস্টটি কপি করা হয়েছে — হোয়াটসঅ্যাপে পেস্ট করতে পারেন!");
    } catch {
      toast.error("কপি করতে ব্যর্থ হয়েছে।");
    }
  };

  const handleDuplicate = async (list: StudentList, e: React.MouseEvent) => {
    e.stopPropagation();
    const newId = await duplicateList(list);
    if (newId) {
      navigate(`/student-lists/${newId}`);
    }
  };

  const handleToggleStatus = async (list: StudentList, e: React.MouseEvent) => {
    e.stopPropagation();
    await toggleListStatus(
      list.id,
      list.status === "completed" ? "active" : "completed"
    );
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteList) return;
    await deleteList(confirmDeleteList.id);
    setConfirmDeleteList(null);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            ছাত্র লিস্ট ও দল
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            রুম পরিষ্কার, পড়া শোনা, অনুপস্থিত বিচার ও অন্যান্য কাজের জামাতভিত্তিক ও ক্যাটাগরিভিত্তিক তালিকা
          </p>
        </div>

        {canCreateOrEdit && (
          <button
            type="button"
            onClick={() => openCreateModal(null)}
            className="h-[46px] px-5 rounded-xl bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white font-bold text-sm shadow-sm hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন লিস্ট তৈরি করুন</span>
          </button>
        )}
      </div>

      {/* Compact 3-Card Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              সক্রিয় লিস্ট
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 flex items-center justify-center">
              <ListChecks className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {toBengaliNumber(stats.activeCount)}
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1.5">
              টি চলমান
            </span>
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              সক্রিয় লিস্টে মোট ছাত্র
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {toBengaliNumber(stats.totalActiveStudents)}
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1.5">
              জন · {toBengaliNumber(stats.totalDoneItems)} সম্পন্ন
            </span>
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              সম্পন্নকৃত লিস্ট
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {toBengaliNumber(stats.completedCount)}
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1.5">
              টি আর্কাইভ
            </span>
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        {/* Segmented Status Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shrink-0">
          {(
            [
              { id: "active", label: "সক্রিয়" },
              { id: "completed", label: "সম্পন্ন" },
              { id: "all", label: "সবগুলো" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={clsx(
                "flex-1 sm:flex-initial px-4 h-[38px] rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                statusFilter === tab.id
                  ? "bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-teal-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Class Filter */}
        <div className="w-full lg:w-64 shrink-0">
          <ClassSelect
            value={classFilter}
            onChange={setClassFilter}
            options={classFilterOptions}
            allOptionLabel="সকল জামাত"
            placeholder="সকল জামাত"
            size="sm"
            title="জামাত অনুযায়ী ফিল্টার"
          />
        </div>

        {/* Live Search */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="লিস্ট, ক্যাটাগরি বা ছাত্রের নাম দিয়ে খুঁজুন..."
            className="w-full h-[40px] pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-[#0F5C7A] dark:focus:border-teal-400 outline-none"
          />
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-[210px] rounded-2xl bg-white dark:bg-[#111C2E] border border-slate-200/80 dark:border-slate-800 p-5 animate-pulse space-y-4"
            >
              <div className="h-5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded-lg" />
              <div className="h-3.5 w-1/2 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800/70 rounded-full mt-8" />
            </div>
          ))}
        </div>
      ) : filteredLists.length === 0 ? (
        /* Empty State with Starter Templates */
        <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-10 text-center space-y-6">
          <div className="max-w-md mx-auto space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 flex items-center justify-center mx-auto">
              <ListChecks className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lists.length === 0
                ? "এখনো কোনো ছাত্র লিস্ট তৈরি করা হয়নি"
                : "এই ফিল্টারে কোনো লিস্ট পাওয়া যায়নি"}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lists.length === 0
                ? "রুম পরিষ্কারের দল, পড়া না পারা ছাত্র বা বিচারের তালিকা তৈরি করে সহজেই পরিচালনা করুন।"
                : "অন্য স্ট্যাটাস বা জামাত নির্বাচন করে দেখুন অথবা নতুন লিস্ট তৈরি করুন।"}
            </p>
          </div>

          {canCreateOrEdit && lists.length === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left">
              {STUDENT_LIST_TEMPLATES.slice(0, 3).map((tpl) => {
                const meta = STUDENT_LIST_TYPE_META[tpl.listType];
                const Icon = LIST_TYPE_ICONS[tpl.listType];
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => openCreateModal(tpl)}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-[#0F5C7A] dark:hover:border-teal-400 transition-all text-left group cursor-pointer"
                  >
                    <div
                      className={clsx(
                        "w-9 h-9 rounded-xl flex items-center justify-center mb-3",
                        meta.iconBg
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0F5C7A] dark:group-hover:text-teal-300 transition-colors">
                      {tpl.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Lists Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredLists.map((list) => {
            const titleTheme = getListTitleTheme(list.listType, list.id);
            const TypeIcon = LIST_TYPE_ICONS[list.listType] || ListChecks;
            const summary = getListStatusSummary(list.items);
            const totalItems = summary.total;
            const checkedItems = summary.checked;
            const progressPct = summary.progressPct;
            const isCompleted = list.status === "completed";

            return (
              <div
                key={list.id}
                onClick={() => navigate(`/student-lists/${list.id}`)}
                className={clsx(
                  "group bg-white dark:bg-[#111C2E] rounded-2xl border transition-all duration-200 flex flex-col justify-between cursor-pointer overflow-hidden",
                  isCompleted
                    ? "border-slate-200/70 dark:border-slate-800/70 opacity-85 hover:opacity-100"
                    : clsx(
                        "border-slate-200/90 dark:border-slate-800 hover:shadow-md",
                        titleTheme.hoverBorder
                      )
                )}
              >
                {/* Colorful Top Bar */}
                <div
                  className={clsx(
                    "h-1.5 w-full bg-gradient-to-r",
                    titleTheme.topBar
                  )}
                />

                <div className="p-5 space-y-3.5 flex-1">
                  {/* Top Row: Icon + Colorful Title + Metadata */}
                  <div className="flex items-start gap-3">
                    <div
                      className={clsx(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                        titleTheme.iconBg
                      )}
                    >
                      <TypeIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        className={clsx(
                          "text-[16px] font-extrabold leading-snug line-clamp-2 transition-colors",
                          titleTheme.titleText
                        )}
                      >
                        {list.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                        <span>{getScopeDisplayLabel(list)}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatListDateBn(list.date)}
                        </span>
                        {isCompleted && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              সম্পন্ন
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Description if present */}
                  {list.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {list.description}
                    </p>
                  )}

                  {/* Categories Clean Colorful Inline Summary */}
                  {list.categories.length > 0 && (
                    <div className="text-xs leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-slate-400 dark:text-slate-500 font-medium">
                        ক্যাটাগরি:
                      </span>
                      {list.categories.slice(0, 4).map((cat, idx) => {
                        const count = list.items.filter(
                          (i) => i.categoryId === cat.id
                        ).length;
                        const cStyle = getCategoryColorStyle(cat.color, idx);
                        return (
                          <React.Fragment key={cat.id}>
                            {idx > 0 && (
                              <span
                                className="text-slate-300 dark:text-slate-600"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                            )}
                            <span
                              className={clsx(
                                "font-bold tabular-nums",
                                cStyle.text
                              )}
                            >
                              {cat.name} ({toBengaliNumber(count)})
                            </span>
                          </React.Fragment>
                        );
                      })}
                      {list.categories.length > 4 && (
                        <span className="text-slate-400 font-semibold">
                          +{toBengaliNumber(list.categories.length - 4)}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Progress Indicator */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs tabular-nums">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        মোট {toBengaliNumber(totalItems)} জন ছাত্র
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                        {summary.done > 0 && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            সম্পন্ন {toBengaliNumber(summary.done)}
                          </span>
                        )}
                        {summary.present > 0 && (
                          <span className="text-sky-600 dark:text-sky-400 font-semibold">
                            উপস্থিত {toBengaliNumber(summary.present)}
                          </span>
                        )}
                        {summary.absent > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            অনুপস্থিত {toBengaliNumber(summary.absent)}
                          </span>
                        )}
                        {summary.done === 0 &&
                          summary.present === 0 &&
                          summary.absent === 0 && (
                            <span>
                              চিহ্নিত {toBengaliNumber(checkedItems)}/
                              {toBengaliNumber(totalItems)}
                            </span>
                          )}
                        <span>({toBengaliNumber(progressPct)}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={clsx(
                          "h-full rounded-full transition-all duration-300 bg-gradient-to-r",
                          progressPct === 100 && totalItems > 0
                            ? "from-emerald-500 to-teal-500"
                            : titleTheme.progressBar
                        )}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => handleCopyText(list, e)}
                      title="হোয়াটসঅ্যাপ / টেক্সট কপি করুন"
                      aria-label="কপি করুন"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0F5C7A] dark:text-slate-400 dark:hover:text-teal-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    {canCreateOrEdit && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => handleDuplicate(list, e)}
                          title="লিস্ট কপি করে নতুন তৈরি করুন"
                          aria-label="ডুপ্লিকেট করুন"
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0F5C7A] dark:text-slate-400 dark:hover:text-teal-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Files className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(list, e)}
                          title="সম্পাদনা করুন"
                          aria-label="সম্পাদনা করুন"
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0F5C7A] dark:text-slate-400 dark:hover:text-teal-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleToggleStatus(list, e)}
                          title={
                            isCompleted
                              ? "পুনরায় সক্রিয় করুন"
                              : "সম্পন্ন হিসেবে চিহ্নিত করুন"
                          }
                          aria-label={isCompleted ? "সক্রিয় করুন" : "সম্পন্ন করুন"}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          {isCompleted ? (
                            <RotateCcw className="w-4 h-4" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                        </button>
                      </>
                    )}
                    {canDeleteList(list) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteList(list);
                        }}
                        title="মুছে ফেলুন"
                        aria-label="মুছে ফেলুন"
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F5C7A] dark:text-teal-300 whitespace-nowrap">
                    <span>বিস্তারিত</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <CreateEditListModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingList(null);
          setSelectedTemplate(null);
        }}
        classes={classes}
        initialList={editingList}
        initialTemplate={selectedTemplate}
        onSubmit={async (payload) => {
          if (editingList) {
            const ok = await updateListMeta(editingList.id, payload);
            if (ok) {
              toast.success("লিস্ট আপডেট করা হয়েছে!");
              setIsModalOpen(false);
              setEditingList(null);
            }
          } else {
            const newId = await createList(payload);
            if (newId) {
              setIsModalOpen(false);
              setSelectedTemplate(null);
              navigate(`/student-lists/${newId}`);
            }
          }
        }}
      />

      {/* Delete Confirmation Modal */}
      {confirmDeleteList && (
        <div className="fixed inset-0 z-[1050] flex items-center justify-center p-4">
          <div
            onClick={() => setConfirmDeleteList(null)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-sm bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                লিস্টটি মুছে ফেলবেন?
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                "{confirmDeleteList.title}" এবং এর ভেতরের{" "}
                {toBengaliNumber(confirmDeleteList.items.length)} জন ছাত্রের তালিকা স্থায়ীভাবে মুছে যাবে।
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteList(null)}
                className="h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-[42px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold cursor-pointer"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentLists;

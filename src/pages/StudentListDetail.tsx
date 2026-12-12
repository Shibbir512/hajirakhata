import React, { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  UserPlus,
  Copy,
  Printer,
  Pencil,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Plus,
  Search,
  Check,
  StickyNote,
  X,
  FolderPlus,
  ArrowLeft,
  Users,
  AlertTriangle,
} from "lucide-react";
import clsx from "clsx";
import toast from "react-hot-toast";
import { useAuth } from "../hooks/useAuth";
import { useClasses } from "../hooks/useClasses";
import { useStudents } from "../hooks/useStudents";
import { useStudentLists } from "../hooks/useStudentLists";
import { StudentListCategory, StudentListItem } from "../types";
import { toBengaliNumber, toEnglishNumber } from "../utils/dateFormatter";
import {
  CATEGORY_COLORS,
  formatListDateBn,
  formatStudentListAsText,
  getCategoryColorStyle,
  getScopeDisplayLabel,
} from "../utils/studentListsUtils";
import { CreateEditListModal } from "../components/student-lists/CreateEditListModal";
import { AddStudentsToListModal } from "../components/student-lists/AddStudentsToListModal";

const StudentListDetail: React.FC = () => {
  const { listId } = useParams<{ listId: string }>();
  const navigate = useNavigate();
  const { user, orgId, orgName, role } = useAuth();
  const { classes } = useClasses(orgId, user, role);
  const { students } = useStudents(orgId, user, role);
  const {
    lists,
    loading,
    updateListMeta,
    updateListItems,
    toggleListStatus,
    deleteList,
    fetchTodayAbsentStudents,
  } = useStudentLists(orgId, user);

  const list = useMemo(
    () => lists.find((l) => l.id === listId) || null,
    [lists, listId]
  );

  const canEdit =
    role === "admin" ||
    role === "super_admin" ||
    role === "teacher" ||
    role === "moderator";

  const canDelete =
    Boolean(list) &&
    (role === "admin" ||
      role === "super_admin" ||
      (canEdit && list?.createdByUid === user?.uid));

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>("all");
  const [itemStatusFilter, setItemStatusFilter] = useState<"all" | "pending" | "done">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & inline controls
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalDefaultCatId, setAddModalDefaultCatId] = useState<string | undefined>(undefined);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddingCategoryInline, setIsAddingCategoryInline] = useState(false);
  const [inlineCategoryName, setInlineCategoryName] = useState("");
  const [editingNoteItemId, setEditingNoteItemId] = useState<string | null>(null);
  const [editingNoteValue, setEditingNoteValue] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const totalCount = list?.items.length || 0;
  const doneCount = useMemo(
    () => (list?.items || []).filter((i) => i.isDone).length,
    [list?.items]
  );
  const pendingCount = totalCount - doneCount;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const validCategoryIds = useMemo(
    () => new Set((list?.categories || []).map((c) => c.id)),
    [list?.categories]
  );

  const filteredItems = useMemo(() => {
    if (!list) return [];
    const q = searchQuery.trim().toLowerCase();
    const qEng = toEnglishNumber(q);

    return list.items.filter((item) => {
      if (itemStatusFilter === "pending" && item.isDone) return false;
      if (itemStatusFilter === "done" && !item.isDone) return false;

      if (activeCategoryFilter === "__uncategorized__") {
        if (item.categoryId && validCategoryIds.has(item.categoryId)) return false;
      } else if (activeCategoryFilter !== "all") {
        if (item.categoryId !== activeCategoryFilter) return false;
      }

      if (!q) return true;
      return (
        item.studentName.toLowerCase().includes(q) ||
        (item.roll !== undefined && String(item.roll).includes(qEng)) ||
        (item.className || "").toLowerCase().includes(q) ||
        (item.note || "").toLowerCase().includes(q)
      );
    });
  }, [list, searchQuery, itemStatusFilter, activeCategoryFilter, validCategoryIds]);

  // Group filtered items into sections
  const groupedSections = useMemo(() => {
    if (!list) return [];
    if (list.categories.length === 0) {
      return [
        {
          id: "__all__",
          name: "সকল শিক্ষার্থী",
          color: "teal",
          isCategory: false,
          items: filteredItems,
          totalInCat: list.items.length,
          doneInCat: doneCount,
        },
      ];
    }

    const sections: Array<{
      id: string;
      name: string;
      color?: string;
      isCategory: boolean;
      items: StudentListItem[];
      totalInCat: number;
      doneInCat: number;
    }> = [];

    list.categories.forEach((cat) => {
      if (activeCategoryFilter !== "all" && activeCategoryFilter !== cat.id) {
        return;
      }
      const allCatItems = list.items.filter((i) => i.categoryId === cat.id);
      const visibleCatItems = filteredItems.filter((i) => i.categoryId === cat.id);
      sections.push({
        id: cat.id,
        name: cat.name,
        color: cat.color,
        isCategory: true,
        items: visibleCatItems,
        totalInCat: allCatItems.length,
        doneInCat: allCatItems.filter((i) => i.isDone).length,
      });
    });

    const allUncategorized = list.items.filter(
      (i) => !i.categoryId || !validCategoryIds.has(i.categoryId)
    );
    const visibleUncategorized = filteredItems.filter(
      (i) => !i.categoryId || !validCategoryIds.has(i.categoryId)
    );
    if (
      allUncategorized.length > 0 &&
      (activeCategoryFilter === "all" || activeCategoryFilter === "__uncategorized__")
    ) {
      sections.push({
        id: "__uncategorized__",
        name: "ক্যাটাগরি ছাড়া / অন্যান্য",
        color: "amber",
        isCategory: false,
        items: visibleUncategorized,
        totalInCat: allUncategorized.length,
        doneInCat: allUncategorized.filter((i) => i.isDone).length,
      });
    }

    return sections;
  }, [list, filteredItems, activeCategoryFilter, validCategoryIds, doneCount]);

  // Actions
  const handleToggleItemDone = async (itemId: string) => {
    if (!list || !canEdit) return;
    const nextItems = list.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            isDone: !item.isDone,
            doneAt: !item.isDone ? Date.now() : undefined,
          }
        : item
    );
    await updateListItems(list.id, nextItems);
  };

  const handleSaveItemNote = async (itemId: string) => {
    if (!list || !canEdit) return;
    const trimmed = editingNoteValue.trim().slice(0, 240);
    const nextItems = list.items.map((item) =>
      item.id === itemId ? { ...item, note: trimmed || undefined } : item
    );
    await updateListItems(list.id, nextItems);
    setEditingNoteItemId(null);
    setEditingNoteValue("");
  };

  const handleMoveItemCategory = async (itemId: string, nextCategoryId: string) => {
    if (!list || !canEdit) return;
    const nextItems = list.items.map((item) =>
      item.id === itemId
        ? { ...item, categoryId: nextCategoryId || undefined }
        : item
    );
    await updateListItems(list.id, nextItems);
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!list || !canEdit) return;
    const nextItems = list.items.filter((item) => item.id !== itemId);
    const ok = await updateListItems(list.id, nextItems);
    if (ok) {
      toast.success("তালিকা থেকে সরানো হয়েছে।");
    }
  };

  const handleAddInlineCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!list || !canEdit) return;
    const name = inlineCategoryName.trim().slice(0, 80);
    if (!name) return;
    if (list.categories.length >= 30) {
      toast.error("সর্বোচ্চ ৩০টি ক্যাটাগরি যোগ করা যাবে।");
      return;
    }

    const nextColor =
      CATEGORY_COLORS[list.categories.length % CATEGORY_COLORS.length].key;
    const newCat: StudentListCategory = {
      id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      color: nextColor,
    };

    const ok = await updateListMeta(list.id, {
      categories: [...list.categories, newCat],
    });
    if (ok) {
      toast.success(`"${name}" ক্যাটাগরি যোগ করা হয়েছে!`);
      setInlineCategoryName("");
      setIsAddingCategoryInline(false);
    }
  };

  const handleDeleteCategory = async (cat: StudentListCategory) => {
    if (!list || !canEdit) return;
    const nextCats = list.categories.filter((c) => c.id !== cat.id);
    const nextItems = list.items.map((item) =>
      item.categoryId === cat.id ? { ...item, categoryId: undefined } : item
    );
    const ok = await updateListItems(list.id, nextItems, {
      categories: nextCats,
    });
    if (ok) {
      if (activeCategoryFilter === cat.id) setActiveCategoryFilter("all");
      toast.success(`"${cat.name}" ক্যাটাগরি মুছে ফেলা হয়েছে।`);
    }
  };

  const handleCopyFormatted = async () => {
    if (!list) return;
    try {
      await navigator.clipboard.writeText(formatStudentListAsText(list, orgName));
      toast.success("তালিকা কপি করা হয়েছে — হোয়াটসঅ্যাপ বা মেসেজে শেয়ার করুন!");
    } catch {
      toast.error("কপি করতে ব্যর্থ হয়েছে।");
    }
  };

  const handleDeleteCurrentList = async () => {
    if (!list) return;
    const ok = await deleteList(list.id);
    if (ok) {
      navigate("/student-lists", { replace: true });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="h-64 rounded-2xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!list) {
    return (
      <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          লিস্টটি পাওয়া যায়নি
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          সম্ভবত লিস্টটি মুছে ফেলা হয়েছে অথবা লিংকটি সঠিক নয়।
        </p>
        <button
          type="button"
          onClick={() => navigate("/student-lists")}
          className="h-[44px] px-5 rounded-xl bg-[#0F5C7A] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>সকল লিস্টে ফিরে যান</span>
        </button>
      </div>
    );
  }

  const isCompleted = list.status === "completed";

  return (
    <div className="space-y-5 pb-10">
      {/* OFFICIAL PRINT VIEW (Visible only on Print) */}
      <div className="hidden print:block text-black space-y-5">
        <div className="text-center border-b-2 border-black pb-3">
          <h1 className="text-xl font-bold">{orgName || "প্রতিষ্ঠান"}</h1>
          <h2 className="text-lg font-bold mt-1">{list.title}</h2>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs mt-1.5">
            <span>
              <strong>তারিখ:</strong> {formatListDateBn(list.date)}
            </span>
            <span>
              <strong>জামাত:</strong> {getScopeDisplayLabel(list)}
            </span>
            <span>
              <strong>মোট ছাত্র:</strong> {toBengaliNumber(totalCount)} জন
            </span>
            <span>
              <strong>সম্পন্ন:</strong> {toBengaliNumber(doneCount)} জন
            </span>
          </div>
          {list.description && (
            <p className="text-xs mt-1">{list.description}</p>
          )}
        </div>

        {(list.categories.length > 0
          ? [
              ...list.categories.map((cat) => ({
                id: cat.id,
                title: cat.name,
                items: list.items.filter((i) => i.categoryId === cat.id),
              })),
              ...(list.items.some(
                (i) => !i.categoryId || !validCategoryIds.has(i.categoryId)
              )
                ? [
                    {
                      id: "__uncat__",
                      title: "অন্যান্য",
                      items: list.items.filter(
                        (i) =>
                          !i.categoryId || !validCategoryIds.has(i.categoryId)
                      ),
                    },
                  ]
                : []),
            ]
          : [{ id: "__all__", title: "", items: list.items }]
        ).map((sec) => (
          <div key={sec.id} className="space-y-1.5 break-inside-avoid">
            {sec.title && (
              <h3 className="text-sm font-bold border-b border-black/40 pb-1">
                {sec.title} ({toBengaliNumber(sec.items.length)} জন)
              </h3>
            )}
            <table className="w-full border-collapse border border-black text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-black px-2 py-1.5 text-center w-10">
                    ক্রমিক
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center w-14">
                    রোল
                  </th>
                  <th className="border border-black px-2 py-1.5 text-left">
                    শিক্ষার্থীর নাম
                  </th>
                  {list.scope === "multi_class" && (
                    <th className="border border-black px-2 py-1.5 text-left w-28">
                      জামাত
                    </th>
                  )}
                  <th className="border border-black px-2 py-1.5 text-left">
                    মন্তব্য / নোট
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center w-20">
                    অবস্থা
                  </th>
                </tr>
              </thead>
              <tbody>
                {sec.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="border border-black px-2 py-1.5 text-center tabular-nums">
                      {toBengaliNumber(idx + 1)}
                    </td>
                    <td className="border border-black px-2 py-1.5 text-center tabular-nums">
                      {item.roll !== undefined
                        ? toBengaliNumber(item.roll)
                        : "—"}
                    </td>
                    <td className="border border-black px-2 py-1.5 font-semibold">
                      {item.studentName}
                    </td>
                    {list.scope === "multi_class" && (
                      <td className="border border-black px-2 py-1.5">
                        {item.className || "—"}
                      </td>
                    )}
                    <td className="border border-black px-2 py-1.5">
                      {item.note || ""}
                    </td>
                    <td className="border border-black px-2 py-1.5 text-center">
                      {item.isDone ? "✓ সম্পন্ন" : "☐ বাকি"}
                    </td>
                  </tr>
                ))}
                {sec.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={list.scope === "multi_class" ? 6 : 5}
                      className="border border-black px-2 py-3 text-center text-slate-500"
                    >
                      কোনো শিক্ষার্থী যুক্ত নেই
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* INTERACTIVE SCREEN VIEW */}
      <div className="print:hidden space-y-5">
        {/* Top Summary & Action Card */}
        <div className="bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                {list.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                <span>{getScopeDisplayLabel(list)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatListDateBn(list.date)}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={clsx(
                    "font-semibold",
                    isCompleted
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-[#0F5C7A] dark:text-teal-300"
                  )}
                >
                  {isCompleted ? "সম্পন্ন লিস্ট" : "সক্রিয় লিস্ট"}
                </span>
              </div>
              {list.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 pt-1 leading-relaxed">
                  {list.description}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setAddModalDefaultCatId(
                      activeCategoryFilter !== "all" &&
                        activeCategoryFilter !== "__uncategorized__"
                        ? activeCategoryFilter
                        : list.categories[0]?.id
                    );
                    setIsAddModalOpen(true);
                  }}
                  className="h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white text-sm font-bold shadow-sm hover:opacity-95 transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ছাত্র যোগ করুন</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyFormatted}
                className="h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-4 h-4" />
                <span>কপি</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>প্রিন্ট</span>
              </button>

              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    title="লিস্ট সম্পাদনা করুন"
                    aria-label="সম্পাদনা করুন"
                    className="w-[44px] h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-[#0F5C7A] dark:hover:text-teal-300 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleListStatus(
                        list.id,
                        isCompleted ? "active" : "completed"
                      )
                    }
                    title={
                      isCompleted
                        ? "পুনরায় সক্রিয় করুন"
                        : "সম্পন্ন হিসেবে চিহ্নিত করুন"
                    }
                    aria-label={isCompleted ? "সক্রিয় করুন" : "সম্পন্ন করুন"}
                    className={clsx(
                      "w-[44px] h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer",
                      isCompleted
                        ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                    )}
                  >
                    {isCompleted ? (
                      <RotateCcw className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                  </button>
                </>
              )}

              {canDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  title="লিস্ট মুছে ফেলুন"
                  aria-label="মুছে ফেলুন"
                  className="w-[44px] h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                মোট {toBengaliNumber(totalCount)} জন · সম্পন্ন{" "}
                <span className="text-emerald-600 dark:text-emerald-400">
                  {toBengaliNumber(doneCount)}
                </span>{" "}
                · বাকি{" "}
                <span className="text-amber-600 dark:text-amber-400">
                  {toBengaliNumber(pendingCount)}
                </span>
              </span>
              <span className="font-extrabold text-[#0F5C7A] dark:text-teal-300">
                {toBengaliNumber(progressPct)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={clsx(
                  "h-full rounded-full transition-all duration-300",
                  progressPct === 100 && totalCount > 0
                    ? "bg-emerald-500"
                    : "bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6]"
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Category Tabs + Search + Item Status Filter */}
        <div className="bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 space-y-3">
          {/* Categories Interactive Filter Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
            <button
              type="button"
              onClick={() => setActiveCategoryFilter("all")}
              className={clsx(
                "px-3.5 h-[38px] rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums",
                activeCategoryFilter === "all"
                  ? "bg-[#0F5C7A] text-white border-[#0F5C7A]"
                  : "bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              )}
            >
              সব ({toBengaliNumber(totalCount)})
            </button>

            {list.categories.map((cat) => {
              const count = list.items.filter((i) => i.categoryId === cat.id).length;
              const cStyle = getCategoryColorStyle(cat.color);
              const active = activeCategoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryFilter(cat.id)}
                  className={clsx(
                    "inline-flex items-center gap-1.5 px-3.5 h-[38px] rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums",
                    active
                      ? "bg-[#0F5C7A] text-white border-[#0F5C7A]"
                      : "bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  <span
                    className={clsx(
                      "w-2 h-2 rounded-full",
                      active ? "bg-white" : cStyle.dot
                    )}
                  />
                  <span>
                    {cat.name} ({toBengaliNumber(count)})
                  </span>
                </button>
              );
            })}

            {canEdit && !isAddingCategoryInline && (
              <button
                type="button"
                onClick={() => setIsAddingCategoryInline(true)}
                className="inline-flex items-center gap-1 px-3 h-[38px] rounded-xl text-xs font-bold border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0F5C7A] hover:text-[#0F5C7A] dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>নতুন ক্যাটাগরি</span>
              </button>
            )}
          </div>

          {/* Inline Add Category Input */}
          {isAddingCategoryInline && (
            <form
              onSubmit={handleAddInlineCategory}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                autoFocus
                maxLength={80}
                value={inlineCategoryName}
                onChange={(e) => setInlineCategoryName(e.target.value)}
                placeholder="ক্যাটাগরি বা দলের নাম লিখুন (যেমন: ফ্যান পরিষ্কার)..."
                className="flex-1 h-[40px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-[#0F5C7A] dark:border-teal-400 text-sm text-slate-800 dark:text-slate-100 outline-none"
              />
              <button
                type="submit"
                disabled={!inlineCategoryName.trim()}
                className="h-[40px] px-4 rounded-xl bg-[#0F5C7A] text-white text-xs font-bold disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                যোগ করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingCategoryInline(false);
                  setInlineCategoryName("");
                }}
                className="w-[40px] h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Search + Status Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="এই তালিকার ছাত্র খুঁজুন (নাম, রোল বা নোট)..."
                className="w-full h-[40px] pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-[#0F5C7A] dark:focus:border-teal-400 outline-none"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shrink-0">
              {(
                [
                  { id: "all", label: `সব (${toBengaliNumber(totalCount)})` },
                  { id: "pending", label: `বাকি (${toBengaliNumber(pendingCount)})` },
                  { id: "done", label: `সম্পন্ন (${toBengaliNumber(doneCount)})` },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setItemStatusFilter(st.id)}
                  className={clsx(
                    "flex-1 sm:flex-initial px-3 h-[34px] rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap tabular-nums",
                    itemStatusFilter === st.id
                      ? "bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-teal-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  )}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Grouped Student Sections */}
        {list.items.length === 0 && list.categories.length === 0 ? (
          <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 flex items-center justify-center mx-auto">
              <Users className="w-7 h-7" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                এই তালিকায় এখনো কোনো ছাত্র যুক্ত করা হয়নি
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                নিচের বাটনে ক্লিক করে এক বা একাধিক জামাত থেকে ছাত্র নির্বাচন করুন অথবা সরাসরি নাম লিখে যোগ করুন।
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setAddModalDefaultCatId(undefined);
                  setIsAddModalOpen(true);
                }}
                className="h-[46px] px-6 rounded-xl bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>ছাত্র যোগ করুন</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedSections.map((section) => {
              const colorStyle = getCategoryColorStyle(section.color);
              return (
                <div
                  key={section.id}
                  className="bg-white dark:bg-[#111C2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden"
                >
                  {/* Section Header */}
                  <div className="px-4 sm:px-5 py-3.5 bg-slate-50/75 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {section.isCategory && (
                        <span
                          className={clsx(
                            "w-2.5 h-2.5 rounded-full shrink-0",
                            colorStyle.dot
                          )}
                        />
                      )}
                      <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white truncate">
                        {section.name}
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        · {toBengaliNumber(section.doneInCat)}/
                        {toBengaliNumber(section.totalInCat)} সম্পন্ন
                      </span>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setAddModalDefaultCatId(
                              section.isCategory ? section.id : undefined
                            );
                            setIsAddModalOpen(true);
                          }}
                          className="h-[34px] px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0F5C7A] dark:text-teal-300 hover:border-[#0F5C7A] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>ছাত্র</span>
                        </button>
                        {section.isCategory && (
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteCategory({
                                id: section.id,
                                name: section.name,
                                color: section.color,
                              })
                            }
                            title="ক্যাটাগরি মুছুন"
                            aria-label="ক্যাটাগরি মুছুন"
                            className="w-[34px] h-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Student Rows */}
                  {section.items.length === 0 ? (
                    <div className="px-5 py-7 text-center text-xs sm:text-sm text-slate-400 dark:text-slate-500">
                      {section.totalInCat === 0
                        ? "এই ক্যাটাগরিতে এখনো কোনো ছাত্র যোগ করা হয়নি।"
                        : "এই ফিল্টারে কোনো ছাত্র নেই।"}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {section.items.map((item, idx) => {
                        const isEditingThisNote = editingNoteItemId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={clsx(
                              "px-4 sm:px-5 py-3 transition-colors",
                              item.isDone &&
                                "bg-emerald-50/35 dark:bg-emerald-950/10"
                            )}
                          >
                            <div className="flex items-start sm:items-center justify-between gap-3">
                              {/* Left: Checkbox + Student Info */}
                              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => handleToggleItemDone(item.id)}
                                  aria-label={
                                    item.isDone
                                      ? "অসম্পন্ন হিসেবে চিহ্নিত করুন"
                                      : "সম্পন্ন হিসেবে চিহ্নিত করুন"
                                  }
                                  className="min-w-[44px] min-h-[44px] -m-2 flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-default"
                                >
                                  <span
                                    className={clsx(
                                      "w-6 h-6 rounded-lg border flex items-center justify-center transition-all",
                                      item.isDone
                                        ? "bg-emerald-500 border-emerald-500 text-white"
                                        : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-[#0F5C7A]"
                                    )}
                                  >
                                    {item.isDone && (
                                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                                    )}
                                  </span>
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline gap-2 min-w-0">
                                    <span className="text-xs font-bold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                                      {toBengaliNumber(idx + 1)}.
                                    </span>
                                    <p
                                      className={clsx(
                                        "text-sm sm:text-[15px] font-bold truncate",
                                        item.isDone
                                          ? "line-through text-slate-400 dark:text-slate-500"
                                          : "text-slate-900 dark:text-slate-100"
                                      )}
                                    >
                                      {item.studentName}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                    {item.roll !== undefined && (
                                      <span>রোল {toBengaliNumber(item.roll)}</span>
                                    )}
                                    {item.roll !== undefined && item.className && (
                                      <span aria-hidden="true">·</span>
                                    )}
                                    {item.className && <span>{item.className}</span>}
                                    {item.note && !isEditingThisNote && (
                                      <>
                                        {(item.roll !== undefined || item.className) && (
                                          <span aria-hidden="true">·</span>
                                        )}
                                        <span className="text-[#0F5C7A] dark:text-teal-300 font-medium">
                                          {item.note}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Right: Category Switcher, Note, Remove */}
                              {canEdit && (
                                <div className="flex items-center gap-1 shrink-0">
                                  {list.categories.length > 0 && (
                                    <select
                                      value={
                                        item.categoryId &&
                                        validCategoryIds.has(item.categoryId)
                                          ? item.categoryId
                                          : ""
                                      }
                                      onChange={(e) =>
                                        handleMoveItemCategory(
                                          item.id,
                                          e.target.value
                                        )
                                      }
                                      aria-label="ক্যাটাগরি পরিবর্তন"
                                      className="h-[34px] max-w-[115px] sm:max-w-[140px] px-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#0F5C7A] cursor-pointer truncate"
                                    >
                                      <option value="">ক্যাটাগরি নেই</option>
                                      {list.categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                          {cat.name}
                                        </option>
                                      ))}
                                    </select>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditingThisNote) {
                                        setEditingNoteItemId(null);
                                      } else {
                                        setEditingNoteItemId(item.id);
                                        setEditingNoteValue(item.note || "");
                                      }
                                    }}
                                    title="নোট যোগ বা সম্পাদনা করুন"
                                    aria-label="নোট সম্পাদনা"
                                    className={clsx(
                                      "w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                                      item.note || isEditingThisNote
                                        ? "text-[#0F5C7A] dark:text-teal-300 bg-[#0F5C7A]/8 dark:bg-teal-500/15"
                                        : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    )}
                                  >
                                    <StickyNote className="w-4 h-4" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItem(item.id)}
                                    title="তালিকা থেকে সরান"
                                    aria-label="সরান"
                                    className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Inline Note Editor */}
                            {isEditingThisNote && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleSaveItemNote(item.id);
                                }}
                                className="mt-2.5 pl-9 flex items-center gap-2"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  maxLength={240}
                                  value={editingNoteValue}
                                  onChange={(e) =>
                                    setEditingNoteValue(e.target.value)
                                  }
                                  placeholder="নোট লিখুন (যেমন: দলনেতা, সূরা মুলক বাকি, আগামীকাল দেখা করবে)..."
                                  className="flex-1 h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-[#0F5C7A] dark:border-teal-400 text-xs sm:text-sm text-slate-800 dark:text-slate-100 outline-none"
                                />
                                <button
                                  type="submit"
                                  className="h-[38px] px-3.5 rounded-xl bg-[#0F5C7A] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                                >
                                  সেভ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingNoteItemId(null)}
                                  className="h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold cursor-pointer"
                                >
                                  বাতিল
                                </button>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Students Modal */}
      <AddStudentsToListModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        list={list}
        classes={classes}
        studentsByClass={students}
        defaultCategoryId={addModalDefaultCatId}
        onFetchTodayAbsent={() => fetchTodayAbsentStudents(classes, students)}
        onAddItems={async (newItems, metaUpdate) => {
          const ok = await updateListItems(
            list.id,
            [...list.items, ...newItems],
            metaUpdate
          );
          if (ok) {
            toast.success(
              `${toBengaliNumber(newItems.length)} জন ছাত্র তালিকায় যুক্ত করা হয়েছে!`
            );
          }
        }}
      />

      {/* Edit List Metadata Modal */}
      <CreateEditListModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        classes={classes}
        initialList={list}
        onSubmit={async (payload) => {
          const ok = await updateListMeta(list.id, payload);
          if (ok) {
            toast.success("লিস্ট আপডেট করা হয়েছে!");
            setIsEditModalOpen(false);
          }
        }}
      />

      {/* Delete Confirmation Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-[1050] flex items-center justify-center p-4">
          <div
            onClick={() => setConfirmDeleteOpen(false)}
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
                "{list.title}" স্থায়ীভাবে মুছে যাবে।
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleDeleteCurrentList}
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

export default StudentListDetail;

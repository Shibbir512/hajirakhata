import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Plus,
  Trash2,
  Sparkles,
  BookOpenCheck,
  UserX,
  ListChecks,
  CalendarHeart,
  Layers,
  Check,
  Calendar,
  Tag,
  FileText,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Palette,
  Users,
  Info,
} from "lucide-react";
import clsx from "clsx";
import {
  ClassData,
  StudentList,
  StudentListCategory,
  StudentListScope,
  StudentListType,
} from "../../types";
import {
  CATEGORY_COLORS,
  STUDENT_LIST_TEMPLATES,
  STUDENT_LIST_TYPE_META,
  StudentListTemplate,
  enGBToInputDate,
  getCategoryColorStyle,
  getTodayEnGB,
  inputDateToEnGB,
} from "../../utils/studentListsUtils";
import { CreateStudentListPayload } from "../../hooks/useStudentLists";
import { registerBackHandler } from "../../utils/navigation";

interface CreateEditListModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: ClassData[];
  initialList?: StudentList | null;
  initialTemplate?: StudentListTemplate | null;
  onSubmit: (payload: CreateStudentListPayload) => Promise<void>;
}

const TEMPLATE_ICONS: Record<string, React.ElementType> = {
  "room-cleaning": Sparkles,
  "lesson-followup": BookOpenCheck,
  "absent-hearing": UserX,
  "custom-blank": ListChecks,
};

const LIST_TYPE_ICONS: Record<StudentListType, React.ElementType> = {
  cleaning: Sparkles,
  study: BookOpenCheck,
  discipline: UserX,
  event: CalendarHeart,
  general: ListChecks,
};

export const CreateEditListModal: React.FC<CreateEditListModalProps> = ({
  isOpen,
  onClose,
  classes,
  initialList,
  initialTemplate,
  onSubmit,
}) => {
  const isEditing = Boolean(initialList);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [listType, setListType] = useState<StudentListType>("general");
  const [scope, setScope] = useState<StudentListScope>("single_class");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [dateInput, setDateInput] = useState(() => enGBToInputDate(getTodayEnGB()));
  const [categories, setCategories] = useState<StudentListCategory[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState("teal");
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [showCategoriesSection, setShowCategoriesSection] = useState(false);
  const [showDescriptionSection, setShowDescriptionSection] = useState(false);
  const [showTypeSection, setShowTypeSection] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync form state when modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (initialList) {
      setTitle(initialList.title || "");
      setDescription(initialList.description || "");
      setListType(initialList.listType || "general");
      setScope(initialList.scope || "single_class");
      setSelectedClassIds(initialList.classIds || []);
      setDateInput(enGBToInputDate(initialList.date || getTodayEnGB()));
      setCategories(initialList.categories || []);
      setActiveTemplateId(null);
      setShowCategoriesSection((initialList.categories || []).length > 0);
      setShowDescriptionSection(Boolean(initialList.description?.trim()));
      setShowTypeSection(false);
    } else if (initialTemplate) {
      applyTemplate(initialTemplate);
    } else {
      setTitle("");
      setDescription("");
      setListType("general");
      setScope(classes.length > 0 ? "single_class" : "multi_class");
      setSelectedClassIds(classes.length === 1 ? [classes[0].id] : []);
      setDateInput(enGBToInputDate(getTodayEnGB()));
      setCategories([]);
      setActiveTemplateId("custom-blank");
      setShowCategoriesSection(false);
      setShowDescriptionSection(false);
      setShowTypeSection(false);
    }
    setNewCategoryName("");
    setNewCategoryColor("teal");
  }, [isOpen, initialList, initialTemplate]);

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

  const applyTemplate = (tpl: StudentListTemplate) => {
    setActiveTemplateId(tpl.id);
    setTitle(tpl.defaultTitle);
    setDescription(tpl.description);
    setListType(tpl.listType);
    setScope(tpl.scope);
    setSelectedClassIds(
      tpl.scope === "single_class" && classes.length === 1 ? [classes[0].id] : []
    );
    setDateInput(enGBToInputDate(getTodayEnGB()));
    const mappedCats = tpl.categories.map((c, idx) => ({
      id: `cat_${Date.now()}_${idx}`,
      name: c.name,
      color: c.color,
    }));
    setCategories(mappedCats);
    setShowCategoriesSection(mappedCats.length > 0);
    setShowDescriptionSection(Boolean(tpl.description.trim()));
    if (tpl.id === "custom-blank") {
      setTimeout(() => titleInputRef.current?.focus(), 60);
    }
  };

  const handleClassChipClick = (classId: string) => {
    if (scope === "single_class") {
      setSelectedClassIds((prev) => (prev[0] === classId ? [] : [classId]));
      return;
    }
    setSelectedClassIds((prev) =>
      prev.includes(classId)
        ? prev.filter((id) => id !== classId)
        : [...prev, classId]
    );
  };

  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (categories.length >= 30) return;

    setCategories((prev) => [
      ...prev,
      {
        id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed.slice(0, 80),
        color: newCategoryColor,
      },
    ]);
    setNewCategoryName("");
    const currentIdx = CATEGORY_COLORS.findIndex((c) => c.key === newCategoryColor);
    const nextColor = CATEGORY_COLORS[(currentIdx + 1) % CATEGORY_COLORS.length];
    setNewCategoryColor(nextColor.key);
  };

  const handleUpdateCategoryName = (catId: string, name: string) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === catId ? { ...c, name } : c))
    );
  };

  const handleRemoveCategory = (catId: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== catId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;

    const finalClassIds =
      scope === "single_class"
        ? selectedClassIds.slice(0, 1)
        : selectedClassIds;

    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    const finalClassNames = finalClassIds
      .map((id) => classMap.get(id))
      .filter((name): name is string => Boolean(name));

    const pendingCat = newCategoryName.trim();
    const finalCategories = pendingCat
      ? [
          ...categories,
          {
            id: `cat_${Date.now()}_last`,
            name: pendingCat.slice(0, 80),
            color: newCategoryColor,
          },
        ]
      : categories;

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        listType,
        scope,
        classIds: finalClassIds,
        classNames: finalClassNames,
        date: inputDateToEnGB(dateInput),
        categories: finalCategories.filter((c) => c.name.trim().length > 0),
      });
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center sm:p-4 font-['Hind_Siliguri','Noto_Sans_Bengali',sans-serif]">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#182B35]/55 backdrop-blur-xs"
          />

          {/* Modal / Mobile Sheet */}
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-[#F5F8FA] dark:bg-[#0B1320] rounded-t-[24px] sm:rounded-2xl border border-[#E2E8EE] dark:border-slate-800 shadow-[0_20px_50px_rgba(24,43,53,0.18)] overflow-hidden"
          >
            {/* Clean, Minimal Header */}
            <div className="shrink-0 bg-white dark:bg-[#111C2E] px-5 sm:px-6 pt-3.5 sm:pt-5 pb-4 border-b border-[#E2E8EE] dark:border-slate-800">
              <div className="w-10 h-1 rounded-full bg-[#E2E8EE] dark:bg-slate-700 mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#E8F7F5] dark:bg-[#087F8C]/20 text-[#087F8C] dark:text-[#10A58A] flex items-center justify-center shrink-0 border border-[#087F8C]/15 dark:border-[#10A58A]/30">
                    <ListChecks className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[18px] sm:text-[19px] font-semibold text-[#182B35] dark:text-white leading-snug truncate">
                      {isEditing ? "লিস্ট সম্পাদনা করুন" : "নতুন ছাত্র লিস্ট তৈরি করুন"}
                    </h2>
                    <p className="text-[13px] font-normal text-[#718096] dark:text-slate-400 mt-0.5 truncate">
                      {isEditing
                        ? "লিস্টের তথ্য, জামাত বা ক্যাটাগরি পরিবর্তন করুন।"
                        : "কয়েকটি ধাপেই সহজে ছাত্রদের তালিকা তৈরি করুন।"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="বন্ধ করুন"
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-[#718096] hover:text-[#182B35] dark:text-slate-400 dark:hover:text-white bg-[#F5F8FA] hover:bg-[#E2E8EE]/70 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0 border border-[#E2E8EE] dark:border-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body on #F5F8FA Canvas */}
            <form
              id="create-edit-student-list-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5"
            >
              {/* 1. List Type Selection — 2-Column Equal-Height Card Grid */}
              {!isEditing && (
                <section className="space-y-2.5">
                  <h3 className="text-[14px] font-semibold text-[#182B35] dark:text-slate-100 px-0.5">
                    কাজের ধরন বেছে নিন
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STUDENT_LIST_TEMPLATES.map((tpl) => {
                      const Icon = TEMPLATE_ICONS[tpl.id] || ListChecks;
                      const isActive = activeTemplateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className={clsx(
                            "relative h-full flex items-start gap-3.5 p-4 rounded-xl border text-left transition-all cursor-pointer",
                            isActive
                              ? "bg-[#E8F7F5] dark:bg-[#087F8C]/15 border-[#087F8C] dark:border-[#10A58A] shadow-[0_2px_8px_rgba(8,127,140,0.08)]"
                              : "bg-white dark:bg-[#111C2E] border-[#E2E8EE] dark:border-slate-800 hover:border-[#087F8C]/45 dark:hover:border-slate-700 shadow-[0_1px_2px_rgba(24,43,53,0.03)]"
                          )}
                        >
                          <div
                            className={clsx(
                              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                              isActive
                                ? "bg-[#087F8C] text-white"
                                : "bg-[#F5F8FA] dark:bg-slate-800 text-[#087F8C] dark:text-[#10A58A]"
                            )}
                          >
                            <Icon className="w-5 h-5" />
                          </div>

                          <div className="min-w-0 flex-1 pr-6">
                            <p
                              className={clsx(
                                "text-[14.5px] font-semibold leading-snug",
                                isActive
                                  ? "text-[#087F8C] dark:text-teal-300"
                                  : "text-[#182B35] dark:text-white"
                              )}
                            >
                              {tpl.title}
                            </p>
                            <p className="text-[12.5px] font-normal text-[#718096] dark:text-slate-400 mt-1 leading-relaxed">
                              {tpl.cardHint}
                            </p>
                          </div>

                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-[#087F8C] text-white flex items-center justify-center"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 2. List Information Section */}
              <section className="bg-white dark:bg-[#111C2E] rounded-2xl border border-[#E2E8EE] dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-[0_1px_3px_rgba(24,43,53,0.03)]">
                <h3 className="text-[15px] font-semibold text-[#182B35] dark:text-white">
                  ১. লিস্টের নাম ও জামাত দিন
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="student-list-title-input"
                      className="block text-[13px] font-semibold text-[#182B35] dark:text-slate-200 mb-1.5"
                    >
                      লিস্টের শিরোনাম <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="student-list-title-input"
                      ref={titleInputRef}
                      type="text"
                      required
                      maxLength={160}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="যেমন: ৩নং কক্ষ পরিষ্কার, পড়া বাকি তালিকা..."
                      className="w-full h-[48px] px-4 rounded-xl bg-[#F5F8FA] dark:bg-slate-900 border border-[#E2E8EE] dark:border-slate-700 text-[15px] font-medium text-[#182B35] dark:text-slate-100 placeholder-[#718096]/75 focus:bg-white dark:focus:bg-slate-900 focus:border-[#087F8C] dark:focus:border-[#10A58A] focus:ring-2 focus:ring-[#087F8C]/15 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="student-list-date-input"
                      className="block text-[13px] font-semibold text-[#182B35] dark:text-slate-200 mb-1.5"
                    >
                      তারিখ
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="student-list-date-input"
                        type="date"
                        value={dateInput}
                        onChange={(e) => setDateInput(e.target.value)}
                        className="w-full h-[48px] pl-10 pr-3 rounded-xl bg-[#F5F8FA] dark:bg-slate-900 border border-[#E2E8EE] dark:border-slate-700 text-[14.5px] font-medium text-[#182B35] dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-[#087F8C] dark:focus:border-[#10A58A] focus:ring-2 focus:ring-[#087F8C]/15 outline-none transition-all tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Jamaat Selection Header & Single/Multi Toggle */}
                <div className="pt-3 border-t border-[#E2E8EE]/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#087F8C] dark:text-[#10A58A] shrink-0" />
                    <span className="text-[14px] font-semibold text-[#182B35] dark:text-slate-200">
                      কোন জামাতের ছাত্রদের জন্য?
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F5F8FA] dark:bg-slate-900 border border-[#E2E8EE] dark:border-slate-800 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setScope("single_class");
                        if (selectedClassIds.length > 1) {
                          setSelectedClassIds([selectedClassIds[0]]);
                        }
                      }}
                      className={clsx(
                        "px-3.5 h-[36px] rounded-lg text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                        scope === "single_class"
                          ? "bg-[#E8F7F5] dark:bg-[#087F8C]/25 text-[#087F8C] dark:text-teal-300 shadow-[0_1px_2px_rgba(8,127,140,0.08)]"
                          : "text-[#718096] dark:text-slate-400 hover:text-[#182B35] dark:hover:text-slate-200"
                      )}
                    >
                      একক জামাত
                    </button>
                    <button
                      type="button"
                      onClick={() => setScope("multi_class")}
                      className={clsx(
                        "px-3.5 h-[36px] rounded-lg text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                        scope === "multi_class"
                          ? "bg-[#E8F7F5] dark:bg-[#087F8C]/25 text-[#087F8C] dark:text-teal-300 shadow-[0_1px_2px_rgba(8,127,140,0.08)]"
                          : "text-[#718096] dark:text-slate-400 hover:text-[#182B35] dark:hover:text-slate-200"
                      )}
                    >
                      একাধিক জামাত
                    </button>
                  </div>
                </div>
              </section>

              {/* 4. Class Selection Surface Card with Selectable Chips */}
              <section className="bg-white dark:bg-[#111C2E] rounded-2xl border border-[#E2E8EE] dark:border-slate-800 p-4 sm:p-5 space-y-3 shadow-[0_1px_3px_rgba(24,43,53,0.03)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-[#182B35] dark:text-white">
                    প্রয়োজনীয় জামাতগুলোতে ক্লিক করে বেছে নিন
                  </h3>
                  <span className="text-[12px] font-normal text-[#718096] dark:text-slate-400">
                    {scope === "single_class"
                      ? "একটি জামাত নির্বাচন করুন"
                      : "একাধিক নির্বাচন করা যাবে"}
                  </span>
                </div>

                {classes.length > 0 ? (
                  <div className="flex flex-wrap gap-2.5">
                    {classes.map((cls) => {
                      const selected = selectedClassIds.includes(cls.id);
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => handleClassChipClick(cls.id)}
                          aria-pressed={selected}
                          className={clsx(
                            "inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-[13.5px] border transition-all cursor-pointer whitespace-nowrap",
                            selected
                              ? "bg-[#E8F7F5] dark:bg-[#087F8C]/20 border-[#087F8C] dark:border-[#10A58A] text-[#087F8C] dark:text-teal-300 font-semibold shadow-[0_1px_2px_rgba(8,127,140,0.08)]"
                              : "bg-[#F5F8FA] dark:bg-slate-900 border-[#E2E8EE] dark:border-slate-700 text-[#182B35] dark:text-slate-300 font-medium hover:bg-white dark:hover:bg-slate-800 hover:border-[#087F8C]/40"
                          )}
                        >
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-[#087F8C] dark:text-[#10A58A] stroke-[2.6] shrink-0" />
                          )}
                          <span>{cls.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[13px] font-normal text-[#718096] dark:text-slate-400 py-2">
                    কোনো জামাত পাওয়া যায়নি
                  </p>
                )}
              </section>

              {/* 5. Compact Collapsible Advanced Settings */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCategoriesSection((v) => !v)}
                    className={clsx(
                      "inline-flex items-center gap-1.5 px-3.5 h-[40px] rounded-xl text-[13px] font-semibold border transition-all cursor-pointer whitespace-nowrap",
                      showCategoriesSection || categories.length > 0
                        ? "bg-[#E8F7F5] dark:bg-[#087F8C]/20 border-[#087F8C] dark:border-[#10A58A] text-[#087F8C] dark:text-teal-300"
                        : "bg-white dark:bg-[#111C2E] border-[#E2E8EE] dark:border-slate-800 text-[#182B35] dark:text-slate-300 hover:border-[#087F8C]/45"
                    )}
                  >
                    <Layers className="w-4 h-4" />
                    <span>
                      দল / ক্যাটাগরি{" "}
                      {categories.length > 0 ? `(${categories.length})` : "(ঐচ্ছিক)"}
                    </span>
                    {showCategoriesSection ? (
                      <ChevronUp className="w-3.5 h-3.5 opacity-75" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowDescriptionSection((v) => !v)}
                    className={clsx(
                      "inline-flex items-center gap-1.5 px-3.5 h-[40px] rounded-xl text-[13px] font-semibold border transition-all cursor-pointer whitespace-nowrap",
                      showDescriptionSection || description.trim().length > 0
                        ? "bg-[#E8F7F5] dark:bg-[#087F8C]/20 border-[#087F8C] dark:border-[#10A58A] text-[#087F8C] dark:text-teal-300"
                        : "bg-white dark:bg-[#111C2E] border-[#E2E8EE] dark:border-slate-800 text-[#182B35] dark:text-slate-300 hover:border-[#087F8C]/45"
                    )}
                  >
                    <FileText className="w-4 h-4" />
                    <span>বিবরণ / নির্দেশনা</span>
                    {showDescriptionSection ? (
                      <ChevronUp className="w-3.5 h-3.5 opacity-75" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTypeSection((v) => !v)}
                    className={clsx(
                      "inline-flex items-center gap-1.5 px-3.5 h-[40px] rounded-xl text-[13px] font-semibold border transition-all cursor-pointer whitespace-nowrap",
                      showTypeSection
                        ? "bg-[#E8F7F5] dark:bg-[#087F8C]/20 border-[#087F8C] dark:border-[#10A58A] text-[#087F8C] dark:text-teal-300"
                        : "bg-white dark:bg-[#111C2E] border-[#E2E8EE] dark:border-slate-800 text-[#182B35] dark:text-slate-300 hover:border-[#087F8C]/45"
                    )}
                  >
                    <Palette className="w-4 h-4" />
                    <span>রং: {STUDENT_LIST_TYPE_META[listType].label}</span>
                    {showTypeSection ? (
                      <ChevronUp className="w-3.5 h-3.5 opacity-75" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    )}
                  </button>
                </div>

                {/* Collapsible: Categories / Teams */}
                {showCategoriesSection && (
                  <div className="bg-white dark:bg-[#111C2E] rounded-2xl border border-[#E2E8EE] dark:border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13.5px] font-semibold text-[#182B35] dark:text-slate-100">
                        দল বা ক্যাটাগরিসমূহ (যেমন: ফ্যান, জানলা, ফ্লোর)
                      </p>
                      {categories.length > 0 && (
                        <span className="text-[11.5px] font-normal text-[#718096] dark:text-slate-400">
                          রং বদলাতে ডটে ক্লিক করুন
                        </span>
                      )}
                    </div>

                    {categories.length > 0 && (
                      <div className="space-y-2">
                        {categories.map((cat, idx) => {
                          const colorStyle = getCategoryColorStyle(cat.color, idx);
                          const cycleColor = () => {
                            const currIdx = CATEGORY_COLORS.findIndex(
                              (c) => c.key === (cat.color || colorStyle.key)
                            );
                            const next =
                              CATEGORY_COLORS[
                                (currIdx + 1) % CATEGORY_COLORS.length
                              ];
                            setCategories((prev) =>
                              prev.map((c) =>
                                c.id === cat.id ? { ...c, color: next.key } : c
                              )
                            );
                          };
                          return (
                            <div
                              key={cat.id}
                              className={clsx(
                                "flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors",
                                colorStyle.headerBg,
                                colorStyle.border
                              )}
                            >
                              <button
                                type="button"
                                onClick={cycleColor}
                                title="রং পরিবর্তন করতে ক্লিক করুন"
                                aria-label="রং পরিবর্তন করুন"
                                className={clsx(
                                  "w-5 h-5 rounded-full shrink-0 ml-0.5 ring-2 ring-white dark:ring-slate-900 shadow-xs cursor-pointer hover:scale-110 transition-transform",
                                  colorStyle.dot
                                )}
                              />
                              <input
                                type="text"
                                value={cat.name}
                                maxLength={80}
                                onChange={(e) =>
                                  handleUpdateCategoryName(cat.id, e.target.value)
                                }
                                aria-label={`ক্যাটাগরি ${idx + 1}`}
                                className={clsx(
                                  "flex-1 bg-transparent text-[14px] font-semibold outline-none",
                                  colorStyle.text
                                )}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveCategory(cat.id)}
                                aria-label="ক্যাটাগরি মুছুন"
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#718096] hover:text-rose-600 hover:bg-white/80 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <Tag className="w-4 h-4 text-[#718096] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={newCategoryName}
                            maxLength={80}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddCategory();
                              }
                            }}
                            placeholder="নতুন দলের নাম লিখুন..."
                            className="w-full h-[44px] pl-10 pr-3 rounded-xl bg-[#F5F8FA] dark:bg-slate-900 border border-[#E2E8EE] dark:border-slate-700 text-[14px] font-medium text-[#182B35] dark:text-slate-100 placeholder-[#718096]/75 focus:bg-white focus:border-[#087F8C] dark:focus:border-[#10A58A] outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleAddCategory}
                          disabled={!newCategoryName.trim()}
                          className="h-[44px] px-4 rounded-xl bg-[#087F8C] hover:bg-[#066A75] text-white text-[13px] font-semibold disabled:opacity-45 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                          <span>যোগ করুন</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12px] font-normal text-[#718096] dark:text-slate-400">
                          রং বাছুন:
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                          {CATEGORY_COLORS.map((c) => (
                            <button
                              key={c.key}
                              type="button"
                              title={c.label}
                              aria-label={c.label}
                              onClick={() => setNewCategoryColor(c.key)}
                              className={clsx(
                                "w-5 h-5 rounded-full transition-transform cursor-pointer",
                                c.dot,
                                newCategoryColor === c.key
                                  ? "ring-2 ring-offset-2 ring-[#087F8C] dark:ring-offset-slate-900 scale-110"
                                  : "opacity-65 hover:opacity-100"
                              )}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Collapsible: Description / Notes */}
                {showDescriptionSection && (
                  <div className="bg-white dark:bg-[#111C2E] rounded-2xl border border-[#E2E8EE] dark:border-slate-800 p-4 space-y-2">
                    <label
                      htmlFor="student-list-desc-input"
                      className="block text-[13px] font-semibold text-[#182B35] dark:text-slate-200"
                    >
                      বিবরণ বা নির্দেশনা
                    </label>
                    <textarea
                      id="student-list-desc-input"
                      rows={2}
                      maxLength={600}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="যেমন: আসরের পর কাজ শুরু হবে, দায়িত্ব শেষে রিপোর্ট করতে হবে..."
                      className="w-full p-3.5 rounded-xl bg-[#F5F8FA] dark:bg-slate-900 border border-[#E2E8EE] dark:border-slate-700 text-[14px] font-normal text-[#182B35] dark:text-slate-100 placeholder-[#718096]/75 focus:bg-white focus:border-[#087F8C] dark:focus:border-[#10A58A] outline-none resize-none leading-relaxed"
                    />
                  </div>
                )}

                {/* Collapsible: Color / List Type */}
                {showTypeSection && (
                  <div className="bg-white dark:bg-[#111C2E] rounded-2xl border border-[#E2E8EE] dark:border-slate-800 p-4 space-y-2.5">
                    <span className="block text-[12.5px] font-semibold text-[#718096] dark:text-slate-400">
                      লিস্টের ধরন ও রং নির্বাচন করুন
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(STUDENT_LIST_TYPE_META) as StudentListType[]).map(
                        (typeKey) => {
                          const meta = STUDENT_LIST_TYPE_META[typeKey];
                          const TypeIcon = LIST_TYPE_ICONS[typeKey];
                          const active = listType === typeKey;
                          return (
                            <button
                              key={typeKey}
                              type="button"
                              onClick={() => setListType(typeKey)}
                              className={clsx(
                                "inline-flex items-center gap-1.5 px-3.5 h-[38px] rounded-xl text-[13px] font-semibold border transition-all cursor-pointer whitespace-nowrap",
                                active
                                  ? "bg-[#E8F7F5] dark:bg-[#087F8C]/20 border-[#087F8C] dark:border-[#10A58A] text-[#087F8C] dark:text-teal-300"
                                  : "bg-[#F5F8FA] dark:bg-slate-900 border-[#E2E8EE] dark:border-slate-700 text-[#182B35] dark:text-slate-300 hover:bg-white"
                              )}
                            >
                              <TypeIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{meta.label}</span>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}
              </section>
            </form>

            {/* Sticky Bottom Action Bar */}
            <div
              className="shrink-0 bg-white dark:bg-[#111C2E] px-5 sm:px-6 py-4 border-t border-[#E2E8EE] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ paddingBottom: "max(env(safe-area-inset-bottom), 16px)" }}
            >
              <div className="hidden sm:flex items-center gap-2 text-[12.5px] font-normal text-[#718096] dark:text-slate-400">
                <Info className="w-4 h-4 text-[#087F8C] dark:text-[#10A58A] shrink-0" />
                <span>
                  {isEditing
                    ? "সব পরিবর্তন সাথে সাথে সংরক্ষিত হবে।"
                    : "পরের ধাপে সহজেই ছাত্রদের বাছাই করতে পারবেন।"}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-[46px] px-5 rounded-xl border border-[#E2E8EE] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#182B35] dark:text-slate-200 text-[14px] font-semibold hover:bg-[#F5F8FA] dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  form="create-edit-student-list-form"
                  disabled={saving || !title.trim()}
                  className="flex-1 sm:flex-initial h-[46px] px-6 rounded-xl bg-[#087F8C] hover:bg-[#066A75] active:scale-[0.99] text-white text-[14px] font-semibold shadow-[0_2px_8px_rgba(8,127,140,0.22)] disabled:opacity-45 disabled:hover:bg-[#087F8C] disabled:cursor-not-allowed transition-all cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2"
                >
                  <span>
                    {saving
                      ? "সংরক্ষণ হচ্ছে..."
                      : isEditing
                        ? "পরিবর্তন সংরক্ষণ করুন"
                        : "লিস্ট তৈরি ও ছাত্র যোগ করুন"}
                  </span>
                  {!saving && !isEditing && <ArrowRight className="w-4 h-4 shrink-0" />}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

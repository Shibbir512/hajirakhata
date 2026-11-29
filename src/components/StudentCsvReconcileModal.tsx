import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles,
  UserPlus,
  X,
  RefreshCw,
} from "lucide-react";
import { Student } from "../types";
import { toBengaliNumber, toEnglishNumber } from "../utils/dateFormatter";
import toast from "react-hot-toast";

export interface ImportedCsvStudentRow {
  name: string;
  roll?: number;
  studentUid?: string;
  fatherName?: string;
  phone?: string;
  address?: string;
  bloodGroup?: string;
}

interface StudentCsvReconcileModalProps {
  isOpen: boolean;
  onClose: () => void;
  importedRows: ImportedCsvStudentRow[];
  existingStudents: Student[];
  className: string;
  onConfirmReconciliation: (payload: {
    updates: { studentId: string; data: Partial<Student> }[];
    newStudents: {
      name: string;
      fatherName?: string;
      phone?: string;
      address?: string;
      bloodGroup?: string;
    }[];
  }) => Promise<void>;
  onSingleStudentUpdate: (studentId: string, data: Partial<Student>) => Promise<void>;
}

const normalizeStudentName = (raw: string): string => {
  if (!raw) return "";
  return raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/য়/g, "য়")
    .replace(/ড়/g, "ড়")
    .replace(/ঢ়/g, "ঢ়")
    .replace(
      /^(মোঃ|মো:|মো\.|মোহাম্মদ|মুহাম্মদ|মোহাম্মাদ|মুহাম্মাদ|মোসাঃ|মোসা:|মোসাম্মৎ|হাফেজ|কারী|ক্বারী|মাওলানা|জনাব|md\.?|mohammad|muhammad)\s+/gi,
      ""
    )
    .replace(/[.,\-_/()[\]{}'"`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const computeNameSimilarity = (a: string, b: string): number => {
  const normA = normalizeStudentName(a);
  const normB = normalizeStudentName(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const compactA = normA.replace(/\s+/g, "");
  const compactB = normB.replace(/\s+/g, "");
  if (compactA === compactB) return 0.98;
  if (compactA.includes(compactB) || compactB.includes(compactA)) {
    const ratio =
      Math.min(compactA.length, compactB.length) /
      Math.max(compactA.length, compactB.length);
    return Math.max(0.82, ratio);
  }

  if (compactA.length < 2 || compactB.length < 2) return 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < compactA.length - 1; i++) {
    const bg = compactA.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }

  let intersection = 0;
  for (let i = 0; i < compactB.length - 1; i++) {
    const bg = compactB.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      intersection++;
    }
  }

  return (2.0 * intersection) / (compactA.length - 1 + (compactB.length - 1));
};

type RowDecision = "update_db" | "keep_db" | "add_new" | "skip";

const StudentCsvReconcileModal: React.FC<StudentCsvReconcileModalProps> = ({
  isOpen,
  onClose,
  importedRows,
  existingStudents,
  className,
  onConfirmReconciliation,
  onSingleStudentUpdate,
}) => {
  // manualTargetMap: rowIndex -> studentId | "__NEW__" | "__SKIP__"
  const [manualTargetMap, setManualTargetMap] = useState<Record<number, string>>({});
  // rowDecisions: rowIndex -> "update_db" | "keep_db" | "add_new" | "skip"
  const [rowDecisions, setRowDecisions] = useState<Record<number, RowDecision>>({});
  const [filterTab, setFilterTab] = useState<"all" | "mismatch" | "exact" | "new">("all");
  const [alsoUpdateExtraFields, setAlsoUpdateExtraFields] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingSingleIdx, setUpdatingSingleIdx] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setManualTargetMap({});
      setRowDecisions({});
      setFilterTab("all");
    }
  }, [isOpen, importedRows]);

  const reconciledRows = useMemo(() => {
    const usedStudentIds = new Set<string>();

    // First lock in manual overrides
    Object.values(manualTargetMap).forEach((val) => {
      if (val && val !== "__NEW__" && val !== "__SKIP__") {
        usedStudentIds.add(val);
      }
    });

    return importedRows.map((row, rowIndex) => {
      const csvName = (row.name || "").trim();
      const manualTarget = manualTargetMap[rowIndex];

      let matchedStudent: Student | null = null;
      let matchReason: "manual" | "uid" | "exact_name" | "fuzzy_name" | "roll_mismatch" | "none" =
        "none";
      let similarity = 0;

      if (manualTarget !== undefined) {
        if (manualTarget !== "__NEW__" && manualTarget !== "__SKIP__") {
          matchedStudent = existingStudents.find((s) => s.id === manualTarget) || null;
          matchReason = "manual";
          similarity = matchedStudent ? computeNameSimilarity(csvName, matchedStudent.name) : 0;
        }
      } else {
        // 1. Try UID match
        if (row.studentUid) {
          const cleanUid = toEnglishNumber(row.studentUid.trim());
          const foundUid = existingStudents.find(
            (s) => !usedStudentIds.has(s.id) && s.studentUid && toEnglishNumber(s.studentUid) === cleanUid
          );
          if (foundUid) {
            matchedStudent = foundUid;
            matchReason = "uid";
            similarity = computeNameSimilarity(csvName, foundUid.name);
          }
        }

        // 2. Try Name match (Exact or Fuzzy >= 0.58)
        if (!matchedStudent && csvName) {
          let bestCandidate: Student | null = null;
          let bestScore = 0;

          for (const st of existingStudents) {
            if (usedStudentIds.has(st.id)) continue;
            const score = computeNameSimilarity(csvName, st.name);
            const scoreWithRollBonus =
              row.roll !== undefined && st.roll === row.roll ? Math.min(1, score + 0.08) : score;
            if (scoreWithRollBonus > bestScore) {
              bestScore = scoreWithRollBonus;
              bestCandidate = st;
            }
          }

          if (bestCandidate && bestScore >= 0.58) {
            matchedStudent = bestCandidate;
            similarity = bestScore;
            matchReason =
              bestCandidate.name.trim() === csvName ? "exact_name" : "fuzzy_name";
          }
        }

        // 3. Try Roll match if CSV includes roll and student wasn't matched by name
        if (!matchedStudent && row.roll !== undefined && !isNaN(row.roll)) {
          const foundRoll = existingStudents.find(
            (s) => !usedStudentIds.has(s.id) && s.roll === row.roll
          );
          if (foundRoll) {
            matchedStudent = foundRoll;
            similarity = computeNameSimilarity(csvName, foundRoll.name);
            matchReason =
              foundRoll.name.trim() === csvName ? "exact_name" : "roll_mismatch";
          }
        }

        if (matchedStudent) {
          usedStudentIds.add(matchedStudent.id);
        }
      }

      const hasNameMismatch = Boolean(
        matchedStudent && csvName && matchedStudent.name.trim() !== csvName
      );

      // Default decision:
      // - If matched & hasNameMismatch -> default to "update_db" so user can easily update or switch to "keep_db"
      // - If matched & exact name -> "keep_db"
      // - If not matched -> "add_new"
      let defaultDecision: RowDecision = "add_new";
      if (manualTarget === "__SKIP__") {
        defaultDecision = "skip";
      } else if (matchedStudent) {
        defaultDecision = hasNameMismatch ? "update_db" : "keep_db";
      } else {
        defaultDecision = "add_new";
      }

      const effectiveDecision: RowDecision = rowDecisions[rowIndex] || defaultDecision;

      return {
        rowIndex,
        row,
        csvName,
        matchedStudent,
        matchReason,
        similarity,
        hasNameMismatch,
        effectiveDecision,
      };
    });
  }, [importedRows, existingStudents, manualTargetMap, rowDecisions]);

  const summary = useMemo(() => {
    const total = reconciledRows.length;
    const mismatchRows = reconciledRows.filter((r) => r.matchedStudent && r.hasNameMismatch);
    const exactRows = reconciledRows.filter((r) => r.matchedStudent && !r.hasNameMismatch);
    const newRows = reconciledRows.filter(
      (r) => !r.matchedStudent && r.effectiveDecision === "add_new"
    );
    const pendingDbUpdates = reconciledRows.filter(
      (r) => r.matchedStudent && r.effectiveDecision === "update_db"
    );
    return {
      total,
      mismatchCount: mismatchRows.length,
      exactCount: exactRows.length,
      newCount: newRows.length,
      pendingDbUpdatesCount: pendingDbUpdates.length,
    };
  }, [reconciledRows]);

  const visibleRows = useMemo(() => {
    if (filterTab === "mismatch") {
      return reconciledRows.filter((r) => r.matchedStudent && r.hasNameMismatch);
    }
    if (filterTab === "exact") {
      return reconciledRows.filter((r) => r.matchedStudent && !r.hasNameMismatch);
    }
    if (filterTab === "new") {
      return reconciledRows.filter((r) => !r.matchedStudent);
    }
    return reconciledRows;
  }, [reconciledRows, filterTab]);

  const handleBulkDecisionForMismatches = (decision: "update_db" | "keep_db") => {
    const next: Record<number, RowDecision> = { ...rowDecisions };
    reconciledRows.forEach((r) => {
      if (r.matchedStudent && r.hasNameMismatch) {
        next[r.rowIndex] = decision;
      }
    });
    setRowDecisions(next);
    toast.success(
      decision === "update_db"
        ? `সকল অমিল নামের (${toBengaliNumber(summary.mismatchCount)} জন) ডাটাবেস রেকর্ড উৎস ফাইল অনুযায়ী আপডেটের জন্য নির্বাচন করা হয়েছে।`
        : "সকল অমিল সারিতে ডাটাবেসের বর্তমান নাম বহাল রাখার সিদ্ধান্ত নির্বাচন করা হয়েছে।"
    );
  };

  const handleImmediateSingleUpdate = async (rowIndex: number) => {
    const target = reconciledRows.find((r) => r.rowIndex === rowIndex);
    if (!target || !target.matchedStudent || !target.csvName) return;

    setUpdatingSingleIdx(rowIndex);
    try {
      const updatePayload: Partial<Student> = {
        name: target.csvName,
      };
      if (alsoUpdateExtraFields) {
        if (target.row.fatherName) updatePayload.fatherName = target.row.fatherName;
        if (target.row.phone) updatePayload.phone = target.row.phone;
        if (target.row.address) updatePayload.address = target.row.address;
        if (target.row.bloodGroup) updatePayload.bloodGroup = target.row.bloodGroup;
      }
      await onSingleStudentUpdate(target.matchedStudent.id, updatePayload);
      setRowDecisions((prev) => ({ ...prev, [rowIndex]: "keep_db" }));
      toast.success(`ডাটাবেসে নাম আপডেট হয়ে "${target.csvName}" সংরক্ষিত হয়েছে!`);
    } catch {
      toast.error("ডাটাবেসে নাম আপডেট করতে সমস্যা হয়েছে।");
    } finally {
      setUpdatingSingleIdx(null);
    }
  };

  const handleConfirmAll = async () => {
    setIsSubmitting(true);
    try {
      const updates: { studentId: string; data: Partial<Student> }[] = [];
      const newStudents: {
        name: string;
        fatherName?: string;
        phone?: string;
        address?: string;
        bloodGroup?: string;
      }[] = [];

      reconciledRows.forEach((r) => {
        if (r.effectiveDecision === "skip") return;

        if (r.matchedStudent) {
          const data: Partial<Student> = {};
          if (r.effectiveDecision === "update_db" && r.csvName && r.hasNameMismatch) {
            data.name = r.csvName;
          }
          if (alsoUpdateExtraFields) {
            if (r.row.fatherName && r.row.fatherName !== r.matchedStudent.fatherName) {
              data.fatherName = r.row.fatherName;
            }
            if (r.row.phone && r.row.phone !== r.matchedStudent.phone) {
              data.phone = r.row.phone;
            }
            if (r.row.address && r.row.address !== r.matchedStudent.address) {
              data.address = r.row.address;
            }
            if (r.row.bloodGroup && r.row.bloodGroup !== r.matchedStudent.bloodGroup) {
              data.bloodGroup = r.row.bloodGroup;
            }
          }
          if (Object.keys(data).length > 0) {
            updates.push({
              studentId: r.matchedStudent.id,
              data,
            });
          }
        } else if (r.effectiveDecision === "add_new" && r.csvName) {
          newStudents.push({
            name: r.csvName,
            fatherName: r.row.fatherName,
            phone: r.row.phone,
            address: r.row.address,
            bloodGroup: r.row.bloodGroup,
          });
        }
      });

      await onConfirmReconciliation({ updates, newStudents });
      onClose();
    } catch {
      toast.error("বাল্ক সমন্বয় ও ইমপোর্ট সম্পন্ন করতে সমস্যা হয়েছে।");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-indigo-50 via-white to-amber-50 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                বাল্ক নাম সমন্বয় ও সিএসভি ইমপোর্ট ইউটিলিটি (Bulk Reconciliation Utility)
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                  <Sparkles className="w-3 h-3" /> শ্রেণি: {className}
                </span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                সিএসভি (CSV) ফাইলের নামের সাথে ডাটাবেসের নামের অমিলগুলো হাইলাইট করা হয়েছে। আপনি ম্যানুয়ালি মিল নিশ্চিত করতে বা উৎস ফাইল অনুযায়ী ডাটাবেস আপডেট করতে পারবেন।
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Bulk Mismatch Alert Banner */}
          {summary.mismatchCount > 0 && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                    উৎস CSV ফাইল ও ডাটাবেসের মধ্যে {toBengaliNumber(summary.mismatchCount)} জন শিক্ষার্থীর নামে অমিল পাওয়া গেছে!
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    হাইলাইট করা সারিগুলোতে ডাটাবেসের বর্তমান নাম এবং CSV ফাইলের নামের পার্থক্য দেখানো হচ্ছে। আপনি চাইলে এক ক্লিকে সব অমিল নাম ডাটাবেসে আপডেট করতে পারেন অথবা প্রতিটি সারি আলাদাভাবে নির্ধারণ করতে পারেন।
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleBulkDecisionForMismatches("update_db")}
                  className="px-3 py-2 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 shadow-xs transition-colors cursor-pointer"
                >
                  সব অমিল নাম ডাটাবেসে CSV অনুযায়ী আপডেট করুন ({toBengaliNumber(summary.mismatchCount)})
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkDecisionForMismatches("keep_db")}
                  className="px-3 py-2 rounded-lg text-xs font-bold bg-white text-slate-700 border border-amber-300 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  ডাটাবেসের বর্তমান নাম বহাল রাখুন
                </button>
              </div>
            </div>
          )}

          {/* Filter Tabs & Options */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterTab("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filterTab === "all"
                    ? "bg-slate-800 text-white"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                সবগুলো সারি ({toBengaliNumber(summary.total)})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("mismatch")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                  filterTab === "mismatch"
                    ? "bg-amber-600 text-white shadow-xs"
                    : "bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100"
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                নামের অমিল ({toBengaliNumber(summary.mismatchCount)})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("exact")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filterTab === "exact"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                }`}
              >
                হুবহু মিল ({toBengaliNumber(summary.exactCount)})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("new")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filterTab === "new"
                    ? "bg-indigo-600 text-white"
                    : "bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100"
                }`}
              >
                নতুন শিক্ষার্থী ({toBengaliNumber(summary.newCount)})
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoUpdateExtraFields}
                onChange={(e) => setAlsoUpdateExtraFields(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              মিল থাকা শিক্ষার্থীদের পিতার নাম, ফোন ও ঠিকানাও CSV থেকে আপডেট করুন
            </label>
          </div>

          {/* Reconciliation Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[440px]">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-100 sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold text-slate-700">ক্রম</th>
                    <th className="px-3 py-2.5 text-left font-bold text-slate-700">
                      উৎস ফাইল (CSV) নাম ও তথ্য
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold text-slate-700">
                      ডাটাবেস শিক্ষার্থী নির্বাচন / ম্যানুয়াল সমন্বয়
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold text-slate-700">
                      অমিল হাইলাইট ও তুলনা
                    </th>
                    <th className="px-3 py-2.5 text-left font-bold text-slate-700">
                      সমন্বয় অ্যাকশন (সিদ্ধান্ত)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {visibleRows.map((row) => {
                    const isMismatch = Boolean(row.matchedStudent && row.hasNameMismatch);
                    return (
                      <tr
                        key={row.rowIndex}
                        className={
                          isMismatch
                            ? "bg-amber-50/80 hover:bg-amber-100/70 transition-colors"
                            : !row.matchedStudent
                            ? "bg-indigo-50/30 hover:bg-indigo-50/60"
                            : "hover:bg-slate-50"
                        }
                      >
                        <td className="px-3 py-2.5 font-semibold text-slate-500">
                          {toBengaliNumber(row.rowIndex + 1)}
                        </td>

                        {/* CSV Student Data */}
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 text-[13px]">
                            {row.csvName || "-"}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2 mt-0.5">
                            {row.row.roll !== undefined && (
                              <span>রোল: {toBengaliNumber(row.row.roll)}</span>
                            )}
                            {row.row.fatherName && <span>পিতা: {row.row.fatherName}</span>}
                            {row.row.phone && <span>ফোন: {row.row.phone}</span>}
                          </div>
                        </td>

                        {/* Target DB Student Selector */}
                        <td className="px-3 py-2.5 min-w-[240px]">
                          <select
                            value={
                              manualTargetMap[row.rowIndex] !== undefined
                                ? manualTargetMap[row.rowIndex]
                                : row.matchedStudent?.id || "__NEW__"
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              setManualTargetMap((prev) => ({
                                ...prev,
                                [row.rowIndex]: val,
                              }));
                              if (val === "__NEW__") {
                                setRowDecisions((prev) => ({
                                  ...prev,
                                  [row.rowIndex]: "add_new",
                                }));
                              } else if (val === "__SKIP__") {
                                setRowDecisions((prev) => ({
                                  ...prev,
                                  [row.rowIndex]: "skip",
                                }));
                              } else {
                                const st = existingStudents.find((s) => s.id === val);
                                const mismatch = st && st.name.trim() !== row.csvName;
                                setRowDecisions((prev) => ({
                                  ...prev,
                                  [row.rowIndex]: mismatch ? "update_db" : "keep_db",
                                }));
                              }
                            }}
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 ${
                              isMismatch
                                ? "border-amber-400 bg-white text-slate-900 focus:ring-amber-500"
                                : row.matchedStudent
                                ? "border-emerald-300 bg-emerald-50/50 text-emerald-950 focus:ring-emerald-500"
                                : "border-indigo-300 bg-white text-indigo-900 focus:ring-indigo-500"
                            }`}
                          >
                            <option value="__NEW__">
                              + নতুন শিক্ষার্থী হিসেবে ডাটাবেসে যুক্ত করুন
                            </option>
                            <option value="__SKIP__">
                              × এই সারিটি বাদ দিন (ইমপোর্ট করবেন না)
                            </option>
                            <optgroup label="ডাটাবেসের বিদ্যমান শিক্ষার্থী">
                              {existingStudents.map((st) => (
                                <option key={st.id} value={st.id}>
                                  রোল {toBengaliNumber(st.roll)} — {st.name}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </td>

                        {/* Mismatch Highlight & Side-by-side comparison */}
                        <td className="px-3 py-2.5 min-w-[250px]">
                          {row.matchedStudent ? (
                            isMismatch ? (
                              <div className="p-2 rounded-lg bg-amber-100/90 border border-amber-300 space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                                    নামের অমিল ({toBengaliNumber(Math.round(row.similarity * 100))}% সাদৃশ্য)
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-700">
                                  <span className="font-semibold text-slate-500">ডাটাবেস: </span>
                                  <span className="line-through text-rose-700 font-semibold">
                                    {row.matchedStudent.name}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-800">
                                  <span className="font-semibold text-slate-500">উৎস CSV: </span>
                                  <span className="text-emerald-800 font-bold">
                                    {row.csvName}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                ডাটাবেসের নামের সাথে হুবহু মিল
                              </span>
                            )
                          ) : row.effectiveDecision === "skip" ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500">
                              বাদ দেওয়া হয়েছে
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                              <UserPlus className="w-3.5 h-3.5" />
                              ডাটাবেসে নতুন যুক্ত হবে
                            </span>
                          )}
                        </td>

                        {/* Action / Decision controls */}
                        <td className="px-3 py-2.5 min-w-[230px]">
                          {row.matchedStudent && isMismatch ? (
                            <div className="space-y-1.5">
                              <div className="inline-flex rounded-lg p-0.5 bg-white border border-amber-300 w-full">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRowDecisions((prev) => ({
                                      ...prev,
                                      [row.rowIndex]: "update_db",
                                    }))
                                  }
                                  className={`flex-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                    row.effectiveDecision === "update_db"
                                      ? "bg-amber-600 text-white shadow-xs"
                                      : "text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  ডাটাবেস নাম আপডেট
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRowDecisions((prev) => ({
                                      ...prev,
                                      [row.rowIndex]: "keep_db",
                                    }))
                                  }
                                  className={`flex-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                    row.effectiveDecision === "keep_db"
                                      ? "bg-slate-800 text-white shadow-xs"
                                      : "text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  DB নাম বহাল রাখুন
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={updatingSingleIdx === row.rowIndex}
                                onClick={() => handleImmediateSingleUpdate(row.rowIndex)}
                                className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${
                                    updatingSingleIdx === row.rowIndex ? "animate-spin" : ""
                                  }`}
                                />
                                {updatingSingleIdx === row.rowIndex
                                  ? "আপডেট হচ্ছে..."
                                  : "এখনই ডাটাবেসে এই নামটি আপডেট করুন"}
                              </button>
                            </div>
                          ) : row.matchedStudent ? (
                            <span className="text-[11px] font-semibold text-emerald-700">
                              ✓ মিল নিশ্চিতকৃত (রোল {toBengaliNumber(row.matchedStudent.roll)})
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-indigo-700">
                              + নতুন রোল সহ যুক্ত হবে
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-bold">
              ডাটাবেস নাম আপডেট: {toBengaliNumber(summary.pendingDbUpdatesCount)} জন
            </span>
            <span className="px-2.5 py-1 rounded-md bg-indigo-100 text-indigo-900 font-bold">
              নতুন শিক্ষার্থী যুক্ত: {toBengaliNumber(summary.newCount)} জন
            </span>
            <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 font-bold">
              হুবহু মিল: {toBengaliNumber(summary.exactCount)} জন
            </span>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
            >
              বাতিল করুন
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleConfirmAll}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              {isSubmitting
                ? "সংরক্ষণ হচ্ছে..."
                : "সমন্বয় নিশ্চিত ও ডাটাবেসে সংরক্ষণ করুন"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default StudentCsvReconcileModal;

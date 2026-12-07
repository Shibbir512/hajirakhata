import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../hooks/useAuth";
import { useStudents } from "../hooks/useStudents";
import { useSubjects } from "../hooks/useSubjects";
import { useExams } from "../hooks/useExams";
import { useAcademicYears } from "../hooks/useAcademicYears";
import { useResults } from "../hooks/useResults";
import { useClasses } from "../hooks/useClasses";
import {
  EyeOff,
  Trash2,
  ChevronUp,
  ChevronDown,
  UserMinus,
  UserPlus,
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  X,
  Sparkles,
  ArrowUpDown,
} from "lucide-react";
import { Result } from "../types";
import { useResultSettings } from "../hooks/useResultSettings";
import { calculateResultMetrics } from "../utils/resultCalculations";
import { formatAcademicYear, toEnglishNumber, toBengaliNumber } from "../utils/dateFormatter";
import toast from "react-hot-toast";
import ConfirmationDialog from "../components/ConfirmationDialog";
import { ClassSelect } from "../components/ClassSelect";

// Normalize Bengali/English names for accurate fuzzy matching regardless of honorifics or minor spelling diffs
const normalizeStudentName = (raw: string): string => {
  if (!raw) return "";
  return raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/য়/g, "য়")
    .replace(/ড়/g, "ড়")
    .replace(/ঢ়/g, "ঢ়")
    .replace(/^(মোঃ|মো:|মো\.|মোহাম্মদ|মুহাম্মদ|মোহাম্মাদ|মুহাম্মাদ|মোসাঃ|মোসা:|মোসাম্মৎ|হাফেজ|কারী|ক্বারী|মাওলানা|জনাব|md\.?|mohammad|muhammad)\s+/gi, "")
    .replace(/[.,\-_/()[\]{}'"`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

// Compute Dice bigram similarity between two normalized strings (0 to 1)
const computeNameSimilarity = (a: string, b: string): number => {
  const normA = normalizeStudentName(a);
  const normB = normalizeStudentName(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  // Compact comparison (ignoring spaces)
  const compactA = normA.replace(/\s+/g, "");
  const compactB = normB.replace(/\s+/g, "");
  if (compactA === compactB) return 0.98;
  if (compactA.includes(compactB) || compactB.includes(compactA)) {
    const ratio = Math.min(compactA.length, compactB.length) / Math.max(compactA.length, compactB.length);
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

// Parse TSV (Excel/Google Sheet copy-paste) or CSV text into a 2D array of strings
const parseSheetText = (text: string): string[][] => {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Detect delimiter: tab is standard for Excel/Sheets paste, comma for CSV
  const tabCount = (lines[0].match(/\t/g) || []).length;
  const delimiter = tabCount > 0 ? "\t" : ",";

  return lines.map((line) => {
    if (delimiter === "\t") {
      return line.split("\t").map((cell) => cell.trim());
    }
    // Simple CSV line parser supporting quoted fields
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });
};

const isNumericMarkCell = (val: string): boolean => {
  const cleaned = toEnglishNumber(val.trim());
  if (cleaned === "" || cleaned === "-") return false;
  return !isNaN(Number(cleaned));
};

type MatchStrategy = "name_priority" | "name_or_roll" | "roll_only";
type ColumnRole = "ignore" | "name" | "roll" | "uid" | `subject:${string}`;

const ResultEntry: React.FC = () => {
  const { user, orgId, role } = useAuth();
  const [academicYearId, setAcademicYearId] = useState("");
  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const { gradingSystem, defaultPassMark, strictFailing } = useResultSettings(orgId);

  const { academicYears } = useAcademicYears(orgId, user);
  const { exams } = useExams(orgId, user);
  const {
    students: studentsMap,
    updateStudent,
    bulkReconcileStudents,
  } = useStudents(orgId, user, role);
  const { subjects } = useSubjects(orgId, user);
  const { classes } = useClasses(orgId, user, role);
  const {
    results,
    resultsConfig,
    saveResultsConfig,
    saveResult,
    bulkSaveResults,
    publishResults,
    hideResults,
    deleteResults,
  } = useResults(orgId, user, academicYearId, examId, classId);

  const rawClassStudents = useMemo(
    () => (studentsMap[classId] || []).filter((s) => s.isActive !== false),
    [studentsMap, classId]
  );
  const filteredSubjects = useMemo(
    () => (subjects || []).filter((s) => s.classId === classId),
    [subjects, classId]
  );

  const excludedStudentIds = useMemo(() => resultsConfig?.excludedStudents || [], [resultsConfig]);
  const studentOrderIds = useMemo(() => resultsConfig?.studentOrder || [], [resultsConfig]);

  const { includedStudents, excludedStudents } = useMemo(() => {
    const included: any[] = [];
    const excluded: any[] = [];

    rawClassStudents.forEach((student) => {
      if (excludedStudentIds.includes(student.id)) {
        excluded.push(student);
      } else {
        included.push(student);
      }
    });

    if (studentOrderIds.length > 0) {
      included.sort((a, b) => {
        const indexA = studentOrderIds.indexOf(a.id);
        const indexB = studentOrderIds.indexOf(b.id);

        if (indexA !== -1 && indexB !== -1) {
          return indexA - indexB;
        }
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return a.roll - b.roll;
      });
    } else {
      included.sort((a, b) => a.roll - b.roll);
    }

    return { includedStudents: included, excludedStudents: excluded };
  }, [rawClassStudents, excludedStudentIds, studentOrderIds]);

  // Smart Bulk Import & Bulk Reconciliation Utility State
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);
  const [rawImportText, setRawImportText] = useState("");
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [matchStrategy, setMatchStrategy] = useState<MatchStrategy>("name_priority");
  const [syncAppOrderWithSheet, setSyncAppOrderWithSheet] = useState(true);
  const [columnRoles, setColumnRoles] = useState<Record<number, ColumnRole>>({});
  const [manualStudentOverrides, setManualStudentOverrides] = useState<Record<number, string>>({});
  // Per-row reconciliation decision for name mismatches: "keep_db" (confirm match, keep DB name) | "update_db" (update DB student name to match source CSV/sheet)
  const [reconcileActions, setReconcileActions] = useState<Record<number, "keep_db" | "update_db">>({});
  const [reconcileFilter, setReconcileFilter] = useState<"all" | "mismatch" | "exact" | "unmatched">("all");
  const [updatingSingleRowIdx, setUpdatingSingleRowIdx] = useState<number | null>(null);
  const [isImportingMarks, setIsImportingMarks] = useState(false);

  const parsedSheetRows = useMemo(() => parseSheetText(rawImportText), [rawImportText]);

  // Auto-detect header row & column mappings whenever rawImportText changes
  useEffect(() => {
    if (parsedSheetRows.length === 0) {
      setColumnRoles({});
      setManualStudentOverrides({});
      setReconcileActions({});
      return;
    }

    const firstRow = parsedSheetRows[0];
    const secondRow = parsedSheetRows.length > 1 ? parsedSheetRows[1] : null;

    // Detect if firstRow is a header row
    const headerKeywords = ["রোল", "নাম", "শিক্ষার্থী", "ছাত্র", "আইডি", "roll", "name", "id", "student"];
    const matchesSubjectHeader = firstRow.some((cell) =>
      filteredSubjects.some(
        (sub) =>
          cell.toLowerCase().includes(sub.name.toLowerCase()) ||
          sub.name.toLowerCase().includes(cell.toLowerCase())
      )
    );
    const matchesKeywordHeader = firstRow.some((cell) =>
      headerKeywords.some((kw) => cell.toLowerCase().includes(kw))
    );
    const firstRowHasTextForNumericCols =
      secondRow !== null &&
      firstRow.some((cell, idx) => !isNumericMarkCell(cell) && isNumericMarkCell(secondRow[idx] || ""));

    const detectedHeader = Boolean(
      matchesSubjectHeader || matchesKeywordHeader || firstRowHasTextForNumericCols
    );
    setHasHeaderRow(detectedHeader);

    const maxCols = Math.max(...parsedSheetRows.map((r) => r.length));
    const nextRoles: Record<number, ColumnRole> = {};
    const usedSubjectIds = new Set<string>();
    let nameAssigned = false;
    let rollAssigned = false;
    let uidAssigned = false;

    for (let colIdx = 0; colIdx < maxCols; colIdx++) {
      const headerCell = (firstRow[colIdx] || "").trim().toLowerCase();

      if (detectedHeader) {
        if (!nameAssigned && (headerCell.includes("নাম") || headerCell.includes("শিক্ষার্থী") || headerCell.includes("ছাত্র") || headerCell.includes("name"))) {
          nextRoles[colIdx] = "name";
          nameAssigned = true;
          continue;
        }
        if (!rollAssigned && (headerCell.includes("রোল") || headerCell.includes("ক্রম") || headerCell === "roll" || headerCell === "sl")) {
          nextRoles[colIdx] = "roll";
          rollAssigned = true;
          continue;
        }
        if (!uidAssigned && (headerCell.includes("আইডি") || headerCell === "id" || headerCell.includes("uid"))) {
          nextRoles[colIdx] = "uid";
          uidAssigned = true;
          continue;
        }
        const matchedSub = filteredSubjects.find(
          (sub) =>
            !usedSubjectIds.has(sub.id) &&
            headerCell.length > 0 &&
            (sub.name.toLowerCase() === headerCell ||
              sub.name.toLowerCase().includes(headerCell) ||
              headerCell.includes(sub.name.toLowerCase()))
        );
        if (matchedSub) {
          nextRoles[colIdx] = `subject:${matchedSub.id}`;
          usedSubjectIds.add(matchedSub.id);
          continue;
        }
      }

      const dataRows = detectedHeader ? parsedSheetRows.slice(1) : parsedSheetRows;
      const nonEmptyCells = dataRows.map((r) => (r[colIdx] || "").trim()).filter(Boolean);
      const numericCount = nonEmptyCells.filter((c) => isNumericMarkCell(c)).length;
      const isMostlyText = nonEmptyCells.length > 0 && numericCount < nonEmptyCells.length * 0.4;

      if (isMostlyText && !nameAssigned) {
        nextRoles[colIdx] = "name";
        nameAssigned = true;
      } else if (!isMostlyText && !nameAssigned && colIdx === 0 && maxCols > filteredSubjects.length) {
        nextRoles[colIdx] = "roll";
        rollAssigned = true;
      } else if (!isMostlyText) {
        const nextSub = filteredSubjects.find((sub) => !usedSubjectIds.has(sub.id));
        if (nextSub && (!detectedHeader || !["মোট", "পূর্ণমান", "শতকরা", "বিভাগ", "মেধাক্রম", "total", "grade", "rank"].some((k) => headerCell.includes(k)))) {
          nextRoles[colIdx] = `subject:${nextSub.id}`;
          usedSubjectIds.add(nextSub.id);
        } else {
          nextRoles[colIdx] = "ignore";
        }
      } else {
        nextRoles[colIdx] = "ignore";
      }
    }

    setColumnRoles(nextRoles);
    setManualStudentOverrides({});
    setReconcileActions({});
  }, [parsedSheetRows, filteredSubjects]);

  // Compute row-by-row student matching, name mismatch detection & subject marks preview
  const importPreviewRows = useMemo(() => {
    const dataRows = hasHeaderRow ? parsedSheetRows.slice(1) : parsedSheetRows;
    if (dataRows.length === 0) return [];

    let nameColIdx = -1;
    let rollColIdx = -1;
    let uidColIdx = -1;
    const subjectCols: { colIdx: number; subject: any }[] = [];

    Object.entries(columnRoles).forEach(([idxStr, roleVal]) => {
      const idx = Number(idxStr);
      if (roleVal === "name") nameColIdx = idx;
      else if (roleVal === "roll") rollColIdx = idx;
      else if (roleVal === "uid") uidColIdx = idx;
      else if (typeof roleVal === "string" && roleVal.startsWith("subject:")) {
        const subId = roleVal.replace("subject:", "");
        const sub = filteredSubjects.find((s) => s.id === subId);
        if (sub) subjectCols.push({ colIdx: idx, subject: sub });
      }
    });

    const usedStudentIds = new Set<string>();

    return dataRows.map((row, rowIdx) => {
      const sheetName = nameColIdx >= 0 ? (row[nameColIdx] || "").trim() : "";
      const sheetRollRaw = rollColIdx >= 0 ? (row[rollColIdx] || "").trim() : "";
      const sheetRoll = sheetRollRaw ? Number(toEnglishNumber(sheetRollRaw)) : NaN;
      const sheetUid = uidColIdx >= 0 ? toEnglishNumber((row[uidColIdx] || "").trim()).toLowerCase() : "";

      let matchedStudent: any = null;
      let matchConfidence: "manual" | "exact" | "fuzzy" | "none" = "none";
      let similarityScore = 0;

      // 1. Check manual override first
      const overrideId = manualStudentOverrides[rowIdx];
      if (overrideId) {
        if (overrideId === "__skip__") {
          matchedStudent = null;
          matchConfidence = "none";
        } else {
          matchedStudent = includedStudents.find((s) => s.id === overrideId) || null;
          if (matchedStudent) {
            matchConfidence = "manual";
            similarityScore = sheetName ? computeNameSimilarity(sheetName, matchedStudent.name) : 1;
            usedStudentIds.add(matchedStudent.id);
          }
        }
      } else {
        // 2. Automatic matching according to selected strategy
        const candidates = includedStudents.filter((s) => !usedStudentIds.has(s.id));

        const tryUidMatch = () => {
          if (!sheetUid) return null;
          return candidates.find(
            (s) => s.studentUid && toEnglishNumber(String(s.studentUid)).toLowerCase() === sheetUid
          );
        };

        const tryRollMatch = () => {
          if (isNaN(sheetRoll)) return null;
          return candidates.find((s) => Number(s.roll) === sheetRoll);
        };

        const tryNameMatch = (): { student: any; score: number } | null => {
          if (!sheetName) return null;
          let best: any = null;
          let bestScore = 0;
          for (const cand of candidates) {
            const score = computeNameSimilarity(sheetName, cand.name);
            if (score > bestScore) {
              bestScore = score;
              best = cand;
            }
          }
          if (best && bestScore >= 0.52) {
            return { student: best, score: bestScore };
          }
          return null;
        };

        if (matchStrategy === "name_priority") {
          const nameRes = tryNameMatch();
          if (nameRes && nameRes.score >= 0.96) {
            matchedStudent = nameRes.student;
            matchConfidence = "exact";
            similarityScore = nameRes.score;
          } else if (nameRes) {
            matchedStudent = nameRes.student;
            matchConfidence = "fuzzy";
            similarityScore = nameRes.score;
          } else {
            const uidMatch = tryUidMatch();
            const rollMatch = tryRollMatch();
            if (uidMatch) {
              matchedStudent = uidMatch;
              matchConfidence = "exact";
              similarityScore = sheetName ? computeNameSimilarity(sheetName, uidMatch.name) : 1;
            } else if (rollMatch && !sheetName) {
              matchedStudent = rollMatch;
              matchConfidence = "exact";
              similarityScore = 1;
            }
          }
        } else if (matchStrategy === "name_or_roll") {
          const uidMatch = tryUidMatch();
          const nameRes = tryNameMatch();
          const rollMatch = tryRollMatch();

          if (uidMatch) {
            matchedStudent = uidMatch;
            matchConfidence = "exact";
            similarityScore = sheetName ? computeNameSimilarity(sheetName, uidMatch.name) : 1;
          } else if (nameRes && nameRes.score >= 0.85) {
            matchedStudent = nameRes.student;
            matchConfidence = nameRes.score >= 0.96 ? "exact" : "fuzzy";
            similarityScore = nameRes.score;
          } else if (rollMatch) {
            matchedStudent = rollMatch;
            similarityScore = sheetName ? computeNameSimilarity(sheetName, rollMatch.name) : 1;
            matchConfidence = similarityScore >= 0.96 ? "exact" : "fuzzy";
          } else if (nameRes) {
            matchedStudent = nameRes.student;
            matchConfidence = "fuzzy";
            similarityScore = nameRes.score;
          }
        } else {
          // roll_only
          const uidMatch = tryUidMatch();
          const rollMatch = tryRollMatch();
          if (uidMatch) {
            matchedStudent = uidMatch;
            similarityScore = sheetName ? computeNameSimilarity(sheetName, uidMatch.name) : 1;
            matchConfidence = similarityScore >= 0.96 ? "exact" : "fuzzy";
          } else if (rollMatch) {
            matchedStudent = rollMatch;
            similarityScore = sheetName ? computeNameSimilarity(sheetName, rollMatch.name) : 1;
            matchConfidence = similarityScore >= 0.96 ? "exact" : "fuzzy";
          }
        }

        if (matchedStudent) {
          usedStudentIds.add(matchedStudent.id);
        }
      }

      // Check if there is a literal string difference between the CSV/Sheet name and the Database student name
      const hasNameMismatch = Boolean(
        matchedStudent &&
          sheetName &&
          sheetName.normalize("NFC").trim() !== String(matchedStudent.name || "").normalize("NFC").trim()
      );

      // Extract subject marks for this row
      const marksBySubject: Record<string, number | null> = {};
      subjectCols.forEach(({ colIdx, subject }) => {
        const rawCell = (row[colIdx] || "").trim();
        const engCell = toEnglishNumber(rawCell);
        if (engCell !== "" && !isNaN(Number(engCell))) {
          marksBySubject[subject.id] = Math.max(0, Math.min(Number(engCell), subject.fullMarks));
        } else {
          marksBySubject[subject.id] = null;
        }
      });

      const reconcileAction: "keep_db" | "update_db" =
        reconcileActions[rowIdx] || "keep_db";

      return {
        rowIdx,
        sheetName,
        sheetRollRaw,
        sheetUid,
        matchedStudent,
        matchConfidence,
        similarityScore,
        hasNameMismatch,
        reconcileAction,
        marksBySubject,
      };
    });
  }, [
    parsedSheetRows,
    hasHeaderRow,
    columnRoles,
    filteredSubjects,
    includedStudents,
    manualStudentOverrides,
    matchStrategy,
    reconcileActions,
  ]);

  const mismatchRows = useMemo(
    () => importPreviewRows.filter((r) => r.hasNameMismatch),
    [importPreviewRows]
  );

  const filteredPreviewRows = useMemo(() => {
    if (reconcileFilter === "mismatch") {
      return importPreviewRows.filter((r) => r.hasNameMismatch);
    }
    if (reconcileFilter === "exact") {
      return importPreviewRows.filter((r) => r.matchedStudent !== null && !r.hasNameMismatch);
    }
    if (reconcileFilter === "unmatched") {
      return importPreviewRows.filter((r) => r.matchedStudent === null);
    }
    return importPreviewRows;
  }, [importPreviewRows, reconcileFilter]);

  const handleSetAllMismatchesAction = (action: "keep_db" | "update_db") => {
    const next: Record<number, "keep_db" | "update_db"> = { ...reconcileActions };
    mismatchRows.forEach((r) => {
      next[r.rowIdx] = action;
    });
    setReconcileActions(next);
    if (action === "update_db") {
      toast.success(
        `${toBengaliNumber(mismatchRows.length)} জন অমিল নামের শিক্ষার্থীর ডাটাবেস রেকর্ড শিট অনুযায়ী আপডেটের জন্য নির্বাচন করা হয়েছে।`
      );
    } else {
      toast.success("সকল অমিল নামের ক্ষেত্রে ডাটাবেসের বর্তমান নাম বহাল রাখা হয়েছে।");
    }
  };

  const handleImmediateSingleDbUpdate = async (rowIdx: number, studentId: string, newName: string) => {
    if (!studentId || !newName.trim()) return;
    setUpdatingSingleRowIdx(rowIdx);
    try {
      await bulkReconcileStudents([{ studentId, data: { name: newName.trim() } }]);
      setReconcileActions((prev) => ({ ...prev, [rowIdx]: "keep_db" }));
    } finally {
      setUpdatingSingleRowIdx(null);
    }
  };

  const handleDownloadTemplateCSV = () => {
    if (includedStudents.length === 0) {
      toast.error("কোনো শিক্ষার্থী পাওয়া যায়নি!");
      return;
    }

    const headers = ["রোল", "শিক্ষার্থীর নাম", "আইডি", ...filteredSubjects.map((s) => s.name)];
    const csvRows = [headers.join(",")];

    includedStudents.forEach((student) => {
      const studentResults = results.filter((r) => r.student_id === student.id);
      const subjectMarks = filteredSubjects.map((s) => {
        const found = studentResults.find((r) => r.subject_id === s.id);
        return found?.marks !== undefined ? String(found.marks) : "";
      });

      const safeName = `"${String(student.name || "").replace(/"/g, '""')}"`;
      const row = [student.roll, safeName, student.studentUid || "", ...subjectMarks];
      csvRows.push(row.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const clsName = classes.find((c) => c.id === classId)?.name || "class";
    link.href = url;
    link.setAttribute("download", `ফলাফল_টেমপ্লেট_${clsName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("অ্যাপের ধারাবাহিকতা অনুযায়ী টেমপ্লেট শিট ডাউনলোড হয়েছে!");
  };

  const handleCSVFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result;
      if (typeof content === "string") {
        setRawImportText(content);
      }
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const handleConfirmSmartImport = async () => {
    const matchedRows = importPreviewRows.filter((r) => r.matchedStudent !== null);
    if (matchedRows.length === 0) {
      toast.error("ম্যাচ হওয়া কোনো শিক্ষার্থী পাওয়া যায়নি!");
      return;
    }

    const itemsToSave: Partial<Result>[] = [];
    const studentNameUpdates: { studentId: string; data: { name: string } }[] = [];

    matchedRows.forEach((row) => {
      const student = row.matchedStudent;

      // Check if user chose to update database record to match source CSV/sheet name
      if (row.hasNameMismatch && row.reconcileAction === "update_db" && row.sheetName.trim()) {
        studentNameUpdates.push({
          studentId: student.id,
          data: { name: row.sheetName.trim() },
        });
      }

      Object.entries(row.marksBySubject).forEach(([subjectId, markVal]) => {
        if (markVal !== null && !isNaN(markVal)) {
          const resultId = `result-${academicYearId}-${examId}-${classId}-${student.id}-${subjectId}`;
          itemsToSave.push({
            id: resultId,
            institution_id: orgId!,
            student_id: student.id,
            class_id: classId,
            academic_year_id: academicYearId,
            exam_id: examId,
            subject_id: subjectId,
            marks: markVal,
          });
        }
      });
    });

    if (itemsToSave.length === 0 && studentNameUpdates.length === 0) {
      toast.error("কোনো বিষয়ের নম্বর বা ডাটাবেস আপডেট নির্বাচন করা হয়নি!");
      return;
    }

    setIsImportingMarks(true);
    try {
      if (studentNameUpdates.length > 0) {
        await bulkReconcileStudents(studentNameUpdates);
      }

      if (itemsToSave.length > 0) {
        await bulkSaveResults(itemsToSave);
      }

      if (syncAppOrderWithSheet) {
        const sheetOrderedIds = matchedRows.map((r) => r.matchedStudent.id);
        const remainingIds = includedStudents
          .map((s) => s.id)
          .filter((id) => !sheetOrderedIds.includes(id));
        const finalOrder = [...sheetOrderedIds, ...remainingIds];
        await saveResultsConfig(finalOrder, excludedStudentIds, true);
      }

      setIsSmartImportOpen(false);
      setRawImportText("");
    } finally {
      setIsImportingMarks(false);
    }
  };

  const handleMoveUp = useCallback((index: number) => {
    if (index === 0) return;
    const newOrder = includedStudents.map(s => s.id);
    const temp = newOrder[index];
    newOrder[index] = newOrder[index - 1];
    newOrder[index - 1] = temp;
    saveResultsConfig(newOrder, excludedStudentIds);
  }, [includedStudents, excludedStudentIds, saveResultsConfig]);

  const handleMoveDown = useCallback((index: number) => {
    if (index === includedStudents.length - 1) return;
    const newOrder = includedStudents.map(s => s.id);
    const temp = newOrder[index];
    newOrder[index] = newOrder[index + 1];
    newOrder[index + 1] = temp;
    saveResultsConfig(newOrder, excludedStudentIds);
  }, [includedStudents, excludedStudentIds, saveResultsConfig]);

  const handleExclude = useCallback((studentId: string) => {
    const newExcluded = [...excludedStudentIds, studentId];
    const newOrder = studentOrderIds.length > 0 ? studentOrderIds.filter(id => id !== studentId) : [];
    saveResultsConfig(newOrder, newExcluded, true);
  }, [excludedStudentIds, studentOrderIds, saveResultsConfig]);

  const handleInclude = useCallback((studentId: string) => {
    const newExcluded = excludedStudentIds.filter(id => id !== studentId);
    const newOrder = studentOrderIds.length > 0 ? [...includedStudents.map(s => s.id), studentId] : [];
    saveResultsConfig(newOrder, newExcluded, true);
  }, [excludedStudentIds, includedStudents, studentOrderIds, saveResultsConfig]);

  const handleRollChange = useCallback((studentId: string, newRoll: number) => {
    updateStudent(studentId, { roll: newRoll }).then(() => {
      if (studentOrderIds.length > 0) {
        saveResultsConfig([], excludedStudentIds, true);
      }
    }).catch(err => {
      console.error(err);
      toast.error("রোল আপডেট করতে ব্যর্থ হয়েছে!");
    });
  }, [updateStudent, studentOrderIds, excludedStudentIds, saveResultsConfig]);

  const isPublished = useMemo(() => {
    return results.length > 0 && results.every(r => r.status === 'published');
  }, [results]);

  const isHidden = useMemo(() => {
    return results.length > 0 && results.every(r => r.status === 'hidden');
  }, [results]);

  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isHideModalOpen, setIsHideModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const handlePublish = async () => {
    setIsPublishModalOpen(true);
  };

  const confirmPublish = async () => {
    await publishResults(academicYearId, examId, classId);
    setIsPublishModalOpen(false);
  };

  const handleHide = async () => {
    setIsHideModalOpen(true);
  };

  const confirmHide = async () => {
    await hideResults(academicYearId, examId, classId);
    setIsHideModalOpen(false);
  };

  const handleDelete = async () => {
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    await deleteResults(academicYearId, examId, classId);
    setIsDeleteModalOpen(false);
  };

  const allStudentResults = useMemo(() => {
    return includedStudents.map(student => {
      const studentResults = results.filter(r => r.student_id === student.id);
      const totalMarks = studentResults.reduce((sum, r) => sum + r.marks, 0);
      return { studentId: student.id, totalMarks };
    });
  }, [includedStudents, results]);

  const [focusedCell, setFocusedCell] = useState<{ rowIndex: number; colIndex: number } | null>(null);
  const inputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const getCellKey = (rowIndex: number, colIndex: number) => `${rowIndex}-${colIndex}`;

  const moveFocus = (rowDelta: number, colDelta: number) => {
    if (!focusedCell) return;
    const nextRow = Math.max(0, Math.min(includedStudents.length - 1, focusedCell.rowIndex + rowDelta));
    const nextCol = Math.max(0, Math.min(filteredSubjects.length - 1, focusedCell.colIndex + colDelta));
    
    setFocusedCell({ rowIndex: nextRow, colIndex: nextCol });
  };

  useEffect(() => {
    if (focusedCell) {
      const key = getCellKey(focusedCell.rowIndex, focusedCell.colIndex);
      const input = inputRefs.current[key];
      if (input && document.activeElement !== input) {
        input.focus();
        input.select();
      }
    }
  }, [focusedCell]);

  const handleMarkChange = useCallback((studentId: string, subjectId: string, value: string, fullMarks: number) => {
    const marks = Math.min(Number(value), fullMarks);
    const resultId = `result-${academicYearId}-${examId}-${classId}-${studentId}-${subjectId}`;
    saveResult({
      id: resultId,
      institution_id: orgId!,
      student_id: studentId,
      class_id: classId,
      academic_year_id: academicYearId,
      exam_id: examId,
      subject_id: subjectId,
      marks
    });
  }, [academicYearId, examId, classId, orgId, saveResult]);

  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, colIndex: number) => {
    switch (e.key) {
      case "Enter":
        e.preventDefault();
        moveFocus(1, 0);
        break;
      case "Tab":
        e.preventDefault();
        moveFocus(0, e.shiftKey ? -1 : 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        moveFocus(-1, 0);
        break;
      case "ArrowDown":
        e.preventDefault();
        moveFocus(1, 0);
        break;
      case "ArrowLeft":
        if ((e.target as HTMLInputElement).selectionStart === 0) {
          e.preventDefault();
          moveFocus(0, -1);
        }
        break;
      case "ArrowRight":
        if ((e.target as HTMLInputElement).selectionEnd === (e.target as HTMLInputElement).value.length) {
          e.preventDefault();
          moveFocus(0, 1);
        }
        break;
    }
  };

  const handlePaste = (e: React.ClipboardEvent, startRowIndex: number, startColIndex: number) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData("text");
    const rows = pasteData.split(/\r?\n/).filter(row => row.trim().length > 0);
    if (rows.length === 0) return;

    // Auto-detect if pasted data contains student names (non-numeric text columns)
    const sampleCells = rows.slice(0, 3).flatMap((r) => r.split("\t").map((c) => c.trim())).filter(Boolean);
    const hasTextNames = sampleCells.some((cell) => !isNumericMarkCell(cell) && cell.length > 1);

    if (hasTextNames) {
      setRawImportText(pasteData);
      setIsSmartImportOpen(true);
      toast("শিটে শিক্ষার্থীর নাম শনাক্ত হয়েছে! নাম সমন্বয় ও বাল্ক ইমপোর্ট ইউটিলিটি খোলা হয়েছে।", {
        icon: "✨",
      });
      return;
    }

    const itemsToSave: Partial<Result>[] = [];
    rows.forEach((row, rIdx) => {
      const targetRowIndex = startRowIndex + rIdx;
      if (targetRowIndex >= includedStudents.length) return;
      
      const student = includedStudents[targetRowIndex];
      const values = row.split("\t");
      
      values.forEach((val, cIdx) => {
        const targetColIndex = startColIndex + cIdx;
        if (targetColIndex >= filteredSubjects.length) return;
        
        const subject = filteredSubjects[targetColIndex];
        const markValue = toEnglishNumber(val.trim());
        if (markValue !== "" && !isNaN(Number(markValue))) {
          const marks = Math.max(0, Math.min(Number(markValue), subject.fullMarks));
          const resultId = `result-${academicYearId}-${examId}-${classId}-${student.id}-${subject.id}`;
          itemsToSave.push({
            id: resultId,
            institution_id: orgId!,
            student_id: student.id,
            class_id: classId,
            academic_year_id: academicYearId,
            exam_id: examId,
            subject_id: subject.id,
            marks,
          });
        }
      });
    });

    if (itemsToSave.length > 0) {
      bulkSaveResults(itemsToSave);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sticky top-0 z-40 bg-slate-100 dark:bg-[#111C2E] py-3 px-4 -mx-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm mt-0 mb-6">
        
        {academicYearId && examId && classId && (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSmartImportOpen(true)}
                className="h-[42px] px-4 rounded-xl font-bold text-xs sm:text-sm bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                স্মার্ট বাল্ক ইমপোর্ট ও নাম সমন্বয় (Reconcile)
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplateCSV}
                className="h-[42px] px-3.5 rounded-xl font-bold text-xs sm:text-sm bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-emerald-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center gap-1.5 whitespace-nowrap"
                title="অ্যাপের নামের ধারাবাহিকতা অনুযায়ী রেডিমেড এক্সেল/CSV শিট ডাউনলোড করুন"
              >
                <Download className="w-4 h-4" />
                টেমপ্লেট শিট ডাউনলোড
              </button>
              {studentOrderIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => saveResultsConfig([], excludedStudentIds)}
                  className="h-[42px] px-3 rounded-xl font-semibold text-xs bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-all flex items-center gap-1.5 whitespace-nowrap"
                  title="কাস্টম ধারাবাহিকতা মুছে রোল অনুযায়ী সাজান"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  রোল অনুযায়ী সাজান
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-4 h-[42px] flex items-center rounded-full text-xs font-bold ${
                isPublished 
                  ? 'bg-[#22C55E]/10 text-[#22C55E] dark:bg-[#22C55E]/20' 
                  : isHidden 
                  ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' 
                  : 'bg-[#F59E0B]/10 text-[#F59E0B] dark:bg-[#F59E0B]/20'
              } whitespace-nowrap`}>
                {isPublished ? 'প্রকাশিত' : isHidden ? 'গোপন' : 'খসড়া (Draft)'}
              </span>
              {role === 'admin' && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePublish}
                    disabled={isPublished}
                    className={`h-[42px] px-6 rounded-xl font-bold transition-all duration-300 shadow-sm whitespace-nowrap ${isPublished ? 'opacity-50 cursor-not-allowed bg-[#22C55E] text-white' : 'bg-[#0F5C7A] text-white hover:bg-[#0D4D66] dark:bg-[#0F5C7A] dark:hover:bg-[#0F5C7A]/80'}`}
                  >
                    {isPublished ? 'প্রকাশিত' : 'ফলাফল প্রকাশ করুন'}
                  </button>
                  {isPublished && (
                    <button
                      onClick={handleHide}
                      className="h-[42px] w-[42px] flex items-center justify-center text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors bg-white dark:bg-slate-800 dark:text-slate-300"
                      title="ফলাফল গোপন করুন"
                    >
                      <EyeOff className="w-5 h-5" />
                    </button>
                  )}
                  <button
                    onClick={handleDelete}
                    className="h-[42px] w-[42px] flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors bg-white dark:bg-slate-800 dark:text-slate-300"
                    title="ফলাফল ডিলিট করুন"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="card-premium p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <ClassSelect
          value={academicYearId}
          onChange={(val) => setAcademicYearId(val)}
          options={academicYears.map(ay => ({ id: ay.id, name: formatAcademicYear(ay) }))}
          placeholder="শিক্ষাবর্ষ নির্বাচন করুন"
          title="শিক্ষাবর্ষ নির্বাচন"
          className="w-full"
        />
        <ClassSelect
          value={examId}
          onChange={(val) => setExamId(val)}
          options={exams.filter(e => e.academicYearId === academicYearId).map(e => ({ id: e.id, name: e.name }))}
          placeholder="পরীক্ষা নির্বাচন করুন"
          title="পরীক্ষা নির্বাচন"
          disabled={!academicYearId}
          className="w-full"
        />
        <ClassSelect
          value={classId}
          onChange={(val) => setClassId(val)}
          classes={classes}
          placeholder="শ্রেণি নির্বাচন করুন"
          title="শ্রেণি নির্বাচন"
          className="w-full"
        />
      </div>

      {classId && examId && academicYearId && (
        <div className="space-y-4">
          {/* Quick Helper Banner for Mismatched Sheet Orders & Bulk Reconciliation */}
          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                <span className="font-bold text-emerald-800 dark:text-emerald-300">
                  এক্সেল/CSV শিটের সাথে অ্যাপের নামের ধারাবাহিকতা বা বানান মিলছে না?
                </span>{" "}
                আপনার শিটের নামের কলামসহ নম্বরগুলো{" "}
                <button
                  type="button"
                  onClick={() => setIsSmartImportOpen(true)}
                  className="font-bold underline text-[#0F5C7A] dark:text-emerald-400 hover:text-emerald-700"
                >
                  বাল্ক নাম সমন্বয় ও ইমপোর্ট ইউটিলিটি
                </button>{" "}
                তে পেস্ট বা আপলোড করুন—এটি স্বয়ংক্রিয়ভাবে নামের অমিলগুলো হাইলাইট করবে এবং ইমপোর্টের সময় এক ক্লিকে ডাটাবেসের নাম শিট অনুযায়ী আপডেট বা নিশ্চিত করার সুবিধা দেবে।
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsSmartImportOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F5C7A] text-white hover:bg-[#0D4D66] shrink-0 transition-colors"
            >
              নাম সমন্বয় ও ইমপোর্ট করুন
            </button>
          </div>

          <div className="card-premium p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="overflow-x-auto">
              <div style={{ minWidth: `${16 + 64 + 32 + filteredSubjects.length * 24 + 20 + 20 + 20 + 32 + 20}rem` }}>
                {/* Header */}
                <div className="flex bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20">
                  <div className="w-16 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center sticky left-0 bg-slate-100 dark:bg-slate-900 z-30">
                    রোল
                  </div>
                  <div className="w-64 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center sticky left-16 bg-slate-100 dark:bg-slate-900 z-30">
                    নাম ও অ্যাকশন
                  </div>
                  <div className="w-32 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center bg-slate-100 dark:bg-slate-900">
                    আইডি
                  </div>
                  {filteredSubjects.map(s => (
                    <div key={s.id} className="w-24 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center text-center">
                      {s.name}
                    </div>
                  ))}
                  <div className="w-20 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center">
                    মোট
                  </div>
                  <div className="w-20 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center">
                    পূর্ণমান
                  </div>
                  <div className="w-20 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center">
                    শতকরা
                  </div>
                  <div className="w-32 py-3 px-3 border-r border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center">
                    বিভাগ
                  </div>
                  <div className="w-20 py-3 px-3 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase tracking-wider flex items-center justify-center">
                    মেধাক্রম
                  </div>
                </div>

                {/* Student List */}
                <div className="flex flex-col">
                  {includedStudents.map((student, index) => (
                    <ResultRow
                      key={student.id}
                      index={index}
                      student={student}
                      results={results}
                      filteredSubjects={filteredSubjects}
                      allStudentResults={allStudentResults}
                      handleMarkChange={handleMarkChange}
                      handleKeyDown={handleKeyDown}
                      handlePaste={handlePaste}
                      setFocusedCell={setFocusedCell}
                      inputRefs={inputRefs}
                      getCellKey={getCellKey}
                      handleMoveUp={handleMoveUp}
                      handleMoveDown={handleMoveDown}
                      handleExclude={handleExclude}
                      handleRollChange={handleRollChange}
                      isLast={index === includedStudents.length - 1}
                      gradingSystem={gradingSystem}
                      strictFailing={strictFailing}
                      defaultPassMark={defaultPassMark}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
              <div>মোট শিক্ষার্থী: {toBengaliNumber(includedStudents.length)} জন</div>
            </div>
          </div>

          {excludedStudents.length > 0 && (
            <div className="card-premium p-6 border-rose-100 dark:border-rose-950/60 bg-rose-50/20 dark:bg-rose-950/20 mt-4 -mx-4 sm:-mx-6 lg:mx-0 lg:-mt-2">
              <h3 className="text-sm font-bold text-rose-800 dark:text-rose-400 mb-3 flex items-center gap-2">
                <UserMinus className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                বাদ দেওয়া বা পরীক্ষায় অনুপস্থিত শিক্ষার্থীদের তালিকা
              </h3>
              <div className="flex flex-wrap gap-2">
                {excludedStudents.map(student => (
                  <div key={student.id} className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/50 rounded-lg shadow-sm text-sm">
                    <span className="font-bold text-rose-700 dark:text-rose-400">রোল {student.roll}</span>
                    <span className="text-slate-700 dark:text-slate-200">{student.name}</span>
                    <button
                      onClick={() => handleInclude(student.id)}
                      className="p-1 hover:bg-rose-50 dark:hover:bg-rose-900/30 text-emerald-600 dark:text-emerald-400 rounded-md transition-colors"
                      title="পুনরায় রেজাল্ট শীটে যুক্ত করুন"
                    >
                      <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SMART BULK IMPORT & BULK RECONCILIATION UTILITY MODAL */}
      {isSmartImportOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700 animate-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/60">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    বাল্ক নাম সমন্বয় ও স্মার্ট ফলাফল ইমপোর্ট ইউটিলিটি (Bulk Reconciliation Utility)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    বাহ্যিক CSV বা এক্সেল শিটের সাথে ডাটাবেসের নামের অমিলগুলো চিহ্নিত করুন এবং ইমপোর্ট করার সময় ম্যানুয়ালি নিশ্চিত করুন অথবা ডাটাবেসের নাম শিট অনুযায়ী আপডেট করুন।
                  </p>
                </div>
                <button
                  onClick={() => setIsSmartImportOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
                {/* Step 1: Paste or Upload */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      ১. এক্সেল / গুগল শিট থেকে পুরো টেবিল (নাম ও নম্বরসহ) কপি করে পেস্ট করুন অথবা CSV আপলোড করুন:
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        CSV ফাইল আপলোড করুন
                        <input
                          type="file"
                          accept=".csv,.tsv,.txt"
                          onChange={handleCSVFileUpload}
                          className="hidden"
                        />
                      </label>
                      {rawImportText && (
                        <button
                          type="button"
                          onClick={() => setRawImportText("")}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
                        >
                          মুছে ফেলুন
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    value={rawImportText}
                    onChange={(e) => setRawImportText(e.target.value)}
                    placeholder={`উদাহরণ (এক্সেল বা গুগল শিট থেকে সরাসরি কপি করে এখানে Ctrl+V চাপুন):\nরোল\tনাম\t${filteredSubjects.map((s) => s.name).join("\t")}\n১\tমোঃ আব্দুল্লাহ\t৮৫\t৭৮\n২\tমাহমুদুল হাসান\t৯২\t৮৮`}
                    className="w-full h-24 text-xs sm:text-sm font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl p-3.5 text-slate-800 dark:text-slate-100 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 outline-none resize-y"
                  />
                </div>

                {parsedSheetRows.length > 0 && (
                  <>
                    {/* Step 2: Matching Strategy & Options */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            ছাত্র মেলানোর পদ্ধতি (Matching Mode):
                          </label>
                          <select
                            value={matchStrategy}
                            onChange={(e) => setMatchStrategy(e.target.value as MatchStrategy)}
                            className="w-full text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3 outline-none focus:border-[#0F5C7A]"
                          >
                            <option value="name_priority">
                              নাম অনুযায়ী মিলান (প্রস্তাবিত — শিটের ক্রম ও রোল ভিন্ন হলে)
                            </option>
                            <option value="name_or_roll">
                              নাম ও রোল উভয় মিলিয়ে খুঁজুন
                            </option>
                            <option value="roll_only">
                              শুধুমাত্র রোল বা আইডি অনুযায়ী মিলান
                            </option>
                          </select>
                        </div>

                        <div className="space-y-2 pt-1">
                          <label className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={hasHeaderRow}
                              onChange={(e) => setHasHeaderRow(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A]"
                            />
                            <span>প্রথম সারিটি শিরোনাম (Header Row: রোল, নাম, বিষয়ের নাম ইত্যাদি)</span>
                          </label>

                          <label className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={syncAppOrderWithSheet}
                              onChange={(e) => setSyncAppOrderWithSheet(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                            />
                            <span>
                              শিটের নামের ধারাবাহিকতা অনুযায়ী অ্যাপের রেজাল্ট শিটের নামের ক্রমও সাজিয়ে নিন
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* Column Role Selector */}
                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                          ২. আপনার শিটের কলামগুলোর পরিচয় যাচাই করুন (প্রয়োজনে পরিবর্তন করুন):
                        </label>
                        <div className="flex flex-wrap gap-2.5">
                          {Array.from({
                            length: Math.max(...parsedSheetRows.map((r) => r.length)),
                          }).map((_, colIdx) => {
                            const headerSample = parsedSheetRows[0]?.[colIdx] || `কলাম ${colIdx + 1}`;
                            const currentRole = columnRoles[colIdx] || "ignore";
                            return (
                              <div
                                key={colIdx}
                                className="flex flex-col bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 min-w-[140px]"
                              >
                                <span className="text-[11px] font-bold text-slate-400 truncate mb-1">
                                  কলাম {toBengaliNumber(colIdx + 1)}: {headerSample}
                                </span>
                                <select
                                  value={currentRole}
                                  onChange={(e) =>
                                    setColumnRoles((prev) => ({
                                      ...prev,
                                      [colIdx]: e.target.value as ColumnRole,
                                    }))
                                  }
                                  className="text-xs font-bold text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-2 outline-none focus:border-[#0F5C7A]"
                                >
                                  <option value="ignore">-- বাদ দিন --</option>
                                  <option value="name">শিক্ষার্থীর নাম (Name)</option>
                                  <option value="roll">রোল নম্বর (Roll)</option>
                                  <option value="uid">শিক্ষার্থী আইডি (ID)</option>
                                  {filteredSubjects.map((sub) => (
                                    <option key={sub.id} value={`subject:${sub.id}`}>
                                      বিষয়: {sub.name} (পূর্ণমান {toBengaliNumber(sub.fullMarks)})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Step 3: BULK RECONCILIATION UTILITY PANEL (HIGHLIGHT MISMATCHES & DB UPDATE ACTIONS) */}
                    {mismatchRows.length > 0 && (
                      <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border-2 border-amber-300 dark:border-amber-700/70 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <div>
                              <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                                বাল্ক নাম সমন্বয় সতর্কতা: {toBengaliNumber(mismatchRows.length)} জন শিক্ষার্থীর নামের বানানে পার্থক্য পাওয়া গেছে!
                              </h4>
                              <p className="text-xs text-amber-800/90 dark:text-amber-300/80 mt-0.5">
                                আমদানি করা ফাইলের নামের সাথে ডাটাবেসের নামের সামান্য অমিল রয়েছে। আপনি চাইলে নিচের বাটন ব্যবহার করে এক ক্লিকে ডাটাবেসের নাম শিট অনুযায়ী আপডেট করতে পারেন অথবা শুধু মিল নিশ্চিত করে ডাটাবেসের বর্তমান নাম বহাল রাখতে পারেন।
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSetAllMismatchesAction("update_db")}
                              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F5C7A] text-white hover:bg-[#0D4D66] transition-all shadow-xs"
                            >
                              সব অমিল নাম ডাটাবেসে শিট অনুযায়ী আপডেট করুন ({toBengaliNumber(mismatchRows.length)})
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetAllMismatchesAction("keep_db")}
                              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 hover:bg-amber-100/60 transition-all"
                            >
                              ডাটাবেসের বর্তমান নাম বহাল রাখুন
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Step 4: Filter Tabs & Interactive Reconciliation Table */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReconcileFilter("all")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              reconcileFilter === "all"
                                ? "bg-[#0F5C7A] text-white shadow-xs"
                                : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                            }`}
                          >
                            সবগুলো সারি ({toBengaliNumber(importPreviewRows.length)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setReconcileFilter("mismatch")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                              reconcileFilter === "mismatch"
                                ? "bg-amber-600 text-white shadow-xs"
                                : "bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 hover:bg-amber-200/70"
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            নামের অমিল ({toBengaliNumber(mismatchRows.length)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setReconcileFilter("exact")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              reconcileFilter === "exact"
                                ? "bg-emerald-600 text-white shadow-xs"
                                : "bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200/70"
                            }`}
                          >
                            হুবহু মিল (
                            {toBengaliNumber(
                              importPreviewRows.filter(
                                (r) => r.matchedStudent !== null && !r.hasNameMismatch
                              ).length
                            )}
                            )
                          </button>
                          {importPreviewRows.some((r) => r.matchedStudent === null) && (
                            <button
                              type="button"
                              onClick={() => setReconcileFilter("unmatched")}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                reconcileFilter === "unmatched"
                                  ? "bg-rose-600 text-white shadow-xs"
                                  : "bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 hover:bg-rose-200/70"
                              }`}
                            >
                              মিল পাওয়া যায়নি (
                              {toBengaliNumber(
                                importPreviewRows.filter((r) => r.matchedStudent === null).length
                              )}
                              )
                            </button>
                          )}
                        </div>

                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          ডাটাবেস নাম আপডেটের জন্য নির্বাচিত:{" "}
                          <span className="text-[#0F5C7A] dark:text-emerald-400">
                            {toBengaliNumber(
                              importPreviewRows.filter(
                                (r) => r.hasNameMismatch && r.reconcileAction === "update_db"
                              ).length
                            )}{" "}
                            জন
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <div className="overflow-x-auto max-h-96">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead className="bg-slate-100 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                              <tr>
                                <th className="py-2.5 px-3 font-bold text-slate-600 dark:text-slate-300">
                                  উৎস ফাইলের নাম (CSV / শিট)
                                </th>
                                <th className="py-2.5 px-3 font-bold text-slate-600 dark:text-slate-300">
                                  ডাটাবেসের শিক্ষার্থী (ম্যাচিং ও পরিবর্তন)
                                </th>
                                <th className="py-2.5 px-3 font-bold text-slate-600 dark:text-slate-300">
                                  নাম সমন্বয় সিদ্ধান্ত (Reconciliation Action)
                                </th>
                                {filteredSubjects.map((sub) => (
                                  <th
                                    key={sub.id}
                                    className="py-2.5 px-3 font-bold text-slate-600 dark:text-slate-300 text-center"
                                  >
                                    {sub.name}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                              {filteredPreviewRows.map((row) => (
                                <tr
                                  key={row.rowIdx}
                                  className={
                                    !row.matchedStudent
                                      ? "bg-rose-50/50 dark:bg-rose-950/25"
                                      : row.hasNameMismatch
                                      ? "bg-amber-50/60 dark:bg-amber-950/25 hover:bg-amber-50/90"
                                      : "bg-white dark:bg-slate-800 hover:bg-slate-50/80"
                                  }
                                >
                                  {/* Source File Name */}
                                  <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-100">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span
                                        className={`font-bold ${
                                          row.hasNameMismatch
                                            ? "text-amber-900 dark:text-amber-300 underline decoration-amber-400 decoration-wavy"
                                            : ""
                                        }`}
                                      >
                                        {row.sheetName || (
                                          <span className="text-slate-400 italic">নাম নেই</span>
                                        )}
                                      </span>
                                      {row.hasNameMismatch && (
                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-200/80 dark:bg-amber-800/60 text-amber-900 dark:text-amber-200">
                                          অমিল চিহ্নিত
                                        </span>
                                      )}
                                    </div>
                                    {(row.sheetRollRaw || row.sheetUid) && (
                                      <div className="text-[11px] text-slate-500 mt-0.5">
                                        {row.sheetRollRaw && `শিট রোল: ${row.sheetRollRaw}`}{" "}
                                        {row.sheetUid && `(আইডি: ${row.sheetUid})`}
                                      </div>
                                    )}
                                  </td>

                                  {/* Matched Database Student */}
                                  <td className="py-3 px-3">
                                    <select
                                      value={
                                        manualStudentOverrides[row.rowIdx] === "__skip__"
                                          ? "__skip__"
                                          : row.matchedStudent?.id || "__skip__"
                                      }
                                      onChange={(e) =>
                                        setManualStudentOverrides((prev) => ({
                                          ...prev,
                                          [row.rowIdx]: e.target.value,
                                        }))
                                      }
                                      className="w-full max-w-xs text-xs font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-1.5 px-2.5 text-slate-800 dark:text-slate-100 outline-none focus:border-[#0F5C7A]"
                                    >
                                      <option value="__skip__">-- এই সারি বাদ দিন (মিল নেই) --</option>
                                      {includedStudents.map((stu) => (
                                        <option key={stu.id} value={stu.id}>
                                          রোল {toBengaliNumber(stu.roll)} — {stu.name}
                                        </option>
                                      ))}
                                    </select>

                                    {row.hasNameMismatch && row.matchedStudent && (
                                      <div className="mt-1.5 p-2 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800/60 text-[11px] space-y-0.5">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-slate-500">ডাটাবেস নাম:</span>
                                          <span className="font-bold text-slate-800 dark:text-slate-200">
                                            {row.matchedStudent.name}
                                          </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-slate-500">উৎস ফাইল (CSV):</span>
                                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                            {row.sheetName}
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </td>

                                  {/* Reconciliation Action Column */}
                                  <td className="py-3 px-3">
                                    {row.matchedStudent ? (
                                      row.hasNameMismatch ? (
                                        <div className="flex flex-col gap-1.5 min-w-[210px]">
                                          <div className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReconcileActions((prev) => ({
                                                  ...prev,
                                                  [row.rowIdx]: "keep_db",
                                                }))
                                              }
                                              className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold border transition-all ${
                                                row.reconcileAction === "keep_db"
                                                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                                              }`}
                                              title="মিল নিশ্চিত করুন এবং ডাটাবেসের বর্তমান নাম অপরিবর্তিত রাখুন"
                                            >
                                              মিল নিশ্চিত (DB নাম রাখুন)
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReconcileActions((prev) => ({
                                                  ...prev,
                                                  [row.rowIdx]: "update_db",
                                                }))
                                              }
                                              className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold border transition-all ${
                                                row.reconcileAction === "update_db"
                                                  ? "bg-[#0F5C7A] text-white border-[#0F5C7A] shadow-xs"
                                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                                              }`}
                                              title="ইমপোর্টের সময় ডাটাবেসের নাম পরিবর্তন করে শিটের নামের মতো করুন"
                                            >
                                              ডাটাবেস নাম আপডেট
                                            </button>
                                          </div>
                                          <button
                                            type="button"
                                            disabled={updatingSingleRowIdx === row.rowIdx}
                                            onClick={() =>
                                              handleImmediateSingleDbUpdate(
                                                row.rowIdx,
                                                row.matchedStudent.id,
                                                row.sheetName
                                              )
                                            }
                                            className="text-[11px] font-bold text-[#0F5C7A] dark:text-emerald-400 hover:underline text-left"
                                          >
                                            {updatingSingleRowIdx === row.rowIdx
                                              ? "ডাটাবেসে আপডেট হচ্ছে..."
                                              : "↻ এখনই ডাটাবেসে এই নামটি আপডেট করুন"}
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          হুবহু মিল (সমন্বিত)
                                        </span>
                                      )
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300">
                                        ড্রপডাউন থেকে ছাত্র নির্বাচন করুন
                                      </span>
                                    )}
                                  </td>

                                  {/* Subject Marks Preview */}
                                  {filteredSubjects.map((sub) => {
                                    const mark = row.marksBySubject[sub.id];
                                    return (
                                      <td
                                        key={sub.id}
                                        className="py-3 px-3 text-center font-bold text-slate-700 dark:text-slate-200"
                                      >
                                        {mark !== null && mark !== undefined ? (
                                          toBengaliNumber(mark)
                                        ) : (
                                          <span className="text-slate-300 dark:text-slate-600">-</span>
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTemplateCSV}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F5C7A] dark:text-emerald-400 hover:underline"
                >
                  <Download className="w-4 h-4" />
                  অ্যাপের নামের ক্রম অনুযায়ী খালি টেমপ্লেট ডাউনলোড করুন
                </button>
                <div className="flex items-center gap-3 ml-auto">
                  <button
                    type="button"
                    onClick={() => setIsSmartImportOpen(false)}
                    className="px-5 py-2.5 rounded-xl font-bold text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    বাতিল
                  </button>
                  <button
                    type="button"
                    disabled={
                      isImportingMarks ||
                      importPreviewRows.filter((r) => r.matchedStudent !== null).length === 0
                    }
                    onClick={handleConfirmSmartImport}
                    className="px-6 py-2.5 rounded-xl font-bold text-sm bg-[#0F5C7A] text-white hover:bg-[#0D4D66] disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isImportingMarks
                      ? "সংরক্ষণ হচ্ছে..."
                      : `${toBengaliNumber(
                          importPreviewRows.filter((r) => r.matchedStudent !== null).length
                        )} জনের নম্বর ইমপোর্ট ও সমন্বয় সংরক্ষণ করুন`}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {isPublishModalOpen && (
        <ConfirmationDialog
          isOpen={isPublishModalOpen}
          onClose={() => setIsPublishModalOpen(false)}
          onConfirm={confirmPublish}
          title="ফলাফল প্রকাশ করুন"
          message="আপনি কি নিশ্চিত যে আপনি এই ফলাফলটি প্রকাশ করতে চান? একবার প্রকাশিত হলে এটি সবার জন্য দৃশ্যমান হবে।"
        />
      )}
      {isHideModalOpen && (
        <ConfirmationDialog
          isOpen={isHideModalOpen}
          onClose={() => setIsHideModalOpen(false)}
          onConfirm={confirmHide}
          title="ফলাফল গোপন করুন"
          message="আপনি কি নিশ্চিত যে আপনি এই ফলাফলটি গোপন করতে চান? গোপন করলে এটি আর সাধারণ ব্যবহারকারীদের জন্য দৃশ্যমান থাকবে না।"
        />
      )}
      {isDeleteModalOpen && (
        <ConfirmationDialog
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={confirmDelete}
          title="ফলাফল ডিলিট করুন"
          message="আপনি কি নিশ্চিত যে আপনি এই ফলাফলটি ডিলিট করতে চান? এই প্রক্রিয়াটি বাতিল করা যাবে না।"
        />
      )}
    </div>
  );
};

const ResultCell = React.memo(({ 
  studentId, 
  subject, 
  rowIndex, 
  colIdx, 
  initialMark, 
  handleMarkChange, 
  handleKeyDown, 
  handlePaste, 
  setFocusedCell, 
  inputRefs, 
  getCellKey 
}: any) => {
  const [localValue, setLocalValue] = useState(initialMark);

  useEffect(() => {
    setLocalValue(initialMark);
  }, [initialMark]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalValue(e.target.value);
  };

  const handleBlur = () => {
    if (localValue !== initialMark) {
      handleMarkChange(studentId, subject.id, localValue, subject.fullMarks);
    }
  };

  const isBelowPass = localValue !== "" && Number(localValue) < subject.passMarks;

  return (
    <div className="w-24 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center p-0">
      <input
        ref={(el) => { inputRefs.current[getCellKey(rowIndex, colIdx)] = el; }}
        type="text"
        inputMode="numeric"
        value={localValue}
        onChange={(e) => setLocalValue(toEnglishNumber(e.target.value))}
        onBlur={handleBlur}
        onKeyDown={(e) => handleKeyDown(e, rowIndex, colIdx)}
        onPaste={(e) => handlePaste(e, rowIndex, colIdx)}
        onFocus={() => setFocusedCell({ rowIndex, colIndex: colIdx })}
        className={`w-full h-full text-center focus:outline-none focus:ring-2 focus:ring-[#0F5C7A]/50 transition-all ${
          isBelowPass 
            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-bold" 
            : "bg-transparent text-slate-800 dark:text-slate-100"
        }`}
        placeholder="-"
      />
    </div>
  );
});

const ResultRow = React.memo(({ 
  index, 
  student, 
  results, 
  filteredSubjects, 
  allStudentResults, 
  handleMarkChange, 
  handleKeyDown, 
  handlePaste, 
  setFocusedCell, 
  inputRefs, 
  getCellKey,
  handleMoveUp,
  handleMoveDown,
  handleExclude,
  handleRollChange,
  isLast,
  gradingSystem,
  strictFailing,
  defaultPassMark
}: any) => {
  const [localRoll, setLocalRoll] = useState(String(student.roll));
  
  useEffect(() => {
    setLocalRoll(String(student.roll));
  }, [student.roll]);

  const handleRollBlur = () => {
    const newRoll = Number(toEnglishNumber(localRoll));
    if (!isNaN(newRoll) && newRoll > 0 && newRoll !== student.roll) {
      handleRollChange(student.id, newRoll);
    } else {
      setLocalRoll(String(student.roll));
    }
  };

  const studentResults = useMemo(() => results.filter((r: any) => r.student_id === student.id), [results, student.id]);
  const { totalMarks, totalFullMarks, percentage, grade, rank } = calculateResultMetrics(studentResults, filteredSubjects, allStudentResults, gradingSystem, strictFailing, defaultPassMark, student.id);

  return (
    <div className="flex border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
      <div className="w-16 py-3 px-1 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center font-bold text-slate-600 dark:text-slate-200 sticky left-0 bg-white dark:bg-[#111C2E] z-10 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/80">
        <input 
          type="text"
          inputMode="numeric"
          value={localRoll}
          onChange={(e) => setLocalRoll(e.target.value)}
          onBlur={handleRollBlur}
          className="w-full h-full text-center bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0F5C7A]/50 rounded"
          title="রোল নাম্বার পরিবর্তন করুন"
        />
      </div>
      <div className="w-64 py-3 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center font-medium text-slate-800 dark:text-slate-100 sticky left-16 bg-white dark:bg-[#111C2E] z-10 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/80 gap-2">
        <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={() => handleMoveUp(index)}
            disabled={index === 0}
            className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-500 dark:text-slate-400 disabled:opacity-30 disabled:hover:bg-transparent"
            title="উপরে নিন"
          >
            <ChevronUp className="w-3 h-3" />
          </button>
          <button 
            onClick={() => handleMoveDown(index)}
            disabled={isLast}
            className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-500 dark:text-slate-400 disabled:opacity-30 disabled:hover:bg-transparent"
            title="নিচে নিন"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
        <div className="flex-1 truncate">{student.name}</div>
        <button 
          onClick={() => handleExclude(student.id)}
          className="p-1 opacity-0 group-hover:opacity-100 hover:bg-rose-100 dark:hover:bg-rose-950/40 text-rose-500 rounded transition-all shrink-0"
          title="রেজাল্ট শীট থেকে বাদ দিন"
        >
          <UserMinus className="w-4 h-4" />
        </button>
      </div>
      <div className="w-32 py-3 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-50/30 dark:bg-slate-800/30">
        {student.studentUid || "N/A"}
      </div>
      {filteredSubjects.map((s: any, colIdx: number) => {
        const mark = studentResults.find((r: any) => r.subject_id === s.id)?.marks ?? "";
        return (
          <ResultCell
            key={s.id}
            studentId={student.id}
            subject={s}
            rowIndex={index}
            colIdx={colIdx}
            initialMark={mark}
            handleMarkChange={handleMarkChange}
            handleKeyDown={handleKeyDown}
            handlePaste={handlePaste}
            setFocusedCell={setFocusedCell}
            inputRefs={inputRefs}
            getCellKey={getCellKey}
          />
        );
      })}
      <div className="w-20 py-3 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-800/40">
        {totalMarks}
      </div>
      <div className="w-20 py-3 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 text-sm">
        {totalFullMarks}
      </div>
      <div className="w-20 py-3 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-medium">
        {percentage}%
      </div>
      <div className="w-32 py-3 px-3 border-r border-slate-200 dark:border-slate-800 flex items-center justify-center font-bold text-[#0F5C7A] dark:text-[#38BDF8]">
        {grade}
      </div>
      <div className="w-20 py-3 px-3 flex items-center justify-center font-black text-slate-900 dark:text-slate-100">
        {rank}
      </div>
    </div>
  );
});

export default ResultEntry;

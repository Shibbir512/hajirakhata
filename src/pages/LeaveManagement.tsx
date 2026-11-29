import React, { useState, useMemo, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { useClasses } from "../hooks/useClasses";
import { useStudents } from "../hooks/useStudents";
import { useLeaves, LeaveRecord } from "../hooks/useLeaves";
import {
  CalendarDays,
  Plus,
  List,
  Trash2,
  Edit,
  CheckCircle,
  X,
  Search,
  Clock,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  CheckSquare
} from "lucide-react";
import {
  toBengaliNumber,
  toBengaliDate,
  getTodayISO,
  toEnglishNumber,
  normalizeDateToISO,
  isLeaveActiveNow
} from "../utils/dateFormatter";
import clsx from "clsx";
import toast from "react-hot-toast";
import { createPortal } from "react-dom";
import AttendanceNavTabs from "../components/AttendanceNavTabs";
import { ClassSelect } from "../components/ClassSelect";

const addDaysToISO = (dateISO: string, days: number): string => {
  const normalized = normalizeDateToISO(dateISO) || getTodayISO();
  const [y, m, d] = normalized.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const addHoursToDateTime = (
  dateISO: string,
  timeStr: string,
  hoursToAdd: number
): { date: string; time: string } => {
  const normalized = normalizeDateToISO(dateISO) || getTodayISO();
  const [y, m, d] = normalized.split("-").map(Number);
  const [hh, min] = (timeStr || "12:00").split(":").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, (hh || 0) + hoursToAdd, min || 0);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  const newHH = String(dt.getHours()).padStart(2, "0");
  const newMin = String(dt.getMinutes()).padStart(2, "0");
  return {
    date: `${yyyy}-${mm}-${dd}`,
    time: `${newHH}:${newMin}`
  };
};

const isStartBeforeOrEqualEnd = (
  sDate: string,
  sTime: string,
  eDate: string,
  eTime: string
): boolean => {
  const normS = normalizeDateToISO(sDate);
  const normE = normalizeDateToISO(eDate);
  if (!normS || !normE) return false;
  const startKey = `${normS}T${sTime || "00:00"}`;
  const endKey = `${normE}T${eTime || "23:59"}`;
  return startKey <= endKey;
};

const checkHasRemovedDates = (
  oldLeaves: LeaveRecord[],
  newStartDate: string,
  newEndDate: string,
  newStatus?: string
): boolean => {
  const normNewStart = normalizeDateToISO(newStartDate);
  const normNewEnd = normalizeDateToISO(newEndDate);
  if (!normNewStart || !normNewEnd) return false;

  return oldLeaves.some((old) => {
    const oldStart = normalizeDateToISO(old.startDate || old.date);
    const oldEnd = normalizeDateToISO(old.endDate || old.date);
    if (!oldStart || !oldEnd) return false;
    if (newStatus === "rejected") return true;
    return normNewStart > oldStart || normNewEnd < oldEnd;
  });
};

interface EditModalState {
  mode: "single" | "bulk";
  targetLeaves: LeaveRecord[];
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  note: string;
  keepIndividualNotes: boolean;
  status: "pending" | "approved" | "rejected";
  revertRemovedDates: boolean;
}

const LeaveManagement: React.FC = () => {
  const { user, orgId, role } = useAuth();
  const { classes } = useClasses(orgId, user, role);
  const { students } = useStudents(orgId, user, role);
  const {
    leaves,
    addLeaves,
    updateLeave,
    bulkUpdateLeaves,
    deleteLeave,
    bulkDeleteLeaves,
    syncAllLeaves,
    isSyncing
  } = useLeaves(orgId, user);

  const [activeTab, setActiveTab] = useState<"today" | "add" | "view">("today");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [startDate, setStartDate] = useState<string>(getTodayISO());
  const [startTime, setStartTime] = useState<string>("06:00");
  const [endDate, setEndDate] = useState<string>(getTodayISO());
  const [endTime, setEndTime] = useState<string>("23:59");
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [studentNotes, setStudentNotes] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState("");

  // Track leaves added/updated in current session for instant editing inside the "add" tab
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Set<string>>(new Set());
  const [selectedAddTabLeaveIds, setSelectedAddTabLeaveIds] = useState<Set<string>>(new Set());
  const [selectedViewTabLeaveIds, setSelectedViewTabLeaveIds] = useState<Set<string>>(new Set());

  // View Tab Filters & Inline Bulk Edit Controls
  const [viewClassId, setViewClassId] = useState<string>("");
  const [viewSearchQuery, setViewSearchQuery] = useState("");
  const [viewStatusFilter, setViewStatusFilter] = useState<string>("all");
  const [inlineBulkStartDate, setInlineBulkStartDate] = useState<string>(getTodayISO());
  const [inlineBulkStartTime, setInlineBulkStartTime] = useState<string>("06:00");
  const [inlineBulkEndDate, setInlineBulkEndDate] = useState<string>(getTodayISO());
  const [inlineBulkEndTime, setInlineBulkEndTime] = useState<string>("23:59");
  const [inlineBulkStatus, setInlineBulkStatus] = useState<"unchanged" | "approved" | "pending" | "rejected">("unchanged");
  const [isApplyingInlineBulk, setIsApplyingInlineBulk] = useState(false);

  // Sync inline bulk form defaults when selection changes in the Leave List tab
  useEffect(() => {
    if (selectedViewTabLeaveIds.size > 0) {
      const firstId = Array.from(selectedViewTabLeaveIds)[0];
      const firstLeave = leaves.find((l) => l.id === firstId);
      if (firstLeave) {
        setInlineBulkStartDate(normalizeDateToISO(firstLeave.startDate || firstLeave.date) || getTodayISO());
        setInlineBulkStartTime(firstLeave.startTime || "06:00");
        setInlineBulkEndDate(normalizeDateToISO(firstLeave.endDate || firstLeave.date) || getTodayISO());
        setInlineBulkEndTime(firstLeave.endTime || "23:59");
      }
    }
  }, [selectedViewTabLeaveIds.size]);

  // Auto-sync on mount silently to repair any missed attendance updates
  useEffect(() => {
    if (orgId && leaves.length > 0) {
      syncAllLeaves(true).catch((err) => console.warn("Silent leave sync skipped:", err));
    }
  }, [orgId, leaves.length > 0]);

  // Unified Edit Modal & Delete Modal State
  const [editModal, setEditModal] = useState<EditModalState | null>(null);
  const [deletingLeave, setDeletingLeave] = useState<LeaveRecord | null>(null);
  const [bulkDeletingIds, setBulkDeletingIds] = useState<string[] | null>(null);

  const openSingleEditModal = (leave: LeaveRecord) => {
    setEditModal({
      mode: "single",
      targetLeaves: [leave],
      startDate: normalizeDateToISO(leave.startDate || leave.date) || getTodayISO(),
      startTime: leave.startTime || "06:00",
      endDate: normalizeDateToISO(leave.endDate || leave.date) || getTodayISO(),
      endTime: leave.endTime || "23:59",
      note: leave.note || "",
      keepIndividualNotes: false,
      status: (leave.status as any) || "approved",
      revertRemovedDates: true
    });
  };

  const openBulkEditModal = (targetLeaves: LeaveRecord[]) => {
    if (targetLeaves.length === 0) return;
    if (targetLeaves.length === 1) {
      openSingleEditModal(targetLeaves[0]);
      return;
    }
    const first = targetLeaves[0];
    setEditModal({
      mode: "bulk",
      targetLeaves,
      startDate: normalizeDateToISO(first.startDate || first.date) || getTodayISO(),
      startTime: first.startTime || "06:00",
      endDate: normalizeDateToISO(first.endDate || first.date) || getTodayISO(),
      endTime: first.endTime || "23:59",
      note: "",
      keepIndividualNotes: true,
      status: (first.status as any) || "approved",
      revertRemovedDates: true
    });
  };

  const classStudents = useMemo(() => {
    let list: any[] = [];
    if (selectedClassId) {
      list = students[selectedClassId] || [];
    } else {
      list = Object.values(students).flat();
    }
    return list.filter((s) => s.isActive !== false);
  }, [selectedClassId, students]);

  const filteredStudents = useMemo(() => {
    if (!searchQuery && !selectedClassId) return [];
    if (!searchQuery) return classStudents;
    const query = searchQuery.toLowerCase();
    const englishQuery = toEnglishNumber(query);

    return classStudents.filter((s) => {
      const nameMatch = s.name.toLowerCase().includes(query);
      const rollMatch = s.roll.toString().includes(englishQuery);
      const uidMatch = s.studentUid && s.studentUid.toLowerCase().includes(englishQuery);
      return nameMatch || rollMatch || uidMatch;
    });
  }, [classStudents, searchQuery, selectedClassId]);

  // Map studentId -> their relevant active/upcoming or overlapping leave
  const studentRelevantLeaveMap = useMemo(() => {
    const map = new Map<string, LeaveRecord>();
    const todayISO = getTodayISO();
    const formStart = normalizeDateToISO(startDate) || todayISO;
    const formEnd = normalizeDateToISO(endDate) || todayISO;

    for (const leave of leaves) {
      if (leave.status === "rejected") continue;
      const lStart = normalizeDateToISO(leave.startDate || leave.date);
      const lEnd = normalizeDateToISO(leave.endDate || leave.date);
      if (!lStart || !lEnd) continue;

      const overlapsFormRange = lStart <= formEnd && lEnd >= formStart;
      const isOngoingOrUpcoming = lEnd >= todayISO;

      if (overlapsFormRange || isOngoingOrUpcoming) {
        const existing = map.get(leave.studentId);
        // Prefer leave that overlaps the selected form dates, or the one with the latest endDate
        if (!existing) {
          map.set(leave.studentId, leave);
        } else {
          const exStart = normalizeDateToISO(existing.startDate || existing.date);
          const exEnd = normalizeDateToISO(existing.endDate || existing.date);
          const exOverlaps = exStart <= formEnd && exEnd >= formStart;
          if (overlapsFormRange && !exOverlaps) {
            map.set(leave.studentId, leave);
          } else if (lEnd > exEnd) {
            map.set(leave.studentId, leave);
          }
        }
      }
    }
    return map;
  }, [leaves, startDate, endDate]);

  // Recently added or active/upcoming leaves shown directly inside the "add" tab for quick editing
  const addTabEditableLeaves = useMemo(() => {
    const todayISO = getTodayISO();
    return leaves
      .filter((leave) => {
        const isRecent = recentlyAddedIds.has(leave.id);
        if (isRecent) return true;
        if (leave.status === "rejected") return false;
        if (selectedClassId && leave.classId !== selectedClassId) return false;
        const lEnd = normalizeDateToISO(leave.endDate || leave.date);
        return Boolean(lEnd && lEnd >= todayISO);
      })
      .sort((a, b) => {
        const aRecent = recentlyAddedIds.has(a.id) ? 1 : 0;
        const bRecent = recentlyAddedIds.has(b.id) ? 1 : 0;
        if (aRecent !== bRecent) return bRecent - aRecent;
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return bTime - aTime;
      });
  }, [leaves, recentlyAddedIds, selectedClassId]);

  const toggleStudentSelection = (studentId: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedStudents(newSelected);
  };

  const toggleAllSelection = () => {
    if (selectedStudents.size === filteredStudents.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(filteredStudents.map((s) => s.id)));
    }
  };

  const handleAddLeaves = async () => {
    if (selectedStudents.size === 0) {
      toast.error("অন্তত একজন শিক্ষার্থী নির্বাচন করুন");
      return;
    }
    if (!startDate || !startTime || !endDate || !endTime) {
      toast.error("তারিখ ও সময় নির্বাচন করুন");
      return;
    }
    if (!isStartBeforeOrEqualEnd(startDate, startTime, endDate, endTime)) {
      toast.error("শেষের তারিখ ও সময় শুরুর তারিখ ও সময়ের আগে হতে পারবে না!");
      return;
    }

    const formStart = normalizeDateToISO(startDate);
    const formEnd = normalizeDateToISO(endDate);

    const toCreate: Omit<LeaveRecord, "id" | "createdAt">[] = [];
    const toUpdateExisting: { id: string; note?: string }[] = [];

    Array.from(selectedStudents).forEach((studentId) => {
      let studentClassId = selectedClassId;
      if (!studentClassId) {
        for (const cId in students) {
          if (students[cId].some((s) => s.id === studentId)) {
            studentClassId = cId;
            break;
          }
        }
      }

      // Check if student already has an overlapping active/pending leave
      const overlappingLeave = leaves.find((l) => {
        if (l.studentId !== studentId || l.status === "rejected") return false;
        const lStart = normalizeDateToISO(l.startDate || l.date);
        const lEnd = normalizeDateToISO(l.endDate || l.date);
        return Boolean(lStart && lEnd && lStart <= formEnd && lEnd >= formStart);
      });

      if (overlappingLeave) {
        toUpdateExisting.push({
          id: overlappingLeave.id,
          note: studentNotes[studentId] || overlappingLeave.note || ""
        });
      } else {
        toCreate.push({
          studentId,
          classId: studentClassId,
          startDate,
          startTime,
          endDate,
          endTime,
          note: studentNotes[studentId] || "",
          status: "approved" as const
        });
      }
    });

    const affectedIds = new Set<string>(recentlyAddedIds);

    if (toCreate.length > 0) {
      const createdIds = await addLeaves(toCreate);
      createdIds.forEach((id) => affectedIds.add(id));
    }

    if (toUpdateExisting.length > 0) {
      for (const item of toUpdateExisting) {
        await updateLeave(
          item.id,
          {
            startDate,
            startTime,
            endDate,
            endTime,
            note: item.note,
            status: "approved"
          },
          { revertRemovedDates: true, silent: toUpdateExisting.length > 1 }
        );
        affectedIds.add(item.id);
      }
      if (toUpdateExisting.length > 1) {
        toast.success(
          `${toBengaliNumber(toUpdateExisting.length)} জন শিক্ষার্থীর বিদ্যমান ছুটির তারিখ ও সময় আপডেট করা হয়েছে!`
        );
      }
    }

    setRecentlyAddedIds(affectedIds);
    setSelectedStudents(new Set());
    setStudentNotes({});
  };

  const handleSaveEditModal = async () => {
    if (!editModal) return;
    const {
      mode,
      targetLeaves,
      startDate: mStartDate,
      startTime: mStartTime,
      endDate: mEndDate,
      endTime: mEndTime,
      note: mNote,
      keepIndividualNotes,
      status: mStatus,
      revertRemovedDates
    } = editModal;

    if (!mStartDate || !mStartTime || !mEndDate || !mEndTime) {
      toast.error("তারিখ ও সময় সঠিকভাবে পূরণ করুন");
      return;
    }

    if (!isStartBeforeOrEqualEnd(mStartDate, mStartTime, mEndDate, mEndTime)) {
      toast.error("শেষের তারিখ ও সময় শুরুর তারিখ ও সময়ের আগে হতে পারবে না!");
      return;
    }

    if (mode === "single" && targetLeaves.length === 1) {
      await updateLeave(
        targetLeaves[0].id,
        {
          startDate: mStartDate,
          startTime: mStartTime,
          endDate: mEndDate,
          endTime: mEndTime,
          note: mNote,
          status: mStatus
        },
        { revertRemovedDates }
      );
    } else if (targetLeaves.length > 0) {
      const updatePayload: Partial<LeaveRecord> = {
        startDate: mStartDate,
        startTime: mStartTime,
        endDate: mEndDate,
        endTime: mEndTime,
        status: mStatus
      };
      if (!keepIndividualNotes) {
        updatePayload.note = mNote;
      }
      await bulkUpdateLeaves(
        targetLeaves.map((l) => l.id),
        updatePayload,
        { revertRemovedDates }
      );
      setSelectedAddTabLeaveIds(new Set());
      setSelectedViewTabLeaveIds(new Set());
    }

    setEditModal(null);
  };

  const handleApplyInlineBulkDateAndStatus = async () => {
    const ids = Array.from(selectedViewTabLeaveIds);
    if (ids.length === 0) return;

    if (!inlineBulkStartDate || !inlineBulkStartTime || !inlineBulkEndDate || !inlineBulkEndTime) {
      toast.error("তারিখ ও সময় সঠিকভাবে নির্বাচন করুন");
      return;
    }
    if (
      !isStartBeforeOrEqualEnd(
        inlineBulkStartDate,
        inlineBulkStartTime,
        inlineBulkEndDate,
        inlineBulkEndTime
      )
    ) {
      toast.error("শেষের তারিখ ও সময় শুরুর তারিখ ও সময়ের আগে হতে পারবে না!");
      return;
    }

    setIsApplyingInlineBulk(true);
    try {
      const payload: Partial<LeaveRecord> = {
        startDate: inlineBulkStartDate,
        startTime: inlineBulkStartTime,
        endDate: inlineBulkEndDate,
        endTime: inlineBulkEndTime
      };
      if (inlineBulkStatus !== "unchanged") {
        payload.status = inlineBulkStatus;
      }
      await bulkUpdateLeaves(ids, payload, { revertRemovedDates: true });
      setSelectedViewTabLeaveIds(new Set());
    } finally {
      setIsApplyingInlineBulk(false);
    }
  };

  const handleApplyInlineBulkStatusOnly = async (newStatus: "approved" | "pending" | "rejected") => {
    const ids = Array.from(selectedViewTabLeaveIds);
    if (ids.length === 0) return;
    setIsApplyingInlineBulk(true);
    try {
      await bulkUpdateLeaves(ids, { status: newStatus }, { revertRemovedDates: true });
      setSelectedViewTabLeaveIds(new Set());
    } finally {
      setIsApplyingInlineBulk(false);
    }
  };

  const handleQuickExtendOneDay = async (leave: LeaveRecord) => {
    const currentEnd = normalizeDateToISO(leave.endDate || leave.date) || getTodayISO();
    const nextEnd = addDaysToISO(currentEnd, 1);
    await updateLeave(leave.id, {
      endDate: nextEnd,
      endTime: leave.endTime || "23:59"
    });
  };

  const getStudentName = (studentId: string, classId: string) => {
    const studentList = students[classId] || [];
    const student = studentList.find((s) => s.id === studentId);
    if (student) return student.name;
    const allList = Object.values(students).flat();
    const fallback = allList.find((s) => s.id === studentId);
    return fallback ? fallback.name : "অজানা শিক্ষার্থী";
  };

  const getStudentRoll = (studentId: string, classId: string) => {
    const studentList = students[classId] || [];
    const student = studentList.find((s) => s.id === studentId);
    if (student) return student.roll;
    const allList = Object.values(students).flat();
    const fallback = allList.find((s) => s.id === studentId);
    return fallback ? fallback.roll : "-";
  };

  const getClassName = (classId: string) => {
    const cls = classes.find((c) => c.id === classId);
    return cls ? cls.name : "অজানা শ্রেণি";
  };

  // Filtered leaves in View Tab
  const filteredViewLeavesList = useMemo(() => {
    return leaves.filter((leave) => {
      if (viewClassId && leave.classId !== viewClassId) return false;
      if (viewStatusFilter !== "all" && (leave.status || "pending") !== viewStatusFilter) {
        return false;
      }

      if (viewSearchQuery) {
        const studentName = getStudentName(leave.studentId, leave.classId).toLowerCase();
        const studentRoll = getStudentRoll(leave.studentId, leave.classId).toString();

        const studentList = students[leave.classId] || [];
        const student = studentList.find((s) => s.id === leave.studentId);
        const studentUid = student?.studentUid?.toLowerCase() || "";

        const query = viewSearchQuery.toLowerCase();
        const englishQuery = toEnglishNumber(query);

        const matchesName = studentName.includes(query);
        const matchesRoll = studentRoll.includes(englishQuery);
        const matchesUid = studentUid && studentUid.includes(englishQuery);

        if (!matchesName && !matchesRoll && !matchesUid) {
          return false;
        }
      }

      return true;
    });
  }, [leaves, viewClassId, viewStatusFilter, viewSearchQuery, students]);

  // Group leaves by date for View Tab
  const groupedLeaves = useMemo(() => {
    const groups: { [key: string]: LeaveRecord[] } = {};

    filteredViewLeavesList.forEach((leave) => {
      const dateKey = leave.startDate || leave.date || "Unknown";
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(leave);
    });

    return Object.keys(groups)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
      .map((date) => ({
        date,
        leaves: groups[date]
      }));
  }, [filteredViewLeavesList]);

  const todayLeavesList = useMemo(() => {
    return leaves.filter((leave) => isLeaveActiveNow(leave));
  }, [leaves]);

  const leaveStats = useMemo(() => {
    const todayISO = getTodayISO();

    let activeNow = 0;
    let endingToday = 0;

    leaves.forEach((leave) => {
      if (isLeaveActiveNow(leave)) {
        activeNow++;
        const eDate = normalizeDateToISO(leave.endDate || leave.date);
        if (eDate === todayISO) endingToday++;
      }
    });

    return { activeNow, endingToday };
  }, [leaves]);

  const isAddFormDateRangeValid = isStartBeforeOrEqualEnd(startDate, startTime, endDate, endTime);

  const isInlineBulkDateRangeValid = isStartBeforeOrEqualEnd(
    inlineBulkStartDate,
    inlineBulkStartTime,
    inlineBulkEndDate,
    inlineBulkEndTime
  );

  const isEditModalDateRangeValid = editModal
    ? isStartBeforeOrEqualEnd(
        editModal.startDate,
        editModal.startTime,
        editModal.endDate,
        editModal.endTime
      )
    : true;

  const editModalHasRemovedDates = editModal
    ? checkHasRemovedDates(
        editModal.targetLeaves,
        editModal.startDate,
        editModal.endDate,
        editModal.status
      )
    : false;

  const allFilteredViewLeavesSelected =
    filteredViewLeavesList.length > 0 &&
    filteredViewLeavesList.every((l) => selectedViewTabLeaveIds.has(l.id));

  return (
    <div className="space-y-6 bg-[#F8FAFC] dark:bg-slate-900 min-h-screen p-4 sm:p-6">
      <AttendanceNavTabs />
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h2
          className="text-2xl font-bold text-[#0a9880] border-l-4 border-[#1d45a4] pl-3 tracking-tight"
          style={{ fontFamily: "Georgia" }}
        >
          ছুটি ব্যবস্থাপনা
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => syncAllLeaves()}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50 rounded-2xl hover:bg-emerald-100 transition-all text-sm font-semibold shadow-sm active:scale-95 disabled:opacity-50"
            title="হাজিরা রেকর্ডের সাথে ছুটির তথ্য মিলিয়ে অনুপস্থিতিগুলোকে ছুটিতে রূপান্তর করুন"
          >
            <RefreshCw className={clsx("w-4 h-4 text-emerald-600 dark:text-emerald-400", isSyncing && "animate-spin")} />
            {isSyncing ? "সিঙ্ক হচ্ছে..." : "হাজিরা সিঙ্ক করুন"}
          </button>

          <div className="bg-white dark:bg-slate-800 px-4 py-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center">
              <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">আজ ছুটিতে</p>
              <p className="text-lg font-bold text-blue-600 dark:text-blue-400 leading-tight">
                {toBengaliNumber(leaveStats.activeNow)} <span className="text-xs font-normal">জন</span>
              </p>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 px-4 py-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-900/40 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">আজ শেষ হবে</p>
              <p className="text-lg font-bold text-amber-600 dark:text-amber-400 leading-tight">
                {toBengaliNumber(leaveStats.endingToday)} <span className="text-xs font-normal">জন</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-2 bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 w-fit overflow-x-auto max-w-full">
        <button
          onClick={() => setActiveTab("today")}
          className={clsx(
            "flex items-center whitespace-nowrap gap-2 px-5 sm:px-6 py-3 rounded-xl font-medium transition-all duration-300",
            activeTab === "today"
              ? "bg-[#0F5C7A] text-white shadow-md"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
          )}
        >
          <CalendarDays className="w-5 h-5" />
          আজকের ছুটি
        </button>
        <button
          onClick={() => setActiveTab("add")}
          className={clsx(
            "flex items-center whitespace-nowrap gap-2 px-5 sm:px-6 py-3 rounded-xl font-medium transition-all duration-300",
            activeTab === "add"
              ? "bg-[#0F5C7A] text-white shadow-md"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
          )}
        >
          <Plus className="w-5 h-5" />
          ছুটির তালিকায় যুক্ত করুন
        </button>
        <button
          onClick={() => setActiveTab("view")}
          className={clsx(
            "flex items-center whitespace-nowrap gap-2 px-5 sm:px-6 py-3 rounded-xl font-medium transition-all duration-300",
            activeTab === "view"
              ? "bg-[#0F5C7A] text-white shadow-md"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
          )}
        >
          <List className="w-5 h-5" />
          তালিকা দেখুন
        </button>
      </div>

      {/* TAB 1: TODAY'S LEAVES */}
      {activeTab === "today" && (
        <div className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <CalendarDays className="w-6 h-6 text-[#0F5C7A] dark:text-emerald-400" />
              আজকের ছুটিতে যারা আছে
            </h3>
            {todayLeavesList.length > 1 && (
              <button
                onClick={() => openBulkEditModal(todayLeavesList)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F5C7A]/10 dark:bg-emerald-500/20 text-[#0F5C7A] dark:text-emerald-300 hover:bg-[#0F5C7A]/20 transition-colors"
              >
                <Edit className="w-4 h-4" />
                আজকের সবার তারিখ/সময় একসাথে পরিবর্তন ({toBengaliNumber(todayLeavesList.length)} জন)
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {todayLeavesList.length > 0 ? (
              todayLeavesList.map((leave) => {
                const todayISO = getTodayISO();
                const isEndingToday = normalizeDateToISO(leave.endDate || leave.date) === todayISO;

                return (
                  <div
                    key={leave.id}
                    className="p-5 border border-slate-200 dark:border-slate-700 rounded-2xl bg-[#F8FAFC] dark:bg-slate-900/60 relative overflow-hidden group hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      {isEndingToday && (
                        <div className="absolute top-0 right-0 bg-rose-500 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl shadow-sm z-10">
                          আজই ছুটি শেষ
                        </div>
                      )}
                      <div className="flex gap-4 items-center mb-4">
                        <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-full shadow-sm flex items-center justify-center text-[#0F5C7A] dark:text-emerald-400 font-bold text-lg border border-slate-100 dark:border-slate-700">
                          {toBengaliNumber(getStudentRoll(leave.studentId, leave.classId))}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-800 dark:text-slate-100 text-lg leading-tight">
                            {getStudentName(leave.studentId, leave.classId)}
                          </h4>
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                            {getClassName(leave.classId)}
                          </p>
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 rounded-xl p-3 border border-slate-100 dark:border-slate-700 space-y-2.5">
                        <div className="flex gap-2 text-[13px]">
                          <Clock className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span className="text-slate-600 dark:text-slate-300 font-medium leading-snug">
                            {toBengaliDate(leave.startDate || leave.date)}{" "}
                            {leave.startTime && `(${toBengaliNumber(leave.startTime)})`} <br /> থেকে <br />{" "}
                            {toBengaliDate(leave.endDate || leave.date)}{" "}
                            {leave.endTime && `(${toBengaliNumber(leave.endTime)})`}
                          </span>
                        </div>
                        {leave.note && (
                          <div className="text-[13px] bg-blue-50/50 dark:bg-blue-900/20 text-[#0F5C7A] dark:text-blue-300 px-3 py-2 rounded-lg font-semibold border border-blue-100/50 dark:border-blue-800/40">
                            কারণ: {leave.note}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Bar on Today's Leave Card */}
                    <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
                      <button
                        onClick={() => openSingleEditModal(leave)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-emerald-400 border border-slate-200 dark:border-slate-700 hover:bg-[#0F5C7A] hover:text-white dark:hover:bg-emerald-600 dark:hover:text-white transition-all shadow-sm"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        তারিখ ও সময় পরিবর্তন
                      </button>
                      <button
                        onClick={() => handleQuickExtendOneDay(leave)}
                        className="px-2.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50 hover:bg-emerald-100 transition-colors"
                        title="ছুটির মেয়াদ ১ দিন বাড়ান"
                      >
                        +১ দিন
                      </button>
                      <button
                        onClick={() => setDeletingLeave(leave)}
                        className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 border border-transparent hover:border-rose-200 transition-colors"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full py-16 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-full shadow-sm flex items-center justify-center mx-auto mb-4 border border-emerald-100 dark:border-emerald-800">
                  <CheckCircle className="w-8 h-8 text-emerald-400" />
                </div>
                <p className="font-bold text-lg text-slate-700 dark:text-slate-200">আজ কেউ ছুটিতে নেই!</p>
                <p className="text-sm">সব শিক্ষার্থী ক্লাসের জন্য প্রস্তুত আছে।</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ADD TO LEAVE LIST (WITH INLINE BADGES + RECENT/ACTIVE EDITABLE PANEL) */}
      {activeTab === "add" && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 mb-4">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">শ্রেণি</label>
                <ClassSelect
                  value={selectedClassId}
                  onChange={(id) => {
                    setSelectedClassId(id);
                    setSelectedStudents(new Set());
                  }}
                  classes={classes}
                  placeholder="শ্রেণি নির্বাচন করুন"
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">শুরুর তারিখ</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-[15px] font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">শুরুর সময়</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full text-[15px] font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">শেষ তারিখ</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full text-[15px] font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">শেষ সময়</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full text-[15px] font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                />
              </div>
            </div>

            {/* Quick Duration Presets for Add Form */}
            <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-slate-100 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">দ্রুত সময়কাল নির্বাচন:</span>
              <button
                type="button"
                onClick={() => {
                  const today = getTodayISO();
                  setStartDate(today);
                  setStartTime("06:00");
                  setEndDate(today);
                  setEndTime("23:59");
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#0F5C7A] hover:text-white transition-colors"
              >
                আজ সারাদিন
              </button>
              <button
                type="button"
                onClick={() => {
                  setEndDate(addDaysToISO(startDate, 1));
                  setEndTime("23:59");
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#0F5C7A] hover:text-white transition-colors"
              >
                আগামীকাল পর্যন্ত (+১ দিন)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEndDate(addDaysToISO(startDate, 2));
                  setEndTime("23:59");
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#0F5C7A] hover:text-white transition-colors"
              >
                +২ দিন
              </button>
              <button
                type="button"
                onClick={() => {
                  setEndDate(addDaysToISO(startDate, 3));
                  setEndTime("23:59");
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#0F5C7A] hover:text-white transition-colors"
              >
                +৩ দিন
              </button>
              <button
                type="button"
                onClick={() => {
                  setEndDate(addDaysToISO(startDate, 7));
                  setEndTime("23:59");
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#0F5C7A] hover:text-white transition-colors"
              >
                +৭ দিন
              </button>

              {!isAddFormDateRangeValid && (
                <div className="ml-auto flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30 px-3 py-1.5 rounded-lg">
                  <AlertTriangle className="w-4 h-4" />
                  শেষের তারিখ ও সময় শুরুর তারিখ ও সময়ের আগে হতে পারবে না!
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="নাম, রোল বা আইডি দিয়ে খুঁজুন..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-base font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 pl-12 rounded-xl py-3 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                />
              </div>
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <span className="text-sm font-medium text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-3 py-1.5 rounded-lg">
                  নির্বাচিত: {toBengaliNumber(selectedStudents.size)} জন
                </span>
                <button
                  onClick={handleAddLeaves}
                  disabled={selectedStudents.size === 0 || !isAddFormDateRangeValid}
                  className={clsx(
                    "flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold transition-all duration-300",
                    selectedStudents.size > 0 && isAddFormDateRangeValid
                      ? "bg-[#0F5C7A] text-white hover:bg-[#0C4A62] shadow-md"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
                  )}
                >
                  <CheckCircle className="w-5 h-5" />
                  সংরক্ষণ করুন
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700">
                      <th className="py-3 px-4 w-12">
                        <input
                          type="checkbox"
                          checked={
                            filteredStudents.length > 0 &&
                            selectedStudents.size === filteredStudents.length
                          }
                          onChange={toggleAllSelection}
                          className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300">রোল</th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300">
                        শিক্ষার্থীর নাম ও ছুটির অবস্থা
                      </th>
                      {!selectedClassId && (
                        <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300">শ্রেণি</th>
                      )}
                      <th className="py-3 px-4 text-xs font-bold text-slate-700 dark:text-slate-300">নোট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {filteredStudents.length > 0 ? (
                      filteredStudents.map((student) => {
                        let className = "";
                        if (!selectedClassId) {
                          for (const cId in students) {
                            if (students[cId].some((s) => s.id === student.id)) {
                              const cls = classes.find((c) => c.id === cId);
                              if (cls) className = cls.name;
                              break;
                            }
                          }
                        }

                        const existingLeave = studentRelevantLeaveMap.get(student.id);

                        return (
                          <tr
                            key={student.id}
                            className={clsx(
                              "hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors cursor-pointer",
                              selectedStudents.has(student.id) && "bg-blue-50/50 dark:bg-blue-900/20"
                            )}
                            onClick={() => toggleStudentSelection(student.id)}
                          >
                            <td className="py-3 px-4">
                              <input
                                type="checkbox"
                                checked={selectedStudents.has(student.id)}
                                onChange={() => {}}
                                className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-200 font-medium text-sm">
                              {toBengaliNumber(student.roll)}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-[#0F5C7A] dark:text-emerald-400">
                                  {student.name}
                                </span>
                                {existingLeave && (
                                  <div
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700/50 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                                    <span>
                                      ছুটি:{" "}
                                      {toBengaliDate(existingLeave.startDate || existingLeave.date)}{" "}
                                      {existingLeave.startTime &&
                                        `(${toBengaliNumber(existingLeave.startTime)})`}{" "}
                                      - {toBengaliDate(existingLeave.endDate || existingLeave.date)}{" "}
                                      {existingLeave.endTime &&
                                        `(${toBengaliNumber(existingLeave.endTime)})`}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openSingleEditModal(existingLeave);
                                      }}
                                      className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0F5C7A] text-white hover:bg-[#0C4A62] text-[10px] font-bold transition-colors shadow-xs"
                                      title="এই শিক্ষার্থীর ছুটির তারিখ ও সময় পরিবর্তন করুন"
                                    >
                                      <Edit className="w-2.5 h-2.5" />
                                      তারিখ/সময় এডিট
                                    </button>
                                  </div>
                                )}
                              </div>
                              {student.studentUid && (
                                <div className="text-xs text-slate-400 font-normal font-mono mt-0.5">
                                  {student.studentUid}
                                </div>
                              )}
                            </td>
                            {!selectedClassId && (
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-300 text-sm whitespace-nowrap">
                                {className}
                              </td>
                            )}
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                placeholder="ছুটির কারণ বা নোট..."
                                value={studentNotes[student.id] || ""}
                                onChange={(e) =>
                                  setStudentNotes((prev) => ({
                                    ...prev,
                                    [student.id]: e.target.value
                                  }))
                                }
                                onClick={(e) => e.stopPropagation()}
                                className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg py-1.5 px-2.5 focus:border-[#0F5C7A] focus:ring-1 focus:ring-[#0F5C7A]/20 outline-none"
                              />
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={!selectedClassId ? 5 : 4}
                          className="py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          {!selectedClassId && !searchQuery
                            ? "অনুগ্রহ করে একটি শ্রেণি নির্বাচন করুন অথবা শিক্ষার্থীর নাম, রোল বা আইডি দিয়ে খুঁজুন।"
                            : "কোনো শিক্ষার্থী পাওয়া যায়নি"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* RECENTLY ADDED & ONGOING LEAVES EDITABLE PANEL INSIDE ADD TAB */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#0F5C7A] dark:text-emerald-400" />
                  সম্প্রতি যুক্ত ও চলমান ছুটির তালিকা (তারিখ ও সময় পরিবর্তন করুন)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  ছুটি যুক্ত করার পর তারিখ বা সময় পরিবর্তনের প্রয়োজন হলে এখান থেকেই এককভাবে বা একাধিক শিক্ষার্থী সিলেক্ট করে একসাথে পরিবর্তন করতে পারবেন।
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedAddTabLeaveIds.size > 0 ? (
                  <button
                    onClick={() => {
                      const targets = addTabEditableLeaves.filter((l) =>
                        selectedAddTabLeaveIds.has(l.id)
                      );
                      openBulkEditModal(targets);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#0F5C7A] text-white hover:bg-[#0C4A62] shadow-md transition-all"
                  >
                    <Edit className="w-4 h-4" />
                    নির্বাচিত {toBengaliNumber(selectedAddTabLeaveIds.size)} জনের তারিখ ও সময় পরিবর্তন
                  </button>
                ) : (
                  addTabEditableLeaves.length > 1 && (
                    <button
                      onClick={() => openBulkEditModal(addTabEditableLeaves)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F5C7A]/10 dark:bg-emerald-500/20 text-[#0F5C7A] dark:text-emerald-300 hover:bg-[#0F5C7A]/20 transition-colors"
                    >
                      <CheckSquare className="w-4 h-4" />
                      তালিকার সবার তারিখ/সময় একসাথে পরিবর্তন ({toBengaliNumber(addTabEditableLeaves.length)} জন)
                    </button>
                  )
                )}
              </div>
            </div>

            {addTabEditableLeaves.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700">
                        <th className="py-3 px-4 w-10">
                          <input
                            type="checkbox"
                            checked={
                              addTabEditableLeaves.length > 0 &&
                              selectedAddTabLeaveIds.size === addTabEditableLeaves.length
                            }
                            onChange={() => {
                              if (selectedAddTabLeaveIds.size === addTabEditableLeaves.length) {
                                setSelectedAddTabLeaveIds(new Set());
                              } else {
                                setSelectedAddTabLeaveIds(
                                  new Set(addTabEditableLeaves.map((l) => l.id))
                                );
                              }
                            }}
                            className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300">রোল</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300">শিক্ষার্থী</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300">শ্রেণি</th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                          বর্তমান তারিখ ও সময়
                        </th>
                        <th className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300 text-right">
                          অ্যাকশন
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                      {addTabEditableLeaves.map((leave) => {
                        const isRecent = recentlyAddedIds.has(leave.id);
                        const isChecked = selectedAddTabLeaveIds.has(leave.id);
                        return (
                          <tr
                            key={leave.id}
                            className={clsx(
                              "hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors",
                              isRecent && "bg-emerald-50/40 dark:bg-emerald-900/10",
                              isChecked && "bg-blue-50/60 dark:bg-blue-900/20"
                            )}
                          >
                            <td className="py-3 px-4">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  const next = new Set(selectedAddTabLeaveIds);
                                  if (next.has(leave.id)) next.delete(leave.id);
                                  else next.add(leave.id);
                                  setSelectedAddTabLeaveIds(next);
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-4 text-sm font-medium text-slate-700 dark:text-slate-200">
                              {toBengaliNumber(getStudentRoll(leave.studentId, leave.classId))}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                                  {getStudentName(leave.studentId, leave.classId)}
                                </span>
                                {isRecent && (
                                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                                    সদ্য যুক্ত
                                  </span>
                                )}
                              </div>
                              {leave.note && (
                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  কারণ: {leave.note}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-sm text-slate-600 dark:text-slate-300">
                              {getClassName(leave.classId)}
                            </td>
                            <td className="py-3 px-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-medium">
                              <div>
                                {toBengaliDate(leave.startDate || leave.date)}{" "}
                                {leave.startTime && (
                                  <span className="text-[#0F5C7A] dark:text-emerald-400 font-bold">
                                    ({toBengaliNumber(leave.startTime)})
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400">থেকে</div>
                              <div>
                                {toBengaliDate(leave.endDate || leave.date)}{" "}
                                {leave.endTime && (
                                  <span className="text-[#0F5C7A] dark:text-emerald-400 font-bold">
                                    ({toBengaliNumber(leave.endTime)})
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => openSingleEditModal(leave)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0F5C7A]/10 dark:bg-emerald-500/20 text-[#0F5C7A] dark:text-emerald-300 hover:bg-[#0F5C7A] hover:text-white transition-colors"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                  তারিখ ও সময় পরিবর্তন
                                </button>
                                <button
                                  onClick={() => setDeletingLeave(leave)}
                                  className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors"
                                  title="মুছে ফেলুন"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-sm">
                এই শ্রেণিতে বর্তমানে কোনো চলমান বা সদ্য যুক্ত করা ছুটি নেই। উপরে শিক্ষার্থী নির্বাচন করে ছুটি সংরক্ষণ করলে তা এখানে দেখা যাবে।
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: VIEW ALL LEAVES (LEAVE LIST WITH COMPREHENSIVE BULK EDIT INTERFACE) */}
      {activeTab === "view" && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  শ্রেণি ফিল্টার
                </label>
                <ClassSelect
                  value={viewClassId}
                  onChange={(id) => setViewClassId(id)}
                  classes={classes}
                  placeholder="সকল শ্রেণি"
                  allOptionLabel="সকল শ্রেণি"
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  স্ট্যাটাস ফিল্টার
                </label>
                <select
                  value={viewStatusFilter}
                  onChange={(e) => setViewStatusFilter(e.target.value)}
                  className="w-full text-sm font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="approved">অনুমোদিত</option>
                  <option value="pending">অপেক্ষমান</option>
                  <option value="rejected">বাতিল</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  শিক্ষার্থী খুঁজুন
                </label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="নাম, রোল বা আইডি দিয়ে খুঁজুন..."
                    value={viewSearchQuery}
                    onChange={(e) => setViewSearchQuery(e.target.value)}
                    className="w-full text-sm sm:text-base font-medium text-slate-700 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 pl-12 rounded-xl py-3 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Select All & Summary Bar */}
            {filteredViewLeavesList.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allFilteredViewLeavesSelected}
                    onChange={() => {
                      if (allFilteredViewLeavesSelected) {
                        setSelectedViewTabLeaveIds(new Set());
                      } else {
                        setSelectedViewTabLeaveIds(
                          new Set(filteredViewLeavesList.map((l) => l.id))
                        );
                      }
                    }}
                    className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                  />
                  <span>
                    সকল ছুটি নির্বাচন করুন ({toBengaliNumber(filteredViewLeavesList.length)} টি)
                  </span>
                </label>

                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  একাধিক ছুটির তারিখ, সময় বা স্ট্যাটাস একসাথে পরিবর্তন করতে চেকবক্সে টিক দিন
                </span>
              </div>
            )}

            {/* DEDICATED BULK EDIT INTERFACE IN LEAVE LIST TAB */}
            {selectedViewTabLeaveIds.size > 0 && (
              <div className="mt-5 p-5 rounded-2xl bg-[#0F5C7A]/5 dark:bg-slate-900/90 border-2 border-[#0F5C7A]/30 dark:border-emerald-500/40 space-y-4 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#0F5C7A]/15 dark:border-slate-700">
                  <div className="flex items-center gap-2.5">
                    <span className="px-3 py-1 rounded-full bg-[#0F5C7A] text-white text-xs font-bold">
                      {toBengaliNumber(selectedViewTabLeaveIds.size)} টি নির্বাচিত
                    </span>
                    <h4 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                      বাল্ক এডিট প্যানেল (একসাথে তারিখ, সময় বা স্ট্যাটাস আপডেট করুন)
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const targets = leaves.filter((l) => selectedViewTabLeaveIds.has(l.id));
                        openBulkEditModal(targets);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-emerald-300 border border-[#0F5C7A]/30 dark:border-emerald-500/40 hover:bg-[#0F5C7A] hover:text-white transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      পপআপ মডালে খুলুন
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkDeletingIds(Array.from(selectedViewTabLeaveIds))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-700/50 hover:bg-rose-600 hover:text-white transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      নির্বাচিতগুলো মুছুন
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedViewTabLeaveIds(new Set())}
                      className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition-colors"
                    >
                      বাতিল
                    </button>
                  </div>
                </div>

                {/* Quick Simultaneous Status Update Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
                    এক ক্লিকে স্ট্যাটাস পরিবর্তন:
                  </span>
                  <button
                    type="button"
                    disabled={isApplyingInlineBulk}
                    onClick={() => handleApplyInlineBulkStatusOnly("approved")}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-xs disabled:opacity-50"
                  >
                    সবগুলো অনুমোদিত করুন
                  </button>
                  <button
                    type="button"
                    disabled={isApplyingInlineBulk}
                    onClick={() => handleApplyInlineBulkStatusOnly("pending")}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-white hover:bg-amber-600 transition-colors shadow-xs disabled:opacity-50"
                  >
                    সবগুলো অপেক্ষমান করুন
                  </button>
                  <button
                    type="button"
                    disabled={isApplyingInlineBulk}
                    onClick={() => handleApplyInlineBulkStatusOnly("rejected")}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 transition-colors shadow-xs disabled:opacity-50"
                  >
                    সবগুলো বাতিল করুন
                  </button>
                </div>

                {/* Simultaneous Date, Time & Status Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      শুরুর তারিখ
                    </label>
                    <input
                      type="date"
                      value={inlineBulkStartDate}
                      onChange={(e) => setInlineBulkStartDate(e.target.value)}
                      className="w-full text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2 px-3 focus:border-[#0F5C7A] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      শুরুর সময়
                    </label>
                    <input
                      type="time"
                      value={inlineBulkStartTime}
                      onChange={(e) => setInlineBulkStartTime(e.target.value)}
                      className="w-full text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2 px-3 focus:border-[#0F5C7A] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      শেষ তারিখ
                    </label>
                    <input
                      type="date"
                      value={inlineBulkEndDate}
                      onChange={(e) => setInlineBulkEndDate(e.target.value)}
                      className="w-full text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2 px-3 focus:border-[#0F5C7A] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      শেষ সময়
                    </label>
                    <input
                      type="time"
                      value={inlineBulkEndTime}
                      onChange={(e) => setInlineBulkEndTime(e.target.value)}
                      className="w-full text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2 px-3 focus:border-[#0F5C7A] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      স্ট্যাটাস আপডেট
                    </label>
                    <select
                      value={inlineBulkStatus}
                      onChange={(e) => setInlineBulkStatus(e.target.value as any)}
                      className="w-full text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl py-2 px-3 focus:border-[#0F5C7A] outline-none"
                    >
                      <option value="unchanged">অপরিবর্তিত রাখুন</option>
                      <option value="approved">অনুমোদিত</option>
                      <option value="pending">অপেক্ষমান</option>
                      <option value="rejected">বাতিল</option>
                    </select>
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={!isInlineBulkDateRangeValid || isApplyingInlineBulk}
                      onClick={handleApplyInlineBulkDateAndStatus}
                      className={clsx(
                        "w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-1.5",
                        isInlineBulkDateRangeValid && !isApplyingInlineBulk
                          ? "bg-[#0F5C7A] text-white hover:bg-[#0C4A62]"
                          : "bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
                      )}
                    >
                      <CheckCircle className="w-4 h-4" />
                      {isApplyingInlineBulk ? "আপডেট হচ্ছে..." : "তারিখ ও স্ট্যাটাস প্রয়োগ করুন"}
                    </button>
                  </div>
                </div>

                {/* Quick Date Adjust Chips inside Inline Bulk Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    দ্রুত তারিখ সমন্বয়:
                  </span>
                  <button
                    type="button"
                    onClick={() => setInlineBulkEndDate(addDaysToISO(inlineBulkEndDate, 1))}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60 hover:bg-emerald-50"
                  >
                    +১ দিন বাড়ান
                  </button>
                  <button
                    type="button"
                    onClick={() => setInlineBulkEndDate(addDaysToISO(inlineBulkEndDate, -1))}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60 hover:bg-amber-50"
                  >
                    -১ দিন কমান
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = getTodayISO();
                      setInlineBulkStartDate(today);
                      setInlineBulkStartTime("06:00");
                      setInlineBulkEndDate(today);
                      setInlineBulkEndTime("23:59");
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                  >
                    আজ সারাদিন
                  </button>

                  {!isInlineBulkDateRangeValid && (
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1 ml-auto">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      শেষের তারিখ ও সময় শুরুর আগে হতে পারবে না!
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {groupedLeaves.length > 0 ? (
            groupedLeaves.map((group) => {
              const dateObj = new Date(group.date);
              const dayName = !isNaN(dateObj.getTime())
                ? new Intl.DateTimeFormat("bn-BD", { weekday: "long" }).format(dateObj)
                : "";
              const formattedDate = toBengaliDate(group.date);

              return (
                <div
                  key={group.date}
                  className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden"
                >
                  <div className="bg-slate-50 dark:bg-slate-900/60 px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#0F5C7A]/10 dark:bg-emerald-500/20 flex items-center justify-center">
                        <CalendarDays className="w-5 h-5 text-[#0F5C7A] dark:text-emerald-400" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{dayName}</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{formattedDate}</p>
                      </div>
                    </div>

                    {group.leaves.length > 1 && (
                      <button
                        onClick={() => openBulkEditModal(group.leaves)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-[#0F5C7A] dark:text-emerald-400 border border-slate-200 dark:border-slate-700 hover:bg-[#0F5C7A] hover:text-white transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        এই দিনের সবার তারিখ/সময় পরিবর্তন
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-white dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
                          <th className="py-3 px-4 w-10">
                            <input
                              type="checkbox"
                              checked={group.leaves.every((l) => selectedViewTabLeaveIds.has(l.id))}
                              onChange={() => {
                                const allInGroupSelected = group.leaves.every((l) =>
                                  selectedViewTabLeaveIds.has(l.id)
                                );
                                const next = new Set(selectedViewTabLeaveIds);
                                group.leaves.forEach((l) => {
                                  if (allInGroupSelected) next.delete(l.id);
                                  else next.add(l.id);
                                });
                                setSelectedViewTabLeaveIds(next);
                              }}
                              className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                            />
                          </th>
                          <th className="py-3 px-6 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            শ্রেণি
                          </th>
                          <th className="py-3 px-6 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            রোল
                          </th>
                          <th className="py-3 px-6 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            শিক্ষার্থীর নাম
                          </th>
                          <th className="py-3 px-6 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            সময়কাল
                          </th>
                          <th className="py-3 px-6 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            স্ট্যাটাস
                          </th>
                          <th className="py-3 px-6 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-right">
                            অ্যাকশন
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                        {group.leaves.map((leave) => {
                          const isRowSelected = selectedViewTabLeaveIds.has(leave.id);
                          return (
                            <tr
                              key={leave.id}
                              className={clsx(
                                "hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors",
                                isRowSelected && "bg-blue-50/60 dark:bg-blue-900/20"
                              )}
                            >
                              <td className="py-4 px-4">
                                <input
                                  type="checkbox"
                                  checked={isRowSelected}
                                  onChange={() => {
                                    const next = new Set(selectedViewTabLeaveIds);
                                    if (next.has(leave.id)) next.delete(leave.id);
                                    else next.add(leave.id);
                                    setSelectedViewTabLeaveIds(next);
                                  }}
                                  className="w-4 h-4 rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A] cursor-pointer"
                                />
                              </td>
                              <td className="py-4 px-6 text-sm text-slate-600 dark:text-slate-300">
                                {getClassName(leave.classId)}
                              </td>
                              <td className="py-4 px-6 text-sm font-medium text-slate-700 dark:text-slate-200">
                                {toBengaliNumber(getStudentRoll(leave.studentId, leave.classId))}
                              </td>
                              <td className="py-4 px-6">
                                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                                  {getStudentName(leave.studentId, leave.classId)}
                                </div>
                                <div className="text-xs text-slate-400 font-mono mt-0.5">
                                  {students[leave.classId]?.find((s) => s.id === leave.studentId)
                                    ?.studentUid || ""}
                                </div>
                                {leave.note && (
                                  <div className="inline-flex items-center mt-1.5 px-2.5 py-1 bg-[#0F5C7A]/5 dark:bg-emerald-500/10 border border-[#0F5C7A]/10 dark:border-emerald-500/20 rounded-md">
                                    <span className="text-[11px] font-semibold text-[#0F5C7A] dark:text-emerald-300">
                                      {leave.note}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-6 text-sm text-slate-600 dark:text-slate-300">
                                {leave.startDate && leave.endDate ? (
                                  <div>
                                    <div>
                                      {toBengaliDate(leave.startDate)}{" "}
                                      {leave.startTime && `(${toBengaliNumber(leave.startTime)})`}
                                    </div>
                                    <div className="text-xs text-slate-400">থেকে</div>
                                    <div>
                                      {toBengaliDate(leave.endDate)}{" "}
                                      {leave.endTime && `(${toBengaliNumber(leave.endTime)})`}
                                    </div>
                                  </div>
                                ) : (
                                  <div>{toBengaliDate(leave.date || "")}</div>
                                )}
                              </td>
                              <td className="py-4 px-6">
                                <select
                                  value={leave.status || "pending"}
                                  onChange={(e) =>
                                    updateLeave(leave.id, { status: e.target.value as any })
                                  }
                                  className={clsx(
                                    "text-xs font-bold px-3 py-1.5 rounded-full border outline-none cursor-pointer transition-colors",
                                    (!leave.status || leave.status === "pending") &&
                                      "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700",
                                    leave.status === "approved" &&
                                      "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700",
                                    leave.status === "rejected" &&
                                      "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700"
                                  )}
                                >
                                  <option value="pending">অপেক্ষমান</option>
                                  <option value="approved">অনুমোদিত</option>
                                  <option value="rejected">বাতিল</option>
                                </select>
                              </td>
                              <td className="py-4 px-6 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => openSingleEditModal(leave)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-900/30 hover:bg-blue-100 rounded-lg transition-colors"
                                    title="তারিখ ও সময় এডিট করুন"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                    এডিট
                                  </button>
                                  <button
                                    onClick={() => setDeletingLeave(leave)}
                                    className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors"
                                    title="মুছে ফেলুন"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 p-12 text-center">
              <div className="w-20 h-20 bg-slate-50 dark:bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4">
                <CalendarDays className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-700 dark:text-slate-200 mb-2">
                কোনো ছুটির রেকর্ড নেই
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                এখন পর্যন্ত কোনো শিক্ষার্থীর ছুটির রেকর্ড যুক্ত করা হয়নি।
              </p>
            </div>
          )}
        </div>
      )}

      {/* UNIFIED SINGLE & BULK EDIT MODAL */}
      {editModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100 dark:border-slate-700 max-h-[92vh] flex flex-col">
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                    {editModal.mode === "single"
                      ? "ছুটির তারিখ ও সময় পরিবর্তন করুন"
                      : `${toBengaliNumber(editModal.targetLeaves.length)} জন শিক্ষার্থীর ছুটি একসাথে পরিবর্তন`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    তারিখ বা সময় পরিবর্তন করলে হাজিরা স্বয়ংক্রিয়ভাবে হালনাগাদ হবে
                  </p>
                </div>
                <button
                  onClick={() => setEditModal(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto">
                {/* Student Info */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    {editModal.mode === "single" ? "শিক্ষার্থী" : "নির্বাচিত শিক্ষার্থীবৃন্দ"}
                  </label>
                  {editModal.mode === "single" ? (
                    <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm flex items-center justify-between">
                      <span>
                        {getStudentName(
                          editModal.targetLeaves[0].studentId,
                          editModal.targetLeaves[0].classId
                        )}{" "}
                        (রোল:{" "}
                        {toBengaliNumber(
                          getStudentRoll(
                            editModal.targetLeaves[0].studentId,
                            editModal.targetLeaves[0].classId
                          )
                        )}
                        )
                      </span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {getClassName(editModal.targetLeaves[0].classId)}
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {editModal.targetLeaves.map((l) => (
                        <span
                          key={l.id}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          {getStudentName(l.studentId, l.classId)} (রোল:{" "}
                          {toBengaliNumber(getStudentRoll(l.studentId, l.classId))})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Preset Chips inside Modal */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                    দ্রুত মেয়াদ পরিবর্তন (Quick Adjust):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          ...editModal,
                          endDate: addDaysToISO(editModal.endDate, 1)
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50 hover:bg-emerald-100 transition-colors"
                    >
                      +১ দিন বাড়ান
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          ...editModal,
                          endDate: addDaysToISO(editModal.endDate, 2)
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50 hover:bg-emerald-100 transition-colors"
                    >
                      +২ দিন বাড়ান
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          ...editModal,
                          endDate: addDaysToISO(editModal.endDate, -1)
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/50 hover:bg-amber-100 transition-colors"
                    >
                      -১ দিন কমান
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = addHoursToDateTime(editModal.endDate, editModal.endTime, 2);
                        setEditModal({
                          ...editModal,
                          endDate: res.date,
                          endTime: res.time
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700/50 hover:bg-blue-100 transition-colors"
                    >
                      +২ ঘণ্টা বাড়ান
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          ...editModal,
                          startTime: "06:00",
                          endTime: "23:59"
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition-colors"
                    >
                      সারাদিন (০৬:০০ - ২৩:৫৯)
                    </button>
                  </div>
                </div>

                {/* Date & Time Inputs */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      শুরুর তারিখ
                    </label>
                    <input
                      type="date"
                      value={editModal.startDate}
                      onChange={(e) => setEditModal({ ...editModal, startDate: e.target.value })}
                      className="w-full text-sm sm:text-base font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3.5 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      শুরুর সময়
                    </label>
                    <input
                      type="time"
                      value={editModal.startTime}
                      onChange={(e) => setEditModal({ ...editModal, startTime: e.target.value })}
                      className="w-full text-sm sm:text-base font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3.5 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      শেষ তারিখ
                    </label>
                    <input
                      type="date"
                      value={editModal.endDate}
                      onChange={(e) => setEditModal({ ...editModal, endDate: e.target.value })}
                      className="w-full text-sm sm:text-base font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3.5 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                      শেষ সময়
                    </label>
                    <input
                      type="time"
                      value={editModal.endTime}
                      onChange={(e) => setEditModal({ ...editModal, endTime: e.target.value })}
                      className="w-full text-sm sm:text-base font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3.5 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                    />
                  </div>
                </div>

                {!isEditModalDateRangeValid && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-700/60 flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    শেষের তারিখ ও সময় শুরুর তারিখ ও সময়ের আগে হতে পারবে না!
                  </div>
                )}

                {/* Smart Attendance Revert Option when dates are shortened or rejected */}
                {editModalHasRemovedDates && (
                  <label className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-900/25 border border-amber-200 dark:border-amber-700/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editModal.revertRemovedDates}
                      onChange={(e) =>
                        setEditModal({ ...editModal, revertRemovedDates: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 rounded border-amber-400 text-[#0F5C7A] focus:ring-[#0F5C7A]"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-amber-900 dark:text-amber-200 block">
                        বাদ পড়া দিনের হাজিরা পুনরায় &apos;অনুপস্থিত&apos; হিসেবে সংশোধন করুন
                      </span>
                      <span className="text-amber-700 dark:text-amber-300/80 mt-0.5 block">
                        ছুটির তারিখ কমানো হয়েছে। টিক দেওয়া থাকলে বাদ পড়া দিনগুলোতে ইতিমধ্যে সিঙ্ক হওয়া &apos;ছুটি&apos; হাজিরা পুনরায় &apos;অনুপস্থিত&apos; হয়ে যাবে।
                      </span>
                    </div>
                  </label>
                )}

                {/* Note Field */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                      নোট / কারণ (ঐচ্ছিক)
                    </label>
                    {editModal.mode === "bulk" && (
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editModal.keepIndividualNotes}
                          onChange={(e) =>
                            setEditModal({
                              ...editModal,
                              keepIndividualNotes: e.target.checked
                            })
                          }
                          className="w-3.5 h-3.5 rounded border-slate-300 text-[#0F5C7A]"
                        />
                        আগের নোট অপরিবর্তিত রাখুন
                      </label>
                    )}
                  </div>
                  {(!editModal.keepIndividualNotes || editModal.mode === "single") && (
                    <textarea
                      value={editModal.note}
                      onChange={(e) => setEditModal({ ...editModal, note: e.target.value })}
                      className="w-full text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3.5 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none resize-none h-20"
                      placeholder="ছুটির নোট লিখুন..."
                    />
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    স্ট্যাটাস
                  </label>
                  <select
                    value={editModal.status}
                    onChange={(e) =>
                      setEditModal({ ...editModal, status: e.target.value as any })
                    }
                    className="w-full text-sm sm:text-base font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl py-2.5 px-3.5 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all outline-none"
                  >
                    <option value="pending">অপেক্ষমান</option>
                    <option value="approved">অনুমোদিত</option>
                    <option value="rejected">বাতিল</option>
                  </select>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-3 bg-slate-50 dark:bg-slate-900/50">
                <button
                  onClick={() => setEditModal(null)}
                  className="px-5 py-2.5 rounded-xl font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleSaveEditModal}
                  disabled={!isEditModalDateRangeValid}
                  className={clsx(
                    "px-5 py-2.5 rounded-xl font-bold transition-colors shadow-md",
                    isEditModalDateRangeValid
                      ? "bg-[#0F5C7A] text-white hover:bg-[#0C4A62]"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
                  )}
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Modal */}
      {deletingLeave &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100 dark:border-slate-700">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-rose-600 dark:text-rose-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">
                  ছুটি মুছে ফেলবেন?
                </h3>
                <p className="text-slate-500 dark:text-slate-400 mb-6 text-sm">
                  আপনি কি নিশ্চিত যে আপনি{" "}
                  <strong>{getStudentName(deletingLeave.studentId, deletingLeave.classId)}</strong>{" "}
                  এর ছুটির রেকর্ড মুছে ফেলতে চান? এই অ্যাকশনটি বাতিল করা যাবে না।
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setDeletingLeave(null)}
                    className="flex-1 py-3 rounded-xl font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                  >
                    বাতিল
                  </button>
                  <button
                    onClick={() => {
                      deleteLeave(deletingLeave.id);
                      setDeletingLeave(null);
                    }}
                    className="flex-1 py-3 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-md shadow-rose-600/20"
                  >
                    মুছে ফেলুন
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Bulk Delete Modal */}
      {bulkDeletingIds &&
        bulkDeletingIds.length > 0 &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100 dark:border-slate-700">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-rose-600 dark:text-rose-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">
                  {toBengaliNumber(bulkDeletingIds.length)} টি ছুটি মুছে ফেলবেন?
                </h3>
                <p className="text-slate-500 dark:text-slate-400 mb-6 text-sm">
                  আপনি কি নিশ্চিত যে নির্বাচিত {toBengaliNumber(bulkDeletingIds.length)} টি ছুটির রেকর্ড একসাথে মুছে ফেলতে চান? মুছে ফেললে সংশ্লিষ্ট দিনের হাজিরা স্বয়ংক্রিয়ভাবে সমন্বয় হবে।
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setBulkDeletingIds(null)}
                    className="flex-1 py-3 rounded-xl font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                  >
                    বাতিল
                  </button>
                  <button
                    onClick={async () => {
                      await bulkDeleteLeaves(bulkDeletingIds);
                      setSelectedViewTabLeaveIds(new Set());
                      setBulkDeletingIds(null);
                    }}
                    className="flex-1 py-3 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-md shadow-rose-600/20"
                  >
                    সব মুছে ফেলুন
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default LeaveManagement;



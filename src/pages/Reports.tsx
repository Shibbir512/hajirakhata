import React, { useState, useMemo, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { collection, query, where, Timestamp, getCountFromServer } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../hooks/useAuth";
import { useClasses } from "../hooks/useClasses";
import { useStudents } from "../hooks/useStudents";
import { useAttendance } from "../hooks/useAttendance";
import { AttendanceStatus } from "../types";
import { exportBlobFile } from "../utils/nativeFileExport";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Download,
  Calendar,
  Users,
  Printer,
  Database,
  Filter,
  ClipboardList,
  CalendarRange,
  CalendarDays,
  Layers,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import clsx from "clsx";
import DatePicker from "react-datepicker";
import toast from "react-hot-toast";
import DataBackupModal from "../components/DataBackupModal";

import {
  startOfDay,
  endOfDay,
  startOfWeek,
  startOfMonth,
  startOfYear,
  endOfYear,
  differenceInCalendarDays,
  format,
} from "date-fns";
import { toBengaliNumber, toEnglishNumber, getTodayISO } from "../utils/dateFormatter";
import AttendanceNavTabs from "../components/AttendanceNavTabs";
import { ClassSelect } from "../components/ClassSelect";
import { useTheme } from "../context/ThemeContext";

type ReportPeriodType = "daily" | "weekly" | "monthly" | "yearly" | "custom";

const BENGALI_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

const BENGALI_MONTHS_SHORT = [
  "জানু",
  "ফেব্রু",
  "মার্চ",
  "এপ্রি",
  "মে",
  "জুন",
  "জুলাই",
  "আগ",
  "সেপ্টে",
  "অক্টো",
  "নভে",
  "ডিসে",
];

const Reports: React.FC = () => {
  const { user, orgId, role, orgName } = useAuth();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const { classes } = useClasses(orgId, user, role);
  const { students } = useStudents(orgId, user, role);

  const currentYear = new Date().getFullYear();
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [reportPeriod, setReportPeriod] = useState<ReportPeriodType>("monthly");
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [startDate, setStartDate] = useState<Date>(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date>(endOfDay(new Date()));
  const [isExporting, setIsExporting] = useState(false);
  const [showAllAbsent, setShowAllAbsent] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [absentFilterClassId, setAbsentFilterClassId] = useState<string>("");
  const [absentFilterStartDate, setAbsentFilterStartDate] = useState<string>("");
  const [absentFilterEndDate, setAbsentFilterEndDate] = useState<string>("");
  const [sessionOverviewCounts, setSessionOverviewCounts] = useState<{
    thisWeek: number | null;
    thisMonth: number | null;
    thisYear: number | null;
    allTime: number | null;
    loading: boolean;
  }>({
    thisWeek: null,
    thisMonth: null,
    thisYear: null,
    allTime: null,
    loading: false,
  });

  const setDailyReport = () => {
    const today = new Date();
    setReportPeriod("daily");
    setStartDate(startOfDay(today));
    setEndDate(endOfDay(today));
  };

  const setWeeklyReport = () => {
    const today = new Date();
    setReportPeriod("weekly");
    setStartDate(startOfWeek(today, { weekStartsOn: 6 })); // Week starts on Saturday in Bangladesh
    setEndDate(endOfDay(today));
  };

  const setMonthlyReport = () => {
    const today = new Date();
    setReportPeriod("monthly");
    setStartDate(startOfMonth(today));
    setEndDate(endOfDay(today));
  };

  const applyYearlyRange = (year: number) => {
    const now = new Date();
    const yearStart = startOfYear(new Date(year, 0, 1));
    const yearEnd = year === now.getFullYear() ? endOfDay(now) : endOfYear(new Date(year, 11, 31));
    setSelectedYear(year);
    setReportPeriod("yearly");
    setStartDate(yearStart);
    setEndDate(yearEnd);
  };

  const setYearlyReport = () => {
    applyYearlyRange(selectedYear);
  };

  const { attendanceSessions } = useAttendance(orgId, user, classes, students, role, {
    classId: selectedClassId || undefined,
    startDate,
    endDate,
  });

  // Fetch quota-efficient server-side session counts (weekly, monthly, yearly, all-time)
  useEffect(() => {
    if (!user || !orgId || !db) {
      setSessionOverviewCounts({
        thisWeek: null,
        thisMonth: null,
        thisYear: null,
        allTime: null,
        loading: false,
      });
      return;
    }

    let isCancelled = false;
    const fetchCounts = async () => {
      setSessionOverviewCounts((prev) => ({ ...prev, loading: true }));
      try {
        const sessionsRef = collection(db, `organizations/${orgId}/attendance_sessions`);
        const now = new Date();
        const weekStart = startOfWeek(now, { weekStartsOn: 6 });
        weekStart.setHours(0, 0, 0, 0);
        const monthStart = startOfMonth(now);
        monthStart.setHours(0, 0, 0, 0);
        const yearStart = startOfYear(now);
        yearStart.setHours(0, 0, 0, 0);
        const todayEnd = endOfDay(now);

        const baseFilters = selectedClassId ? [where("classId", "==", selectedClassId)] : [];

        const weekQ = query(
          sessionsRef,
          ...baseFilters,
          where("createdAt", ">=", Timestamp.fromDate(weekStart)),
          where("createdAt", "<=", Timestamp.fromDate(todayEnd))
        );
        const monthQ = query(
          sessionsRef,
          ...baseFilters,
          where("createdAt", ">=", Timestamp.fromDate(monthStart)),
          where("createdAt", "<=", Timestamp.fromDate(todayEnd))
        );
        const yearQ = query(
          sessionsRef,
          ...baseFilters,
          where("createdAt", ">=", Timestamp.fromDate(yearStart)),
          where("createdAt", "<=", Timestamp.fromDate(todayEnd))
        );
        const allQ = selectedClassId
          ? query(sessionsRef, where("classId", "==", selectedClassId))
          : query(sessionsRef);

        const [weekSnap, monthSnap, yearSnap, allSnap] = await Promise.all([
          getCountFromServer(weekQ),
          getCountFromServer(monthQ),
          getCountFromServer(yearQ),
          getCountFromServer(allQ),
        ]);

        if (!isCancelled) {
          setSessionOverviewCounts({
            thisWeek: weekSnap.data().count,
            thisMonth: monthSnap.data().count,
            thisYear: yearSnap.data().count,
            allTime: allSnap.data().count,
            loading: false,
          });
        }
      } catch (err) {
        console.warn("Failed to load aggregate session counts:", err);
        if (!isCancelled) {
          setSessionOverviewCounts((prev) => ({ ...prev, loading: false }));
        }
      }
    };

    fetchCounts();
    return () => {
      isCancelled = true;
    };
  }, [user, orgId, selectedClassId, attendanceSessions.length]);

  const reportData = useMemo(() => {
    if (selectedClassId) {
      const classStudents = (students[selectedClassId] || []).filter(s => s.isActive !== false);
      const statsMap = new Map<string, { present: number, absent: number, leave: number }>();
      
      classStudents.forEach(s => statsMap.set(s.id, { present: 0, absent: 0, leave: 0 }));

      // Group sessions by date to avoid counting the same day multiple times
      const sessionsByDate = new Map<string, any[]>();
      attendanceSessions.forEach(session => {
        const date = session.date;
        if (!sessionsByDate.has(date)) {
          sessionsByDate.set(date, []);
        }
        sessionsByDate.get(date)?.push(session);
      });

      // Process each date exactly once
      sessionsByDate.forEach((sessionsOnDate) => {
        const dailyStatusMap = new Map<string, string>();
        
        sessionsOnDate.forEach(session => {
          session.students.forEach((st: any) => {
             const sid = st.studentId;
             if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
               dailyStatusMap.set(sid, 'present');
             } else if (st.status === AttendanceStatus.Leave) {
               if (dailyStatusMap.get(sid) !== 'present') dailyStatusMap.set(sid, 'leave');
             } else {
               if (dailyStatusMap.get(sid) !== 'present') dailyStatusMap.set(sid, 'absent');
             }
          });
        });

        dailyStatusMap.forEach((status, sid) => {
          const stats = statsMap.get(sid);
          if (stats) {
            if (status === 'present') stats.present++;
            else if (status === 'absent') stats.absent++;
            else if (status === 'leave') stats.leave++;
          }
        });
      });

      return classStudents
        .map((student) => {
          const stats = statsMap.get(student.id) || { present: 0, absent: 0, leave: 0 };
          const total = stats.present + stats.absent + stats.leave;
          const percentage = total > 0 ? Math.round((stats.present / total) * 100) : 0;

          return {
            id: student.id,
            name: student.name,
            displayName: `${student.name} (${student.roll})`,
            roll: student.roll,
            present: stats.present,
            absent: stats.absent,
            leave: stats.leave,
            sessions: attendanceSessions.length,
            uniqueDays: sessionsByDate.size,
            percentage,
          };
        })
        .sort((a, b) => a.roll - b.roll);
    } else {
      // Combined Report: Class-wise summaries
      return classes.map(cls => {
        let present = 0;
        let absent = 0;
        let leave = 0;
        
        const classStudents = students[cls.id] || [];
        const activeStudentIds = new Set(classStudents.filter(s => s.isActive !== false).map(s => s.id));

        const classSessions = attendanceSessions.filter(s => s.classId === cls.id);
        
        const sessionsByDate = new Map<string, any[]>();
        classSessions.forEach(session => {
          const date = session.date;
          if (!sessionsByDate.has(date)) {
            sessionsByDate.set(date, []);
          }
          sessionsByDate.get(date)?.push(session);
        });

        sessionsByDate.forEach((sessionsOnDate) => {
          const dailyStatusMap = new Map<string, string>();
          
          sessionsOnDate.forEach(session => {
            session.students.forEach((st: any) => {
              if (!activeStudentIds.has(st.studentId)) return;
              
              const sid = st.studentId;
              if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
                dailyStatusMap.set(sid, 'present');
              } else if (st.status === AttendanceStatus.Leave) {
                if (dailyStatusMap.get(sid) !== 'present') dailyStatusMap.set(sid, 'leave');
              } else {
                if (dailyStatusMap.get(sid) !== 'present') dailyStatusMap.set(sid, 'absent');
              }
            });
          });

          dailyStatusMap.forEach((status) => {
            if (status === 'present') present++;
            else if (status === 'absent') absent++;
            else if (status === 'leave') leave++;
          });
        });

        const total = present + absent + leave;
        const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

        return {
          id: cls.id,
          name: cls.name,
          displayName: cls.name,
          present,
          absent,
          leave,
          sessions: classSessions.length,
          uniqueDays: sessionsByDate.size,
          percentage,
          roll: 0 // Not applicable for classes
        };
      }).filter(c => c.present + c.absent + c.leave > 0);
    }
  }, [selectedClassId, attendanceSessions, students, classes]);

  // Selected period session stats + monthly/weekly session breakdown
  const isLongRange = useMemo(
    () => reportPeriod === "yearly" || differenceInCalendarDays(endDate, startDate) > 45,
    [reportPeriod, startDate, endDate]
  );

  const selectedPeriodSessionStats = useMemo(() => {
    const uniqueDates = new Set<string>();
    const activeClassesSet = new Set<string>();
    const monthlyMap = new Map<
      string,
      {
        key: string;
        monthIndex: number;
        year: number;
        label: string;
        shortLabel: string;
        sessions: number;
        days: Set<string>;
        present: number;
        total: number;
      }
    >();
    const weeklyMap = new Map<
      number,
      {
        weekNum: number;
        label: string;
        sessions: number;
        days: Set<string>;
        present: number;
        total: number;
      }
    >();

    attendanceSessions.forEach((session) => {
      if (session.date) uniqueDates.add(session.date);
      if (session.classId) activeClassesSet.add(session.classId);

      const parts = (session.date || "").split(" ").map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return;
      const [day, month, year] = parts;
      const monthIndex = month - 1;
      if (monthIndex < 0 || monthIndex > 11) return;

      const classStudents = students[session.classId] || [];
      const activeStudentIds = new Set(classStudents.filter((s) => s.isActive !== false).map((s) => s.id));

      let sessionPresent = 0;
      let sessionTotal = 0;
      (session.students || []).forEach((st: any) => {
        if (activeStudentIds.size > 0 && !activeStudentIds.has(st.studentId)) return;
        sessionTotal++;
        if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
          sessionPresent++;
        }
      });

      const monthKey = `${year}-${String(month).padStart(2, "0")}`;
      if (!monthlyMap.has(monthKey)) {
        monthlyMap.set(monthKey, {
          key: monthKey,
          monthIndex,
          year,
          label: `${BENGALI_MONTHS[monthIndex]} ${toBengaliNumber(year)}`,
          shortLabel: BENGALI_MONTHS_SHORT[monthIndex],
          sessions: 0,
          days: new Set<string>(),
          present: 0,
          total: 0,
        });
      }
      const mEntry = monthlyMap.get(monthKey)!;
      mEntry.sessions += 1;
      mEntry.days.add(session.date);
      mEntry.present += sessionPresent;
      mEntry.total += sessionTotal;

      const weekNum = Math.min(5, Math.ceil(day / 7));
      const bnOrdinals = ["১ম", "২য়", "৩য়", "৪র্থ", "৫ম"];
      if (!weeklyMap.has(weekNum)) {
        weeklyMap.set(weekNum, {
          weekNum,
          label: `${bnOrdinals[weekNum - 1]} সপ্তাহ`,
          sessions: 0,
          days: new Set<string>(),
          present: 0,
          total: 0,
        });
      }
      const wEntry = weeklyMap.get(weekNum)!;
      wEntry.sessions += 1;
      wEntry.days.add(session.date);
      wEntry.present += sessionPresent;
      wEntry.total += sessionTotal;
    });

    const monthlyBreakdown = Array.from(monthlyMap.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((m) => ({
        key: m.key,
        label: m.label,
        shortLabel: m.shortLabel,
        sessions: m.sessions,
        uniqueDays: m.days.size,
        percentage: m.total > 0 ? Math.round((m.present / m.total) * 100) : 0,
      }));

    const weeklyBreakdown = Array.from(weeklyMap.values())
      .sort((a, b) => a.weekNum - b.weekNum)
      .map((w) => ({
        weekNum: w.weekNum,
        label: w.label,
        sessions: w.sessions,
        uniqueDays: w.days.size,
        percentage: w.total > 0 ? Math.round((w.present / w.total) * 100) : 0,
      }));

    return {
      totalSessions: attendanceSessions.length,
      uniqueDays: uniqueDates.size,
      activeClassesCount: activeClassesSet.size,
      monthlyBreakdown,
      weeklyBreakdown,
    };
  }, [attendanceSessions, students]);

  const absentStudentsList = useMemo(() => {
    const list: any[] = [];
    
    // Group sessions by date and class
    const sessionsByDateAndClass = new Map<string, any[]>();
    
    attendanceSessions.forEach(session => {
      const key = `${session.date}_${session.classId}`;
      if (!sessionsByDateAndClass.has(key)) {
        sessionsByDateAndClass.set(key, []);
      }
      sessionsByDateAndClass.get(key)?.push(session);
    });

    sessionsByDateAndClass.forEach((sessions, key) => {
      const classId = sessions[0].classId;
      const date = sessions[0].date;
      const time = sessions[sessions.length - 1].time; // Use the latest time

      const classIndex = classes.findIndex(c => c.id === classId);
      const className = classIndex !== -1 ? classes[classIndex].name : "অজানা শ্রেণি";
      const classStudents = students[classId] || [];
      
      const dailyStatusMap = new Map<string, any>();
      
      sessions.forEach(session => {
        session.students.forEach((st: any) => {
          const sid = st.studentId;
          if (!dailyStatusMap.has(sid)) {
            dailyStatusMap.set(sid, { status: st.status, studentName: st.studentName, roll: st.roll });
          } else {
            // Update status resolving duplicates
            if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
              dailyStatusMap.get(sid).status = 'present';
            } else if (st.status === AttendanceStatus.Leave) {
              if (dailyStatusMap.get(sid).status !== 'present') dailyStatusMap.get(sid).status = 'leave';
            } else {
              if (dailyStatusMap.get(sid).status !== 'present') dailyStatusMap.get(sid).status = 'absent';
            }
          }
        });
      });

      dailyStatusMap.forEach((data, sid) => {
        if (data.status === AttendanceStatus.Absent || data.status === 'absent') {
          const studentInfo = classStudents.find(s => s.id === sid);
          
          if (!studentInfo || studentInfo.isActive === false) return;

          const rawRoll = studentInfo ? studentInfo.roll : (data.roll ? parseInt(toEnglishNumber(data.roll.toString())) : 9999);
          const roll = studentInfo ? toBengaliNumber(studentInfo.roll) : (data.roll ? toBengaliNumber(data.roll) : "N/A");
          
          list.push({
            id: `${date}-${classId}-${sid}`,
            name: data.studentName,
            roll: roll,
            rawRoll: isNaN(rawRoll) ? 9999 : rawRoll,
            className,
            classIndex: classIndex !== -1 ? classIndex : 999,
            date: date,
            time: time
          });
        }
      });
    });

    // Sort by date (newest first), then class index, then roll
    return list.sort((a, b) => {
      const [d1, m1, y1] = a.date.split(" ").map(Number);
      const [d2, m2, y2] = b.date.split(" ").map(Number);
      const timeDiff = new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime();
      
      if (timeDiff !== 0) return timeDiff;
      if (a.classIndex !== b.classIndex) return a.classIndex - b.classIndex;
      return a.rawRoll - b.rawRoll;
    });
  }, [attendanceSessions, classes, students]);

  // Unique class names from absent students for filter dropdown, sorted by classes page order
  const absentFilterOptions = useMemo(() => {
    const absentClassNames = new Set<string>();
    absentStudentsList.forEach(s => {
      absentClassNames.add(s.className);
    });
    // Keep only classes that have absent students, in the same order as the classes array
    const classNames = classes
      .map(c => c.name)
      .filter(name => absentClassNames.has(name));
    return { classNames };
  }, [absentStudentsList, classes]);

  // Helper: parse "dd mm yyyy" date string to Date object for comparison
  const parseAbsentDate = (dateStr: string): Date => {
    const [d, m, y] = dateStr.split(" ").map(Number);
    return new Date(y, m - 1, d);
  };

  // Helper: parse "yyyy-mm-dd" (from input[type=date]) to local Date
  const parseInputDate = (dateStr: string): Date => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

  // Filtered absent students list
  const filteredAbsentStudents = useMemo(() => {
    // If only one date is given, use it as both start and end (single day filter)
    const rawStart = absentFilterStartDate || absentFilterEndDate || null;
    const rawEnd = absentFilterEndDate || absentFilterStartDate || null;
    const startDateObj = rawStart ? parseInputDate(rawStart) : null;
    const endDateObj = rawEnd ? parseInputDate(rawEnd) : null;
    // Set end date to end of day for inclusive comparison
    if (endDateObj) endDateObj.setHours(23, 59, 59, 999);

    return absentStudentsList.filter(s => {
      if (absentFilterClassId && s.className !== absentFilterClassId) return false;
      if (startDateObj || endDateObj) {
        const sDate = parseAbsentDate(s.date);
        if (startDateObj && sDate < startDateObj) return false;
        if (endDateObj && sDate > endDateObj) return false;
      }
      return true;
    });
  }, [absentStudentsList, absentFilterClassId, absentFilterStartDate, absentFilterEndDate]);

  const isAbsentFilterActive = !!(absentFilterClassId || absentFilterStartDate || absentFilterEndDate);

  const handleExportPDF = async () => {
    setIsExporting(true);
    const toastId = toast.loading("PDF তৈরি হচ্ছে...");

    try {
      await new Promise(resolve => setTimeout(resolve, 100)); // Wait for React to render loading state
      const input = document.getElementById('report-container');
      if (!input) throw new Error("Report container not found");

      const { toCanvas } = await import("html-to-image");
      const { default: jsPDF } = await import("jspdf");

      const canvas = await toCanvas(input, { 
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        width: input.scrollWidth,
        height: input.scrollHeight,
        style: {
          width: `${input.offsetWidth}px`,
        }
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      let heightLeft = pdfHeight;
      let position = 0;
      const pageHeight = pdf.internal.pageSize.getHeight();

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }
      
      const pdfBlob = pdf.output('blob');
      await exportBlobFile(pdfBlob, `attendance-report-${getTodayISO()}.pdf`, {
        title: `attendance-report-${getTodayISO()}.pdf`,
      });
      toast.success("PDF ডাউনলোড সফল হয়েছে!", { id: toastId });
    } catch (error) {
      console.error("PDF Export Error:", error);
      toast.error("PDF ডাউনলোড করতে ব্যর্থ হয়েছে।", { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCSV = async () => {
    const { default: Papa } = await import("papaparse");
    const csv = Papa.unparse(
      reportData.map((s) => ({
        [selectedClassId ? "Roll" : "Class"]: selectedClassId ? s.roll : s.name,
        ...(selectedClassId ? { Name: s.name } : {}),
        Sessions: s.sessions,
        Present: s.present,
        Absent: s.absent,
        Leave: s.leave,
        Percentage: `${s.percentage}%`,
      }))
    );
    const csvWithBOM = "\uFEFF" + csv;
    const blob = new Blob([csvWithBOM], { type: 'text/csv;charset=utf-8;' });
    await exportBlobFile(blob, `attendance-report-${getTodayISO()}.csv`, {
      title: `attendance-report-${getTodayISO()}.csv`,
    });
  };

  const trendData = useMemo(() => {
    if (isLongRange) {
      return selectedPeriodSessionStats.monthlyBreakdown.map((m) => ({
        date: m.shortLabel,
        fullLabel: m.label,
        percentage: m.percentage,
        sessions: m.sessions,
      }));
    }

    // Aggregate present/total by date
    const dailyData: { [date: string]: { present: number; total: number; sessions: number } } = {};
    
    attendanceSessions.forEach(session => {
      if (!dailyData[session.date]) {
        dailyData[session.date] = { present: 0, total: 0, sessions: 0 };
      }
      dailyData[session.date].sessions++;
      
      const classStudents = students[session.classId] || [];
      const activeStudentIds = new Set(classStudents.filter(s => s.isActive !== false).map(s => s.id));

      session.students.forEach((st: any) => {
        if (!activeStudentIds.has(st.studentId)) return; // Skip archived/deleted students

        dailyData[session.date].total++;
        if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
          dailyData[session.date].present++;
        }
      });
    });
    
    return Object.entries(dailyData).map(([date, data]) => ({
      date,
      fullLabel: toBengaliNumber(date),
      percentage: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
      sessions: data.sessions,
    })).sort((a, b) => {
        const [d1, m1, y1] = a.date.split(" ").map(Number);
        const [d2, m2, y2] = b.date.split(" ").map(Number);
        return new Date(y1, m1 - 1, d1).getTime() - new Date(y2, m2 - 1, d2).getTime();
    });
  }, [attendanceSessions, students, isLongRange, selectedPeriodSessionStats.monthlyBreakdown]);

  const sessionData = useMemo(() => {
    return attendanceSessions.map(session => {
        let present = 0;
        let total = 0;
        
        const classStudents = students[session.classId] || [];
        const activeStudentIds = new Set(classStudents.filter(s => s.isActive !== false).map(s => s.id));

        session.students.forEach((st: any) => {
            if (!activeStudentIds.has(st.studentId)) return; // Skip archived/deleted students
            
            total++;
            if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
                present++;
            }
        });
        const className = classes.find(c => c.id === session.classId)?.name || "";
        return {
            id: session.id,
            session: `${className} | ${session.date}`,
            percentage: total > 0 ? Math.round((present / total) * 100) : 0
        };
    });
  }, [attendanceSessions, classes, students]);

  const heatmapData = useMemo(() => {
    // Aggregate present/total by date
    const dailyData: { [date: string]: { present: number, total: number } } = {};
    
    attendanceSessions.forEach(session => {
      if (!dailyData[session.date]) {
        dailyData[session.date] = { present: 0, total: 0 };
      }
      
      const classStudents = students[session.classId] || [];
      const activeStudentIds = new Set(classStudents.filter(s => s.isActive !== false).map(s => s.id));

      session.students.forEach((st: any) => {
        if (!activeStudentIds.has(st.studentId)) return; // Skip archived/deleted students

        dailyData[session.date].total++;
        if (st.status === AttendanceStatus.Present || st.status === AttendanceStatus.Late) {
          dailyData[session.date].present++;
        }
      });
    });
    
    return Object.entries(dailyData).map(([date, data]) => ({
      date,
      percentage: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0
    }));
  }, [attendanceSessions, students]);

  const pieData = useMemo(() => {
    const totalPresent = reportData.reduce(
      (acc, curr) => acc + curr.present,
      0,
    );
    const totalAbsent = reportData.reduce((acc, curr) => acc + curr.absent, 0);
    const totalLeave = reportData.reduce((acc, curr) => acc + (curr.leave || 0), 0);
    return [
      { name: "উপস্থিত", value: totalPresent },
      { name: "অনুপস্থিত", value: totalAbsent },
      { name: "ছুটি", value: totalLeave },
    ];
  }, [reportData]);

  const COLORS = ["#10b981", "#f43f5e", "#6366f1"];

  const selectedClassName = classes.find(c => c.id === selectedClassId)?.name || 'সকল শ্রেণি (সম্মিলিত)';
  const formattedStartDate = toBengaliNumber(format(startDate, "dd/MM/yyyy"));
  const formattedEndDate = toBengaliNumber(format(endDate, "dd/MM/yyyy"));

  const reportPeriodLabel: Record<ReportPeriodType, string> = {
    daily: "দৈনিক রিপোর্ট",
    weekly: "সাপ্তাহিক রিপোর্ট",
    monthly: "মাসিক রিপোর্ট",
    yearly: `বার্ষিক রিপোর্ট (${toBengaliNumber(selectedYear)})`,
    custom: "কাস্টম সময়কাল",
  };

  return (
    <div className="space-y-6">
      <AttendanceNavTabs />
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">হাজিরা রিপোর্ট</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">উপস্থিতি ও অনুপস্থিতির সার্বিক পরিসংখ্যান</p>
        </div>
        <div className="flex flex-wrap sm:flex-row gap-3 print:hidden">
          <button 
            onClick={() => setIsBackupModalOpen(true)}
            className="h-[52px] px-4 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 transition-all shadow-soft flex items-center justify-center gap-2 text-sm shrink-0"
            title="সম্পূর্ণ ডাটাবেজ ব্যাকআপ (JSON)"
          >
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            JSON ব্যাকআপ
          </button>
          <button 
            onClick={() => {
              if (Capacitor.isNativePlatform()) {
                void handleExportPDF();
              } else {
                window.print();
              }
            }}
            className="h-[52px] px-4 bg-[#0F5C7A] text-white font-bold rounded-xl hover:bg-[#0c4b63] transition-all shadow-soft flex items-center justify-center gap-2 text-sm"
            title="প্রিন্ট করুন"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট
          </button>
          <button 
            onClick={handleExportCSV}
            className="flex-1 h-[52px] px-4 bg-[#F1F5F9] dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all shadow-soft flex items-center justify-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button 
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex-1 h-[52px] px-4 bg-gradient-to-br from-[#0F5C7A] to-[#14B8A6] text-white font-bold rounded-xl hover:opacity-90 transition-all shadow-soft flex items-center justify-center gap-2 text-sm disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {isExporting ? "..." : "PDF"}
          </button>
        </div>
      </div>

      <div id="report-container" className="p-4 sm:p-8">
        {/* Official Printable Header (Appears only on print) */}
        <div className="hidden print:block text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-2xl font-bold text-black">{orgName || "মাদরাসা / প্রতিষ্ঠান"}</h1>
          <h2 className="text-lg font-bold text-black mt-1">
            শিক্ষার্থী হাজিরা বিবরণী — {reportPeriodLabel[reportPeriod]}
          </h2>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 mt-2 text-sm text-black">
            <span><strong>শ্রেণি:</strong> {selectedClassName}</span>
            <span><strong>সময়কাল:</strong> {formattedStartDate} থেকে {formattedEndDate}</span>
            <span><strong>নির্বাচিত সেশন:</strong> {toBengaliNumber(selectedPeriodSessionStats.totalSessions)} বার ({toBengaliNumber(selectedPeriodSessionStats.uniqueDays)} দিন)</span>
            {sessionOverviewCounts.thisWeek !== null && (
              <span><strong>চলতি সপ্তাহে:</strong> {toBengaliNumber(sessionOverviewCounts.thisWeek)} সেশন</span>
            )}
            {sessionOverviewCounts.thisMonth !== null && (
              <span><strong>চলতি মাসে:</strong> {toBengaliNumber(sessionOverviewCounts.thisMonth)} সেশন</span>
            )}
            {sessionOverviewCounts.allTime !== null && (
              <span><strong>সর্বমোট:</strong> {toBengaliNumber(sessionOverviewCounts.allTime)} সেশন</span>
            )}
            <span><strong>প্রিন্টের তারিখ:</strong> {new Date().toLocaleDateString('bn-BD')}</span>
          </div>
        </div>

        <div className="flex flex-col gap-4 mb-6 print:hidden">
          <div className="w-full">
            <ClassSelect
              value={selectedClassId}
              onChange={(id) => setSelectedClassId(id)}
              classes={classes}
              allOptionLabel="সকল শ্রেণি (সম্মিলিত)"
              placeholder="শ্রেণি নির্বাচন করুন"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
            {(
              [
                { id: "daily", label: "আজকের", onClick: setDailyReport },
                { id: "weekly", label: "সাপ্তাহিক", onClick: setWeeklyReport },
                { id: "monthly", label: "মাসিক", onClick: setMonthlyReport },
                { id: "yearly", label: "বার্ষিক", onClick: setYearlyReport },
              ] as const
            ).map((btn) => {
              const isActive = reportPeriod === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={btn.onClick}
                  className={clsx(
                    "h-[44px] font-bold rounded-xl border transition-all text-sm cursor-pointer whitespace-nowrap",
                    isActive
                      ? "bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white border-transparent shadow-sm"
                      : "bg-[#F1F5F9] dark:bg-slate-800 text-[#0F5C7A] dark:text-teal-300 border-slate-200 dark:border-slate-700 hover:bg-[#E2E8F0] dark:hover:bg-slate-700"
                  )}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          {/* Year Selector Bar when Annual Report is Active */}
          {reportPeriod === "yearly" && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#111C2E] border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                বার্ষিক রিপোর্টের বছর নির্বাচন করুন
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyYearlyRange(selectedYear - 1)}
                  aria-label="পূর্ববর্তী বছর"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="min-w-[74px] text-center text-sm sm:text-base font-extrabold text-[#0F5C7A] dark:text-teal-300 tabular-nums">
                  {toBengaliNumber(selectedYear)}
                </span>
                <button
                  type="button"
                  onClick={() => applyYearlyRange(selectedYear + 1)}
                  disabled={selectedYear >= currentYear}
                  aria-label="পরবর্তী বছর"
                  className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 w-full">
            <div className="relative flex-1 min-w-0">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4 z-10" />
              <DatePicker
                selected={startDate}
                onChange={(date: Date | null) => {
                  if (date) {
                    setReportPeriod("custom");
                    setStartDate(date);
                  }
                }}
                dateFormat="dd-MM-yyyy"
                className="w-full pl-10 pr-2 h-[52px] text-sm font-bold text-slate-700 dark:text-slate-100 bg-white dark:bg-[#111C2E] border border-slate-100 dark:border-slate-700 rounded-2xl shadow-soft focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all text-center"
              />
            </div>
            <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">থেকে</span>
            <div className="relative flex-1 min-w-0">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4 z-10" />
              <DatePicker
                selected={endDate}
                onChange={(date: Date | null) => {
                  if (date) {
                    setReportPeriod("custom");
                    setEndDate(date);
                  }
                }}
                dateFormat="dd-MM-yyyy"
                className="w-full pl-10 pr-2 h-[52px] text-sm font-bold text-slate-700 dark:text-slate-100 bg-white dark:bg-[#111C2E] border border-slate-100 dark:border-slate-700 rounded-2xl shadow-soft focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all text-center"
              />
            </div>
          </div>
        </div>

        {/* Attendance Session Summary Strip (Selected Period, Weekly, Monthly, All-Time) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
          <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                নির্বাচিত সময়ে সেশন
              </span>
              <div className="w-8 h-8 rounded-xl bg-teal-500/10 text-[#0F5C7A] dark:text-teal-300 flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight">
              {toBengaliNumber(selectedPeriodSessionStats.totalSessions)}
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">বার</span>
            </p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {toBengaliNumber(selectedPeriodSessionStats.uniqueDays)} কার্যদিবস · {reportPeriodLabel[reportPeriod]}
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                চলতি সপ্তাহে হাজিরা
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums leading-tight">
              {sessionOverviewCounts.thisWeek !== null
                ? toBengaliNumber(sessionOverviewCounts.thisWeek)
                : "—"}
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">সেশন</span>
            </p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1">
              শনিবার থেকে আজ পর্যন্ত
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                চলতি মাসে হাজিরা
              </span>
              <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <CalendarRange className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums leading-tight">
              {sessionOverviewCounts.thisMonth !== null
                ? toBengaliNumber(sessionOverviewCounts.thisMonth)
                : "—"}
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">সেশন</span>
            </p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1">
              {BENGALI_MONTHS[new Date().getMonth()]} {toBengaliNumber(currentYear)}
            </p>
          </div>

          <div className="bg-white dark:bg-[#111C2E] rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                সর্বমোট হাজিরা
              </span>
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums leading-tight">
              {sessionOverviewCounts.allTime !== null
                ? toBengaliNumber(sessionOverviewCounts.allTime)
                : "—"}
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">সেশন</span>
            </p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {sessionOverviewCounts.thisYear !== null
                ? `চলতি বছরে ${toBengaliNumber(sessionOverviewCounts.thisYear)} সেশন`
                : selectedClassName}
            </p>
          </div>
        </div>

        {/* Period Session Breakdown (Month-by-Month in Yearly/Long Range, Week-by-Week in Monthly) */}
        {isLongRange && selectedPeriodSessionStats.monthlyBreakdown.length > 0 && (
          <div className="mb-6 bg-white dark:bg-[#111C2E] rounded-[20px] border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
              <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                মাসভিত্তিক সেশন ও উপস্থিতি সারাংশ
              </h3>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                মোট {toBengaliNumber(selectedPeriodSessionStats.monthlyBreakdown.length)} মাস ·{" "}
                {toBengaliNumber(selectedPeriodSessionStats.totalSessions)} সেশন
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 p-4">
              {selectedPeriodSessionStats.monthlyBreakdown.map((m) => (
                <div
                  key={m.key}
                  className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate">
                      {m.label}
                    </span>
                    <span className="text-[12px] font-bold tabular-nums text-teal-600 dark:text-teal-400 shrink-0">
                      {toBengaliNumber(m.percentage)}%
                    </span>
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <strong className="text-slate-700 dark:text-slate-200">
                      {toBengaliNumber(m.sessions)}
                    </strong>{" "}
                    সেশন · {toBengaliNumber(m.uniqueDays)} দিন
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {reportPeriod === "monthly" && selectedPeriodSessionStats.weeklyBreakdown.length > 0 && (
          <div className="mb-6 bg-white dark:bg-[#111C2E] rounded-[20px] border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
              <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                চলতি মাসের সপ্তাহভিত্তিক সেশন সারাংশ
              </h3>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                মোট {toBengaliNumber(selectedPeriodSessionStats.totalSessions)} সেশন
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 p-4">
              {selectedPeriodSessionStats.weeklyBreakdown.map((w) => (
                <div
                  key={w.weekNum}
                  className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                      {w.label}
                    </span>
                    <span className="text-[12px] font-bold tabular-nums text-teal-600 dark:text-teal-400">
                      {toBengaliNumber(w.percentage)}%
                    </span>
                  </div>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <strong className="text-slate-700 dark:text-slate-200">
                      {toBengaliNumber(w.sessions)}
                    </strong>{" "}
                    সেশন · {toBengaliNumber(w.uniqueDays)} দিন
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 print:hidden">
          <div className="h-80 bg-white dark:bg-[#111C2E] rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-100 mb-4 text-center">
              হাজিরা ওভারভিউ
            </h3>
            <div className="w-full h-[calc(100%-2rem)]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: isDark ? "#111C2E" : "#FFFFFF",
                      color: isDark ? "#F8FAFC" : "#0F172A",
                      borderRadius: "1rem",
                      border: isDark ? "1px solid #1E293B" : "1px solid #E2E8F0",
                      boxShadow: isDark
                        ? "0 10px 25px -5px rgba(0, 0, 0, 0.5)"
                        : "0 10px 25px -5px rgba(0, 0, 0, 0.1)",
                    }}
                    itemStyle={{
                      color: isDark ? "#F8FAFC" : "#0F172A",
                      fontWeight: 600,
                    }}
                    labelStyle={{
                      color: isDark ? "#94A3B8" : "#64748B",
                      fontWeight: 600,
                      marginBottom: "4px",
                    }}
                    formatter={(value: any, name: any) => [`${toBengaliNumber(value)} জন`, name]}
                  />
                  <Legend 
                    formatter={(value) => <span className={isDark ? "text-slate-300 font-medium text-xs" : "text-slate-600 font-medium text-xs"}>{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="h-80 bg-white dark:bg-[#111C2E] rounded-[20px] p-4 sm:p-6 border border-[#E5E7EB] dark:border-slate-800 shadow-[0_8px_20px_rgba(0,0,0,0.05)] overflow-hidden">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-100 mb-4 text-center">
              {isLongRange ? "মাসভিত্তিক হাজিরা ট্রেন্ড" : "হাজিরা ট্রেন্ড (লাইন চার্ট)"}
            </h3>
            <div className="w-full h-[calc(100%-2rem)]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#334155" : "#E2E8F0"} opacity={isDark ? 0.4 : 0.8} />
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    stroke={isDark ? "#94A3B8" : "#64748B"}
                    fontSize={12}
                    tickFormatter={(val: string) => {
                      if (!val) return "";
                      if (isLongRange) return val;
                      const parts = val.split(" ");
                      if (parts.length >= 2) {
                        return `${toBengaliNumber(parts[0])}/${toBengaliNumber(parts[1])}`;
                      }
                      return toBengaliNumber(val);
                    }}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    domain={[0, 100]} 
                    stroke={isDark ? "#94A3B8" : "#64748B"}
                    tickFormatter={(val: number) => `${toBengaliNumber(val)}%`}
                    fontSize={12}
                  />
                  <Tooltip 
                    cursor={{ stroke: isDark ? "rgba(255, 255, 255, 0.2)" : "#94A3B8", strokeWidth: 1 }}
                    contentStyle={{
                      backgroundColor: isDark ? "#111C2E" : "#FFFFFF",
                      color: isDark ? "#F8FAFC" : "#0F172A",
                      borderRadius: "1rem",
                      border: isDark ? "1px solid #1E293B" : "1px solid #E2E8F0",
                      boxShadow: isDark
                        ? "0 10px 25px -5px rgba(0, 0, 0, 0.5)"
                        : "0 10px 25px -5px rgba(0, 0, 0, 0.1)",
                    }}
                    itemStyle={{
                      color: isDark ? "#38BDF8" : "#0F5C7A",
                      fontWeight: 600,
                    }}
                    labelStyle={{
                      color: isDark ? "#94A3B8" : "#64748B",
                      fontWeight: 600,
                      marginBottom: "4px",
                    }}
                    formatter={(value: any, _name: any, item: any) => [
                      `${toBengaliNumber(value)}% (${toBengaliNumber(item?.payload?.sessions ?? 0)} সেশন)`,
                      "উপস্থিতি",
                    ]}
                    labelFormatter={(label, payload) =>
                      isLongRange
                        ? `মাস: ${payload?.[0]?.payload?.fullLabel || label}`
                        : `তারিখ: ${toBengaliNumber(label)}`
                    }
                  />
                  <Line 
                    type="monotone" 
                    dataKey="percentage" 
                    stroke={isDark ? "#38BDF8" : "#0F5C7A"} 
                    strokeWidth={2.5}
                    dot={{ fill: isDark ? "#38BDF8" : "#0F5C7A", r: 3.5 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="h-80 bg-white dark:bg-[#111C2E] rounded-[20px] p-4 sm:p-6 border border-[#E5E7EB] dark:border-slate-800 shadow-[0_8px_20px_rgba(0,0,0,0.05)] overflow-hidden">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-100 mb-4 text-center">
              {selectedClassId ? "সেশন অনুযায়ী উপস্থিতি (%)" : "শ্রেণি অনুযায়ী উপস্থিতি (%)"}
            </h3>
            <div className="w-full h-[calc(100%-2rem)]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <BarChart data={(selectedClassId ? sessionData : reportData) as any[]}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#334155" : "#E2E8F0"} opacity={isDark ? 0.4 : 0.8} />
                  <XAxis 
                    dataKey={selectedClassId ? "session" : "name"} 
                    axisLine={false} 
                    tickLine={false} 
                    stroke={isDark ? "#94A3B8" : "#64748B"}
                    fontSize={12}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    domain={[0, 100]} 
                    stroke={isDark ? "#94A3B8" : "#64748B"}
                    tickFormatter={(val: number) => `${toBengaliNumber(val)}%`}
                    fontSize={12}
                  />
                  <Tooltip 
                    cursor={{ fill: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(15, 92, 122, 0.06)" }}
                    contentStyle={{
                      backgroundColor: isDark ? "#111C2E" : "#FFFFFF",
                      color: isDark ? "#F8FAFC" : "#0F172A",
                      borderRadius: "1rem",
                      border: isDark ? "1px solid #1E293B" : "1px solid #E2E8F0",
                      boxShadow: isDark
                        ? "0 10px 25px -5px rgba(0, 0, 0, 0.5)"
                        : "0 10px 25px -5px rgba(0, 0, 0, 0.1)",
                    }}
                    itemStyle={{
                      color: isDark ? "#38BDF8" : "#0F5C7A",
                      fontWeight: 600,
                    }}
                    labelStyle={{
                      color: isDark ? "#94A3B8" : "#64748B",
                      fontWeight: 600,
                      marginBottom: "4px",
                    }}
                    formatter={(value: any) => [`${toBengaliNumber(value)}%`, "উপস্থিতি"]}
                    labelFormatter={(label) => selectedClassId ? `সেশন: ${label}` : `শ্রেণি: ${label}`}
                  />
                  <Bar dataKey="percentage" fill={isDark ? "#38BDF8" : "#0F5C7A"} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="h-80 bg-white dark:bg-[#111C2E] rounded-[20px] p-4 sm:p-6 border border-[#E5E7EB] dark:border-slate-800 shadow-[0_8px_20px_rgba(0,0,0,0.05)] overflow-hidden">
            <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-100 mb-4 text-center">
              দৈনিক হাজিরার হিটম্যাপ
            </h3>
            <div className="flex flex-wrap gap-2 overflow-y-auto h-[calc(100%-2rem)]">
              {heatmapData.map(d => (
                <div key={d.date} className={clsx("w-8 h-8 rounded flex items-center justify-center text-[10px] font-bold text-white shadow-xs", d.percentage > 75 ? "bg-emerald-500" : d.percentage > 50 ? "bg-amber-500" : "bg-rose-500")} title={`${toBengaliNumber(d.date)}: ${toBengaliNumber(d.percentage)}%`}>
                  {toBengaliNumber(d.percentage)}%
                </div>
              ))}
            </div>
          </div>
        </div>

        {!selectedClassId && absentStudentsList.length > 0 && (
          <div className="mb-8 overflow-hidden border border-rose-100 dark:border-rose-950/60 rounded-[20px] shadow-soft bg-rose-50/30 dark:bg-rose-950/20">
            <div className="bg-rose-500 px-4 sm:px-6 py-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h3 className="text-white font-bold flex items-center gap-2 shrink-0">
                  <Users className="w-5 h-5" />
                  অনুপস্থিত শিক্ষার্থীদের তালিকা
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <ClassSelect
                      value={absentFilterClassId}
                      onChange={(id) => { setAbsentFilterClassId(id); setShowAllAbsent(false); }}
                      options={absentFilterOptions.classNames.map(cn => ({ id: cn, name: cn }))}
                      allOptionLabel="সকল শ্রেণি"
                      placeholder="সকল শ্রেণি"
                      size="sm"
                      icon={Filter}
                      title="অনুপস্থিত শ্রেণি নির্বাচন"
                      className="min-w-[140px]"
                      buttonClassName="bg-white/95 dark:bg-slate-900/95 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="relative">
                      <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-rose-400 pointer-events-none" />
                      <input
                        type="date"
                        value={absentFilterStartDate}
                        onChange={(e) => { setAbsentFilterStartDate(e.target.value); setShowAllAbsent(false); }}
                        className="pl-7 pr-2 py-1.5 text-xs font-bold rounded-lg bg-white/90 dark:bg-slate-900/90 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 focus:ring-2 focus:ring-white/30 focus:border-white cursor-pointer w-[130px]"
                        title="শুরুর তারিখ"
                      />
                    </div>
                    <span className="text-white/80 text-xs font-medium">থেকে</span>
                    <div className="relative">
                      <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-rose-400 pointer-events-none" />
                      <input
                        type="date"
                        value={absentFilterEndDate}
                        onChange={(e) => { setAbsentFilterEndDate(e.target.value); setShowAllAbsent(false); }}
                        className="pl-7 pr-2 py-1.5 text-xs font-bold rounded-lg bg-white/90 dark:bg-slate-900/90 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 focus:ring-2 focus:ring-white/30 focus:border-white cursor-pointer w-[130px]"
                        title="শেষ তারিখ"
                      />
                    </div>
                  </div>
                  {isAbsentFilterActive && (
                    <button
                      onClick={() => { setAbsentFilterClassId(""); setAbsentFilterStartDate(""); setAbsentFilterEndDate(""); setShowAllAbsent(false); }}
                      className="px-3 py-1.5 text-xs font-bold rounded-lg bg-white/20 text-white border border-white/30 hover:bg-white/30 transition-colors cursor-pointer"
                    >
                      রিসেট
                    </button>
                  )}
                </div>
              </div>
              {isAbsentFilterActive && (
                <div className="mt-2 text-rose-100 text-xs font-medium">
                  ফলাফল: {toBengaliNumber(filteredAbsentStudents.length)} জন
                  {absentFilterClassId && <span> | শ্রেণি: {absentFilterClassId}</span>}
                  {absentFilterStartDate && <span> | শুরু: {absentFilterStartDate.split('-').reverse().join('.')}</span>}
                  {absentFilterEndDate && <span> | শেষ: {absentFilterEndDate.split('-').reverse().join('.')}</span>}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-rose-50 dark:bg-rose-950/60">
                  <tr>
                    <th className="py-3 px-5 text-xs font-bold text-rose-600 dark:text-rose-300 uppercase tracking-wider border-b border-rose-100 dark:border-rose-900/60">রোল</th>
                    <th className="py-3 px-5 text-xs font-bold text-rose-600 dark:text-rose-300 uppercase tracking-wider border-b border-rose-100 dark:border-rose-900/60">নাম</th>
                    <th className="py-3 px-5 text-xs font-bold text-rose-600 dark:text-rose-300 uppercase tracking-wider border-b border-rose-100 dark:border-rose-900/60">শ্রেণি</th>
                    <th className="py-3 px-5 text-xs font-bold text-rose-600 dark:text-rose-300 uppercase tracking-wider border-b border-rose-100 dark:border-rose-900/60">তারিখ</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAllAbsent ? filteredAbsentStudents : filteredAbsentStudents.slice(0, 50)).map((s) => (
                    <tr key={s.id} className="border-b border-rose-50 dark:border-rose-950/40 hover:bg-rose-100/50 dark:hover:bg-rose-950/30 transition-colors">
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-200 font-medium text-sm">{s.roll}</td>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-100 font-bold text-sm">{s.name}</td>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-200 font-medium text-sm">
                        <span className="bg-white dark:bg-rose-900/60 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-200 text-xs">
                          {s.className}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-slate-500 dark:text-slate-400 text-xs">{s.date}</td>
                    </tr>
                  ))}
                  {filteredAbsentStudents.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center py-8 text-slate-400 dark:text-slate-500 text-sm">
                        এই ফিল্টারে কোন অনুপস্থিত শিক্ষার্থী পাওয়া যায়নি।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {!showAllAbsent && filteredAbsentStudents.length > 50 && (
                <button 
                  onClick={() => setShowAllAbsent(true)}
                  className="w-full p-3 text-center text-xs text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  আরও {toBengaliNumber(filteredAbsentStudents.length - 50)} জন অনুপস্থিত আছে... (সব দেখুন)
                </button>
              )}
              {showAllAbsent && filteredAbsentStudents.length > 50 && (
                <button 
                  onClick={() => setShowAllAbsent(false)}
                  className="w-full p-3 text-center text-xs text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  সংক্ষিপ্ত করুন
                </button>
              )}
            </div>
          </div>
        )}

        <div className="overflow-x-auto border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-[#111C2E] rounded-[20px] shadow-[0_8px_20px_rgba(0,0,0,0.05)] max-w-full">
          <div className="bg-slate-50 dark:bg-slate-900/60 px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-slate-700 dark:text-slate-200 font-bold flex items-center gap-2">
              <Users className="w-5 h-5" />
              {selectedClassId ? "শিক্ষার্থীর পারফরম্যান্স" : "শ্রেণি ভিত্তিক পারফরম্যান্স"}
            </h3>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              মোট সেশন: {toBengaliNumber(selectedPeriodSessionStats.totalSessions)} বার ({toBengaliNumber(selectedPeriodSessionStats.uniqueDays)} দিন)
            </span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8F9FA] dark:bg-slate-900/90 sticky top-0 z-10">
              <tr>
                <th className="py-3.5 px-5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                  {selectedClassId ? "রোল" : "#"}
                </th>
                <th className="py-3.5 px-5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                  {selectedClassId ? "শিক্ষার্থীর নাম" : "শ্রেণির নাম"}
                </th>
                {!selectedClassId && (
                  <th className="text-center py-3.5 px-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                    মোট সেশন
                  </th>
                )}
                <th className="hidden sm:table-cell text-center py-3.5 px-5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                  উপস্থিত
                </th>
                <th className="hidden sm:table-cell text-center py-3.5 px-5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                  অনুপস্থিত
                </th>
                <th className="hidden sm:table-cell text-center py-3.5 px-5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                  ছুটি
                </th>
                <th className="text-center py-3.5 px-5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E5E7EB] dark:border-slate-800">
                  শতকরা
                </th>
              </tr>
            </thead>
            <tbody>
              {reportData.map((item, index) => (
                <tr
                  key={item.id}
                  className="border-b border-[#E5E7EB] dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-4 px-5 text-slate-800 dark:text-slate-200 font-medium text-sm sm:text-base tabular-nums">
                    {selectedClassId ? toBengaliNumber(item.roll) : toBengaliNumber(index + 1)}
                  </td>
                  <td className="py-4 px-5 text-slate-800 dark:text-slate-100 font-bold text-sm sm:text-base truncate max-w-[150px] sm:max-w-none">
                    {item.name}
                  </td>
                  {!selectedClassId && (
                    <td className="py-4 px-4 text-center text-[#0F5C7A] dark:text-teal-300 font-bold text-sm sm:text-base tabular-nums">
                      {toBengaliNumber(item.sessions)}
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 ml-1">
                        ({toBengaliNumber(item.uniqueDays)} দিন)
                      </span>
                    </td>
                  )}
                  <td className="hidden sm:table-cell py-4 px-5 text-center text-emerald-600 dark:text-emerald-400 font-medium text-sm sm:text-base tabular-nums">
                    {toBengaliNumber(item.present)}
                  </td>
                  <td className="hidden sm:table-cell py-4 px-5 text-center text-rose-600 dark:text-rose-400 font-medium text-sm sm:text-base tabular-nums">
                    {toBengaliNumber(item.absent)}
                  </td>
                  <td className="hidden sm:table-cell py-4 px-5 text-center text-indigo-600 dark:text-indigo-400 font-medium text-sm sm:text-base tabular-nums">
                    {toBengaliNumber(item.leave)}
                  </td>
                  <td className="py-4 px-5 text-center tabular-nums">
                    <span
                      className={clsx(
                        "px-2.5 py-1 rounded-full text-xs font-bold border",
                        item.percentage >= 75
                          ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                          : item.percentage >= 50
                            ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                            : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
                      )}
                    >
                      {toBengaliNumber(item.percentage)}%
                    </span>
                  </td>
                </tr>
              ))}
              {reportData.length === 0 && (
                <tr>
                  <td colSpan={selectedClassId ? 6 : 7} className="text-center py-12 text-slate-500">
                    এই সময়ের জন্য কোন হাজিরার রেকর্ড পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <DataBackupModal isOpen={isBackupModalOpen} onClose={() => setIsBackupModalOpen(false)} />
    </div>
  );
};

export default React.memo(Reports);

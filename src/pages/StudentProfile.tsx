import React, { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../hooks/useAuth";
import { useClasses } from "../hooks/useClasses";
import { useAcademicYears } from "../hooks/useAcademicYears";
import { useExams } from "../hooks/useExams";
import { useSubjects } from "../hooks/useSubjects";
import { useStudents } from "../hooks/useStudents";
import { useStudentAttendance } from "../hooks/useStudentAttendance";
import { useFeeCollections } from "../hooks/useFeeCollections";
import { useFeeCategories } from "../hooks/useFeeCategories";
import { HIJRI_MONTHS } from "../constants/hijri";
import { db } from "../firebase";

const StudentEditModal = lazy(() => import("../components/StudentEditModal"));
const ImageModal = lazy(() => import("../components/ImageModal"));
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { User, BookOpen, Calendar, ArrowLeft, CheckCircle, XCircle, Award, ArrowUpDown, Pencil, CreditCard } from "lucide-react";
import { Student, Result, Subject, AttendanceStatus } from "../types";
import { calculateResultMetrics } from "../utils/resultCalculations";
import { toBengaliNumber, formatAcademicYear } from "../utils/dateFormatter";
import toast from "react-hot-toast";
import { clsx } from "clsx";

const StudentProfile: React.FC = () => {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { user, orgId, role } = useAuth();
  const { classes } = useClasses(orgId, user, role);
  const { academicYears } = useAcademicYears(orgId, user);
  const { exams } = useExams(orgId, user);
  const { subjects } = useSubjects(orgId, user);
  const { updateStudent } = useStudents(orgId, user, role);
  
  // Fee hooks
  const { categories } = useFeeCategories(orgId);
  const { collections: feeCollections } = useFeeCollections(orgId);

  const [student, setStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({ present: 0, absent: 0, leave: 0 });
  const [allAttendanceSessions, setAllAttendanceSessions] = useState<any[]>([]);
  const [lastExamRank, setLastExamRank] = useState<string>("-");
  const [lastExamGrade, setLastExamGrade] = useState<string>("-");
  const [loading, setLoading] = useState(true);
  const [historyRanks, setHistoryRanks] = useState<{[key: string]: string}>({});
  const [orgCustomFields, setOrgCustomFields] = useState<any[]>([]);
  const [gradingSystem, setGradingSystem] = useState<'madrasa' | 'general'>('madrasa');
  const [strictFailing, setStrictFailing] = useState<boolean>(true);
  const [defaultPassMark, setDefaultPassMark] = useState<number>(33);

  useEffect(() => {
    const fetchStudentAndAttendance = async () => {
      if (!orgId || !studentId) return;
      try {
        const orgRef = doc(db, `organizations`, orgId);
        const orgSnap = await getDoc(orgRef);
        if (orgSnap.exists()) {
          const orgData = orgSnap.data();
          if (orgData.studentCustomFields) {
            setOrgCustomFields(orgData.studentCustomFields);
          }
          if (orgData.gradingSystem) {
            setGradingSystem(orgData.gradingSystem);
          }
          if (orgData.strictFailing !== undefined) {
            setStrictFailing(Boolean(orgData.strictFailing));
          }
          if (orgData.defaultPassMark !== undefined) {
            setDefaultPassMark(Number(orgData.defaultPassMark));
          }
        }

        // Fetch student info
        const studentRef = doc(db, `organizations/${orgId}/students`, studentId);
        const studentSnap = await getDoc(studentRef);
        if (studentSnap.exists()) {
          const studentData = studentSnap.data() as Student;
          setStudent(studentData);
          
          // Fetch all attendance sessions for the class
          const sessionsRef = collection(db, `organizations/${orgId}/attendance_sessions`);
          const attendanceQuery = query(sessionsRef, where("classId", "==", studentData.classId));
          const attendanceSnapshot = await getDocs(attendanceQuery);
          
          const sessions: any[] = [];
          
          attendanceSnapshot.docs.forEach(doc => {
            const session = doc.data();
            sessions.push({ id: doc.id, ...session });
          });

          // Group sessions by date (same as Reports.tsx logic) to avoid
          // counting the same day multiple times when multiple sessions exist.
          const sessionsByDate = new Map<string, any[]>();
          sessions.forEach(session => {
            const date = session.date;
            if (!sessionsByDate.has(date)) sessionsByDate.set(date, []);
            sessionsByDate.get(date)!.push(session);
          });

          let presentCount = 0;
          let absentCount = 0;
          let leaveCount = 0;

          sessionsByDate.forEach((sessionsOnDate) => {
            // Resolve the best status for this student on this date
            // Priority: Present > Leave > Absent
            let dayStatus: string | null = null;
            sessionsOnDate.forEach(session => {
              const studentRecord = session.students?.find((s: any) => s.studentId === studentId);
              if (studentRecord) {
                if (studentRecord.status === AttendanceStatus.Present || studentRecord.status === 'late') {
                  dayStatus = 'present';
                } else if (studentRecord.status === AttendanceStatus.Leave) {
                  if (dayStatus !== 'present') dayStatus = 'leave';
                } else if (studentRecord.status === AttendanceStatus.Absent) {
                  if (dayStatus === null) dayStatus = 'absent';
                }
              }
            });
            if (dayStatus === 'present') presentCount++;
            else if (dayStatus === 'absent') absentCount++;
            else if (dayStatus === 'leave') leaveCount++;
          });

          setAttendanceStats({ present: presentCount, absent: absentCount, leave: leaveCount });
          setAllAttendanceSessions(sessions);
        } else {
          toast.error("শিক্ষার্থী খুঁজে পাওয়া যায়নি।");
          navigate("/students");
        }
      } catch (error) {
        console.error("Error fetching student/attendance:", error);
      }
    };

    fetchStudentAndAttendance();
  }, [orgId, studentId, navigate]);

  // Real-time results listener
  useEffect(() => {
    if (!orgId || !studentId) return;

    const resultsRef = collection(db, `organizations/${orgId}/results`);
    let q = query(resultsRef, where("student_id", "==", studentId));
    
    if (role !== 'admin' && role !== 'teacher') {
      q = query(q, where("status", "==", "published"));
    }

    const unsub = onSnapshot(q, (snapshot) => {
      const loadedResults = snapshot.docs.map(doc => doc.data() as Result);
      setResults(loadedResults);
      setLoading(false);
    }, (error) => {
      console.error("Error listening to results:", error);
      setLoading(false);
    });

    return () => unsub();
  }, [orgId, studentId, role]);

  // Rank calculation effect
  useEffect(() => {
    const calculateRank = async () => {
      if (!orgId || !studentId || results.length === 0 || subjects.length === 0) {
        setLastExamRank("-");
        setLastExamGrade("-");
        return;
      }

      try {
        // Find the latest result to identify the latest exam
        const sortedResults = [...results].sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
        const latestResult = sortedResults[0];
        
        if (!latestResult) {
          setLastExamRank("-");
          setLastExamGrade("-");
          return;
        }

        const latestExamId = latestResult.exam_id;
        const latestClassId = latestResult.class_id;

        const resultsRef = collection(db, `organizations/${orgId}/results`);
        let allResultsQuery = query(
          resultsRef, 
          where("exam_id", "==", latestExamId),
          where("class_id", "==", latestClassId)
        );
        
        if (role !== 'admin' && role !== 'teacher') {
          allResultsQuery = query(allResultsQuery, where("status", "==", "published"));
        }
        
        const allResultsSnapshot = await getDocs(allResultsQuery);
        const allResults = allResultsSnapshot.docs.map(doc => doc.data() as Result);

        // Group by student
        const studentTotals = allResults.reduce((acc, r) => {
          if (!acc[r.student_id]) acc[r.student_id] = 0;
          acc[r.student_id] += r.marks;
          return acc;
        }, {} as { [key: string]: number });

        const examSubjects = subjects.filter(s => s.classId === latestClassId);
        const studentResults = results.filter(r => r.exam_id === latestExamId);
        
        const allStudentMetrics = Object.entries(studentTotals).map(([sId, total]) => ({
          studentId: sId,
          totalMarks: total,
          hasFailed: false // Simplified for rank calculation
        }));

        const { grade, rank } = calculateResultMetrics(studentResults, examSubjects, allStudentMetrics, gradingSystem, strictFailing, defaultPassMark, studentId);
        setLastExamGrade(grade);
        setLastExamRank(rank);
      } catch (error) {
        console.error("Error calculating rank:", error);
      }
    };

    calculateRank();
  }, [orgId, studentId, results, subjects, role, gradingSystem, strictFailing, defaultPassMark]);

  useEffect(() => {
    const fetchHistoryRanks = async () => {
      if (!orgId || results.length === 0) return;
      
      const grouped = results.reduce((acc, result) => {
        const key = `${result.academic_year_id}_${result.exam_id}`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(result);
        return acc;
      }, {} as { [key: string]: Result[] });

      const newRanks: {[key: string]: string} = {};

      for (const [key, groupResults] of Object.entries(grouped)) {
        const [yearId, examId] = key.split('_');
        const classId = groupResults[0].class_id;
        
        try {
          const resultsRef = collection(db, `organizations/${orgId}/results`);
          let q = query(
            resultsRef,
            where("academic_year_id", "==", yearId),
            where("exam_id", "==", examId),
            where("class_id", "==", classId)
          );
          
          if (role !== 'admin' && role !== 'teacher') {
            q = query(q, where("status", "==", "published"));
          }
          
          const snapshot = await getDocs(q);
          const allResults = snapshot.docs.map(doc => doc.data() as Result);
          
          const studentTotals: { [key: string]: number } = {};
          allResults.forEach(r => {
            studentTotals[r.student_id] = (studentTotals[r.student_id] || 0) + r.marks;
          });
          
          const allStudentMetrics = Object.entries(studentTotals).map(([sId, total]) => ({
            studentId: sId,
            totalMarks: total,
            hasFailed: false
          }));

          const classSubjects = subjects.filter(s => s.classId === classId);
          const { rank } = calculateResultMetrics(groupResults, classSubjects, allStudentMetrics, gradingSystem, strictFailing, defaultPassMark, studentId);
          newRanks[key] = rank;
        } catch (error) {
          console.error("Error fetching rank for history:", error);
        }
      }
      
      setHistoryRanks(newRanks);
    };
    
    fetchHistoryRanks();
  }, [orgId, results, subjects, role, gradingSystem, strictFailing, defaultPassMark, studentId]);

  const academicHistory = useMemo(() => {
    if (!student || results.length === 0) return [];

    // Group results by academic year and exam
    const grouped = results.reduce((acc, result) => {
      const key = `${result.academic_year_id}_${result.exam_id}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(result);
      return acc;
    }, {} as { [key: string]: Result[] });

    const history = Object.entries(grouped).map(([key, examResults]) => {
      const [ayId, examId] = key.split("_");
      const ay = academicYears.find(a => a.id === ayId);
      const exam = exams.find(e => e.id === examId);
      const classData = classes.find(c => c.id === examResults[0].class_id);
      
      const examSubjects = subjects.filter(s => s.classId === examResults[0].class_id);
      
      // For rank, we'd ideally need all results for that exam, but here we just show metrics
      const { totalMarks, percentage, grade } = calculateResultMetrics(examResults, examSubjects, undefined, gradingSystem, strictFailing, defaultPassMark, studentId);

      return {
        academicYear: formatAcademicYear(ay),
        exam: exam?.name || "N/A",
        class: classData?.name || "N/A",
        totalMarks,
        percentage,
        grade,
        rank: historyRanks[key] ? toBengaliNumber(historyRanks[key]) : "-",
        academicYearId: ayId
      };
    });

    // Sort by academic year (assuming year_name can be sorted or we use ID)
    return history.sort((a, b) => b.academicYear.localeCompare(a.academicYear));
  }, [student, results, academicYears, exams, classes, subjects, historyRanks, gradingSystem, strictFailing, defaultPassMark, studentId]);

  const [isAttendanceExpanded, setIsAttendanceExpanded] = useState(false);
  const [attendanceSortOrder, setAttendanceSortOrder] = useState<'asc' | 'desc'>('desc');

  const studentAttendance = useStudentAttendance(studentId || "", allAttendanceSessions);
  
  const sortedAttendance = useMemo(() => {
    const parseDateString = (dateStr: string) => {
      if (!dateStr) return 0;
      const parts = dateStr.split(' ');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        return new Date(year, month, day).getTime();
      }
      return new Date(dateStr).getTime() || 0;
    };

    return [...studentAttendance].sort((a, b) => {
      const dateA = parseDateString(a.date);
      const dateB = parseDateString(b.date);
      return attendanceSortOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });
  }, [studentAttendance, attendanceSortOrder]);

  const handleUpdateStudent = (data: Partial<Student>) => {
    if (editingStudent) {
      updateStudent(editingStudent.id, data);
      setStudent(prev => prev ? { ...prev, ...data } : null);
      setEditingStudent(null);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0F5C7A]"></div>
      </div>
    );
  }

  if (!student) return null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#060D17] font-sans pb-12 transition-colors">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-[#0F9D8A] to-[#3B82F6] pt-8 pb-24 px-4 rounded-b-[32px] shadow-lg relative z-0">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            to="/students"
            className="w-10 h-10 flex items-center justify-center bg-white/20 backdrop-blur-md hover:bg-white/30 rounded-full transition-all text-white shadow-sm active:scale-95"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h2 className="text-lg font-semibold text-white tracking-wide">শিক্ষার্থীর প্রোফাইল</h2>
          <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.3)] border border-white/20">
            <User className="w-5 h-5 text-white" />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 -mt-16 relative z-10">
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          {/* Left Column: Profile & Stats & Info */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Profile Card (Hero Section) */}
            <motion.div variants={itemVariants} className="bg-white/90 dark:bg-[#111C2E] backdrop-blur-xl rounded-[24px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)] border border-white/50 dark:border-slate-800 overflow-hidden relative">
              {/* Top gradient header inside card */}
              <div className="h-24 bg-gradient-to-br from-[#0F9D8A]/10 to-[#3B82F6]/10 relative">
                {/* Glass effect overlay */}
                <div className="absolute inset-0 bg-white/30 dark:bg-slate-900/40 backdrop-blur-sm"></div>
              </div>
              
              <div className="px-6 pb-8 -mt-12 relative flex flex-col items-center text-center">
                <div 
                  onClick={() => student.photoUrl && setIsImageModalOpen(true)}
                  className={clsx(
                    "relative w-24 h-24 rounded-full bg-white dark:bg-slate-800 shadow-[0_8px_24px_rgba(15,157,138,0.15)] flex items-center justify-center overflow-hidden mb-4 border-4 border-white dark:border-slate-700",
                    student.photoUrl && "cursor-pointer hover:scale-105 transition-transform"
                  )}
                >
                  {student.photoUrl ? (
                    <img src={student.photoUrl} alt={student.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <User className="w-12 h-12 text-[#0F9D8A] dark:text-[#38BDF8]" />
                  )}
                </div>
                
                <h3 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{student.name}</h3>
                
                {student.isActive === false && (
                  <span className="px-3 py-1 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-full mt-2 shadow-sm border border-rose-200 dark:border-rose-900/40">
                    আর্কাইভ করা
                  </span>
                )}
                
                <div className="flex items-center gap-2 mt-2 text-sm">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">ID: <span className="text-[#3B82F6] dark:text-[#38BDF8] font-mono font-bold">{student.studentUid || "N/A"}</span></span>
                  <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700"></span>
                  <span className="text-slate-500 dark:text-slate-400 font-medium">রোল: <span className="text-slate-700 dark:text-slate-200 font-bold">{toBengaliNumber(student.roll)}</span></span>
                </div>

                <Link
                  to={`/certificates/create/testimonial?studentId=${student.id}&classId=${student.classId}`}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 hover:bg-[#0F5C7A] hover:text-white transition-colors"
                >
                  <Award className="w-4 h-4" />
                  <span>সনদপত্র তৈরি করুন</span>
                </Link>

                {/* Edit Button */}
                <button
                  onClick={() => setEditingStudent(student)}
                  className="absolute top-6 right-6 w-12 h-12 bg-gradient-to-br from-[#0F9D8A] to-[#22C55E] text-white rounded-full flex items-center justify-center shadow-[0_8px_20px_rgba(34,197,94,0.3)] hover:shadow-[0_12px_25px_rgba(34,197,94,0.4)] transition-all active:scale-95"
                  aria-label="Edit Profile"
                >
                  <Pencil className="w-5 h-5" />
                </button>
              </div>
            </motion.div>

            {/* Stats Section */}
            <motion.div variants={itemVariants} className="grid grid-cols-3 gap-4">
              <div className="bg-white dark:bg-[#111C2E] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center gap-2 relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-br from-[#22C55E]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <div className="w-10 h-10 rounded-full bg-[#22C55E]/10 dark:bg-emerald-950/50 flex items-center justify-center shrink-0 shadow-inner">
                  <CheckCircle className="w-5 h-5 text-[#22C55E] dark:text-emerald-400" />
                </div>
                <div className="text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">উপস্থিত</p>
                  <p className="text-xl font-bold text-slate-800 dark:text-white">{toBengaliNumber(attendanceStats.present)}</p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#111C2E] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center gap-2 relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-br from-[#EF4444]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <div className="w-10 h-10 rounded-full bg-[#EF4444]/10 dark:bg-rose-950/50 flex items-center justify-center shrink-0 shadow-inner">
                  <XCircle className="w-5 h-5 text-[#EF4444] dark:text-rose-400" />
                </div>
                <div className="text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">অনুপস্থিত</p>
                  <p className="text-xl font-bold text-slate-800 dark:text-white">{toBengaliNumber(attendanceStats.absent)}</p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#111C2E] rounded-[20px] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center gap-2 relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-amber-950/50 flex items-center justify-center shrink-0 shadow-inner">
                  <Calendar className="w-5 h-5 text-orange-500 dark:text-amber-400" />
                </div>
                <div className="text-center">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">ছুটি</p>
                  <p className="text-xl font-bold text-slate-800 dark:text-white">{toBengaliNumber(attendanceStats.leave)}</p>
                </div>
              </div>
            </motion.div>

            {/* Info Section */}
            <motion.div variants={itemVariants} className="space-y-4">
              <div className="flex items-center gap-2 px-2 mb-2">
                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center">
                  <User className="w-4 h-4 text-[#3B82F6] dark:text-blue-400" />
                </div>
                <h4 className="text-lg font-bold text-slate-800 dark:text-white">ব্যক্তিগত তথ্য</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">শিক্ষাবর্ষ</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{formatAcademicYear(academicYears.find(ay => ay.is_active))}</p>
                </div>

                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">শ্রেণি</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{classes.find(c => c.id === student.classId)?.name || "N/A"}</p>
                </div>
                
                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">পিতার নাম</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{student.fatherName || "-"}</p>
                </div>

                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">লিঙ্গ (Gender)</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{student.gender || "পুরুষ"}</p>
                </div>
                
                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">ফোন</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {student.phone ? (
                      <a href={`tel:${student.phone}`} className="hover:text-[#3B82F6] dark:hover:text-[#38BDF8] transition-colors">{student.phone}</a>
                    ) : "-"}
                  </p>
                </div>
                
                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">রক্তের গ্রুপ</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{student.bloodGroup || "-"}</p>
                </div>
                
                <div className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                  <p className="text-xs text-slate-400 font-medium mb-1">ঠিকানা</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{student.address || "-"}</p>
                </div>

                {student.customFields && Object.entries(student.customFields).map(([fieldId, value]) => {
                  const fieldDef = orgCustomFields.find(f => f.id === fieldId);
                  if (!fieldDef) return null;
                  return (
                    <div key={fieldId} className="bg-white dark:bg-[#111C2E] p-4 rounded-[16px] shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-slate-800 hover:shadow-[0_4px_15px_rgba(0,0,0,0.04)] transition-all">
                      <p className="text-xs text-slate-400 font-medium mb-1">{fieldDef.name}</p>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{value || "-"}</p>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* Right Column: Academic History */}
          <motion.div variants={itemVariants} className="lg:col-span-2">
            <div className="flex items-center gap-2 px-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-teal-50 dark:bg-teal-950/40 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-[#0F9D8A] dark:text-teal-400" />
              </div>
              <h4 className="text-lg font-bold text-slate-800 dark:text-white">একাডেমিক ইতিহাস</h4>
            </div>

            <div className="bg-white dark:bg-[#111C2E] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">শিক্ষাবর্ষ</th>
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">পরীক্ষা</th>
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">শ্রেণি</th>
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">মোট নম্বর</th>
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">শতকরা</th>
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">বিভাগ</th>
                      <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">মেধাক্রম</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
                    {academicHistory.length > 0 ? (
                      academicHistory.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-4 px-5 text-sm font-medium text-slate-800 dark:text-slate-100">{item.academicYear}</td>
                          <td className="py-4 px-5 text-sm text-slate-600 dark:text-slate-300">{item.exam}</td>
                          <td className="py-4 px-5 text-sm text-slate-600 dark:text-slate-300">{item.class}</td>
                          <td className="py-4 px-5 text-sm text-slate-800 dark:text-slate-100 text-center font-bold">{toBengaliNumber(item.totalMarks)}</td>
                          <td className="py-4 px-5 text-sm text-slate-600 dark:text-slate-300 text-center">{toBengaliNumber(item.percentage)}%</td>
                          <td className="py-4 px-5 text-sm font-bold text-[#0F9D8A] dark:text-teal-400 text-center">{item.grade}</td>
                          <td className="py-4 px-5 text-sm font-bold text-[#3B82F6] dark:text-blue-400 text-center">{item.rank}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400 dark:text-slate-500 text-sm">
                          কোন ফলাফল পাওয়া যায়নি।
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            {/* Attendance History Section */}
            <motion.div variants={itemVariants} className="mt-8">
              <div 
                onClick={() => setIsAttendanceExpanded(!isAttendanceExpanded)}
                className="flex items-center justify-between w-full gap-2 px-2 mb-4 bg-white dark:bg-[#111C2E] p-4 rounded-[20px] shadow-sm border border-slate-100 dark:border-slate-800 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h4 className="text-lg font-bold text-slate-800 dark:text-white">হাজিরা ইতিহাস</h4>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setAttendanceSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                  }}
                  className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <ArrowUpDown className="w-4 h-4" />
                  {attendanceSortOrder === 'asc' ? 'পুরানো থেকে নতুন' : 'নতুন থেকে পুরানো'}
                </button>
              </div>

              {isAttendanceExpanded && (
                <div className="bg-white dark:bg-[#111C2E] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                          <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">তারিখ</th>
                          <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">সময়</th>
                          <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">অবস্থা</th>
                          <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">নোট</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
                        {sortedAttendance.length > 0 ? (
                          sortedAttendance.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="py-4 px-5 text-sm text-slate-800 dark:text-slate-100">{item.date}</td>
                              <td className="py-4 px-5 text-sm text-slate-600 dark:text-slate-300">{item.time}</td>
                              <td className="py-4 px-5 text-sm text-center">
                                <span className={clsx(
                                  "px-3 py-1 rounded-full text-xs font-bold",
                                  item.status === AttendanceStatus.Present 
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400" 
                                    : item.status === AttendanceStatus.Leave
                                    ? "bg-orange-100 text-orange-700 dark:bg-amber-950/60 dark:text-amber-400"
                                    : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                                )}>
                                  {item.status === AttendanceStatus.Present ? "উপস্থিত" : item.status === AttendanceStatus.Leave ? "ছুটি" : "অনুপস্থিত"}
                                </span>
                              </td>
                              <td className="py-4 px-5 text-sm text-slate-600 dark:text-slate-300">{item.note || "-"}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-slate-400 dark:text-slate-500 text-sm">
                              কোন হাজিরা রেকর্ড পাওয়া যায়নি।
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
            {/* Fee History Section */}
            <motion.div variants={itemVariants} className="mt-8">
              <div className="flex items-center gap-2 px-2 mb-4">
                <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <h4 className="text-lg font-bold text-slate-800 dark:text-white">ফি প্রদানের ইতিহাস</h4>
              </div>

              <div className="bg-white dark:bg-[#111C2E] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                        <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">হিজরি সন ও মাস</th>
                        <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider">খাতসমূহ</th>
                        <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">মোট প্রদান</th>
                        <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-center">তারিখ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
                      {feeCollections.filter(c => c.studentId === student.id).length > 0 ? (
                        feeCollections
                          .filter(c => c.studentId === student.id)
                          .sort((a, b) => {
                            if (a.hijriYear !== b.hijriYear) return b.hijriYear - a.hijriYear;
                            return b.hijriMonth - a.hijriMonth;
                          })
                          .map((record, idx) => {
                            const monthName = HIJRI_MONTHS.find(m => m.id === record.hijriMonth)?.name || record.hijriMonth;
                            const dateStr = record.datePaid?.toDate ? record.datePaid.toDate().toLocaleDateString('bn-BD') : '-';
                            
                            return (
                              <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="py-4 px-5 text-sm font-medium text-slate-800 dark:text-slate-100">
                                  {toBengaliNumber(record.hijriYear)} - {monthName}
                                </td>
                                <td className="py-4 px-5 text-sm text-slate-600 dark:text-slate-300">
                                  <div className="flex flex-wrap gap-1">
                                    {record.payments.map((p, i) => {
                                      const catName = categories.find(c => c.id === p.categoryId)?.name || 'Unknown';
                                      return (
                                        <span key={i} className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-transparent dark:border-slate-700/60 text-xs rounded-md">
                                          {catName}: ৳{toBengaliNumber(p.amount)}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </td>
                                <td className="py-4 px-5 text-sm font-bold text-green-600 dark:text-emerald-400 text-center">
                                  ৳{toBengaliNumber(record.totalAmount)}
                                </td>
                                <td className="py-4 px-5 text-sm text-slate-500 dark:text-slate-400 text-center">
                                  {dateStr}
                                </td>
                              </tr>
                            );
                          })
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-10 text-center text-slate-400 dark:text-slate-500 text-sm">
                            কোন ফি প্রদানের রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>

          </motion.div>
        </motion.div>
        
        <Suspense fallback={null}>
          {editingStudent && (
            <StudentEditModal
              student={editingStudent}
              onClose={() => setEditingStudent(null)}
              onSave={handleUpdateStudent}
            />
          )}

          {student.photoUrl && (
            <ImageModal
              isOpen={isImageModalOpen}
              onClose={() => setIsImageModalOpen(false)}
              imageUrl={student.photoUrl}
              title={student.name}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
};

export default StudentProfile;

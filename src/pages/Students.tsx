import React, { useState, useMemo, useRef, lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useClasses } from "../hooks/useClasses";
import { useStudents } from "../hooks/useStudents";
import { useAttendance } from "../hooks/useAttendance";
import { useStudentAttendance } from "../hooks/useStudentAttendance";
import { useAcademicYears } from "../hooks/useAcademicYears";
import { Plus, Edit, Trash2, Search, Eye, X, Upload, Download, ChevronDown, Calendar, User, CheckCircle, ArrowRight, Users, Printer, MoreHorizontal, Info, FileSpreadsheet, FileText, SlidersHorizontal, Droplet } from "lucide-react";
import { Student } from "../types";
import { toBengaliNumber, toBengaliDate, toEnglishNumber } from "../utils/dateFormatter";
import { exportBlobFile, exportHtmlStringAsPdf } from "../utils/nativeFileExport";
import { Capacitor } from "@capacitor/core";
import clsx from "clsx";
import toast from "react-hot-toast";
import ConfirmationDialog from "../components/ConfirmationDialog";
import { ClassSelect } from "../components/ClassSelect";
import Fuse from "fuse.js";

const StudentAddModal = lazy(() => import("../components/StudentAddModal"));
const StudentEditModal = lazy(() => import("../components/StudentEditModal"));
const CustomFieldsModal = lazy(() => import("../components/CustomFieldsModal"));
const CsvImportInstructionsModal = lazy(() => import("../components/CsvImportInstructionsModal"));
const ImageModal = lazy(() => import("../components/ImageModal"));
const StudentPromotionModal = lazy(() => import("../components/StudentPromotionModal"));
const StudentCsvReconcileModal = lazy(() => import("../components/StudentCsvReconcileModal"));
import type { ImportedCsvStudentRow } from "../components/StudentCsvReconcileModal";

// Bengali character normalization
const normalizeBengali = (text: string) => {
  return text
    .replace(/[\u09BC\u09BE-\u09CD\u09D7]/g, '') // Remove diacritics/matras
    .replace(/[\u0981-\u0983]/g, '') // Remove chandrabindu, anusvara, visarga
    .toLowerCase();
};

const Students: React.FC = () => {
  const navigate = useNavigate();
  const { user, orgId, role, orgName } = useAuth();
  const { classes } = useClasses(orgId, user, role);
  const { academicYears } = useAcademicYears(orgId, user);
  const { students, addStudent, updateStudent, bulkReconcileStudents, archiveStudent, restoreStudent, permanentDeleteStudent, bulkAddStudents, deleteAllArchivedStudents, promoteStudents } =
    useStudents(orgId, user, role);

  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

  const { attendanceSessions } = useAttendance(orgId, user, classes, students, role, {
    skipFetch: !viewingStudent
  });

  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [bloodGroupFilter, setBloodGroupFilter] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingImage, setViewingImage] = useState<{ url: string; name: string } | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [studentToPermanentDelete, setStudentToPermanentDelete] = useState<Student | null>(null);
  const [showDeleteAllArchivedModal, setShowDeleteAllArchivedModal] = useState(false);
  const [isPromotionModalOpen, setIsPromotionModalOpen] = useState(false);
  const [isCustomFieldsModalOpen, setIsCustomFieldsModalOpen] = useState(false);
  const [isCsvInstructionsModalOpen, setIsCsvInstructionsModalOpen] = useState(false);
  const [pendingCsvReconcileRows, setPendingCsvReconcileRows] = useState<ImportedCsvStudentRow[] | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(event.target as Node)) {
        setIsActionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
    if (selectedStudents.size === paginatedStudents.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(paginatedStudents.map(s => s.id)));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedStudents.size === 0) return;
    
    // Store size before clearing
    const count = selectedStudents.size;
    
    // Process sequentially or using Promise.all to ensure completion
    const promises = Array.from(selectedStudents).map(studentId => {
      const student = allStudentsList.find(s => s.id === studentId);
      if (student) {
        return archiveStudent(student.id, student.classId);
      }
      return Promise.resolve();
    });
    
    await Promise.all(promises);
    
    setSelectedStudents(new Set());
    toast.success(`${toBengaliNumber(count)} জন শিক্ষার্থীকে আর্কাইভ করা হয়েছে।`);
  };

  React.useEffect(() => {
    setCurrentPage(1);
    setSelectedStudents(new Set());
  }, [searchQuery, selectedClassId]);

  const studentAttendance = useStudentAttendance(viewingStudent?.id || "", attendanceSessions);

  const allStudentsList = useMemo(() => {
    let list: Student[] = [];
    if (selectedClassId) {
      list = students[selectedClassId] || [];
    } else {
      list = Object.values(students).flat();
    }
    
    return list.filter(s => showArchived ? (!s.isActive && !s.isAlumni) : s.isActive !== false);
  }, [selectedClassId, students, showArchived]);

  const fuse = useMemo(() => {
    const normalizedStudents = allStudentsList.map(s => {
      const className = classes.find(c => c.id === s.classId)?.name || "";
      return {
        ...s,
        className,
        normalizedName: normalizeBengali(s.name),
        normalizedClassName: normalizeBengali(className),
        normalizedPhone: s.phone ? toEnglishNumber(s.phone) : "",
        normalizedAddress: s.address ? normalizeBengali(s.address) : ""
      };
    });
    return new Fuse(normalizedStudents, {
      keys: ['normalizedName', 'roll', 'normalizedClassName', 'studentUid', 'normalizedPhone', 'normalizedAddress'],
      threshold: 0.3,
    });
  }, [allStudentsList, classes]);

  const filteredStudents = useMemo(() => {
    let list = allStudentsList;
    
    if (searchQuery) {
      const queryStr = searchQuery.trim();
      const normalizedQuery = normalizeBengali(queryStr);
      const englishQuery = toEnglishNumber(queryStr);
      
      const exactMatches = list.filter(s => 
        s.roll.toString().includes(englishQuery) || 
        (s.studentUid && s.studentUid.includes(englishQuery)) ||
        (s.phone && toEnglishNumber(s.phone).includes(englishQuery))
      );
      
      if (exactMatches.length > 0) {
        const exactMatchIds = new Set(exactMatches.map(s => s.id));
        const fuzzyMatches = fuse.search(normalizedQuery)
          .map(result => result.item)
          .filter(item => !exactMatchIds.has(item.id));
          
        list = [...exactMatches, ...fuzzyMatches];
      } else {
        list = fuse.search(normalizedQuery).map(result => result.item);
      }
    }
    
    if (bloodGroupFilter) {
      list = list.filter(s => s.bloodGroup === bloodGroupFilter);
    }
    
    return list;
  }, [fuse, searchQuery, allStudentsList, bloodGroupFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / itemsPerPage));

  // Ensure current page is valid when total pages or items per page change
  React.useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredStudents.slice(start, start + itemsPerPage);
  }, [filteredStudents, currentPage, itemsPerPage]);

  const handleAddStudent = (name: string, fatherName?: string, phone?: string, address?: string, photoUrl?: string, bloodGroup?: string, gender?: string, customFields?: Record<string, string>) => {
    if (selectedClassId) {
      addStudent(selectedClassId, name, fatherName, phone, address, photoUrl, bloodGroup, gender, customFields);
      setIsAddModalOpen(false);
    }
  };

  const handleUpdateStudent = (data: Partial<Student>) => {
    if (editingStudent) {
      updateStudent(editingStudent.id, data);
      setEditingStudent(null);
    }
  };

  const handleDeleteStudent = (student: Student) => {
    setStudentToDelete(student);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedClassId) return;

    const existingActiveClassStudents = (students[selectedClassId] || []).filter(
      (s) => s.isActive !== false
    );

    if (file.type === "text/csv" || file.name.endsWith(".csv")) {
      const { default: Papa } = await import("papaparse");
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const studentsList: ImportedCsvStudentRow[] = results.data.map((row: any) => {
            // Normalize keys to handle things like "১. নাম (Name)" or "Phone Number"
            const normalizedRow: Record<string, string> = {};
            Object.keys(row).forEach(key => {
              const normalizedKey = key.toLowerCase().replace(/[\d.()]/g, '').trim();
              normalizedRow[normalizedKey] = row[key];
            });

            const name = normalizedRow['নাম'] || normalizedRow['name'] || normalizedRow['শিক্ষার্থীর নাম'] || normalizedRow['student name'] || row['নাম'] || row['Name'] || row['name'];
            const rollRaw = normalizedRow['রোল'] || normalizedRow['roll'] || normalizedRow['ক্রম'] || row['রোল'] || row['Roll'] || row['roll'];
            const uidRaw = normalizedRow['শিক্ষার্থী আইডি'] || normalizedRow['ইউনিক আইডি'] || normalizedRow['আইডি'] || normalizedRow['studentuid'] || normalizedRow['uid'] || normalizedRow['id'] || row['শিক্ষার্থী আইডি'] || row['ID'];
            const fatherName = normalizedRow['পিতার নাম'] || normalizedRow['fathername'] || normalizedRow['father name'] || normalizedRow['পিতা'] || row['পিতার নাম'] || row['Father Name'] || row['fatherName'];
            const phone = normalizedRow['ফোন নম্বর'] || normalizedRow['ফোন'] || normalizedRow['phone'] || normalizedRow['mobile'] || row['ফোন নম্বর'] || row['Phone'] || row['phone'];
            const address = normalizedRow['ঠিকানা'] || normalizedRow['address'] || row['ঠিকানা'] || row['Address'] || row['address'];
            const bloodGroup = normalizedRow['রক্তের গ্রুপ'] || normalizedRow['bloodgroup'] || normalizedRow['blood group'] || normalizedRow['blood'] || row['রক্তের গ্রুপ'] || row['Blood Group'] || row['bloodGroup'];

            // Check if any recognized header was found
            const hasRecognizedHeader = name || fatherName || phone || address || bloodGroup;

            // If headers don't match at all, fallback to values array
            const values = Object.values(row) as string[];
            
            let finalPhone = (phone || (!hasRecognizedHeader ? values[2] : "") || "").trim();
            let finalAddress = (address || (!hasRecognizedHeader ? values[3] : "") || "").trim();
            
            // Smart swap if finalPhone contains letters and finalAddress looks like a phone number
            // Also handle Bengali numbers
            const isNumeric = (str: string) => /^[\d\u09E6-\u09EF\+\-\s()]+$/.test(str.trim());
            const hasLetters = (str: string) => /[a-zA-Z\u0980-\u09E5\u09F0-\u09FF]/.test(str);
            
            // If phone has letters (like "ঢাকা") OR address is purely numeric (like "01712345678")
            if ((hasLetters(finalPhone) && isNumeric(finalAddress)) || (!isNumeric(finalPhone) && isNumeric(finalAddress))) {
               const temp = finalPhone;
               finalPhone = finalAddress;
               finalAddress = temp;
            }

            const parsedRoll = rollRaw ? Number(toEnglishNumber(String(rollRaw).trim())) : undefined;

            return {
              name: (name || (!hasRecognizedHeader ? values[0] : "") || "").trim(),
              roll: parsedRoll !== undefined && !isNaN(parsedRoll) ? parsedRoll : undefined,
              studentUid: uidRaw ? String(uidRaw).trim() : undefined,
              fatherName: (fatherName || (!hasRecognizedHeader ? values[1] : "") || "").trim(),
              phone: finalPhone,
              address: finalAddress,
              bloodGroup: (bloodGroup || (!hasRecognizedHeader ? values[4] : "") || "").trim(),
            };
          }).filter(s => s.name && s.name !== "");
          
          if (existingActiveClassStudents.length > 0 && studentsList.length > 0) {
            setPendingCsvReconcileRows(studentsList);
          } else {
            bulkAddStudents(selectedClassId, studentsList);
          }
        },
      });
    } else if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const { default: mammoth } = await import("mammoth");
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      const lines = result.value.split("\n");
      const studentsList: ImportedCsvStudentRow[] = lines.map(line => {
        const [name, fatherName, phone, address, bloodGroup] = line.split(",");
        return { 
          name: (name || "").trim(), 
          fatherName: fatherName?.trim(), 
          phone: phone?.trim(), 
          address: address?.trim(),
          bloodGroup: bloodGroup?.trim()
        };
      }).filter(s => s.name);

      if (existingActiveClassStudents.length > 0 && studentsList.length > 0) {
        setPendingCsvReconcileRows(studentsList);
      } else {
        bulkAddStudents(selectedClassId, studentsList);
      }
    } else {
      toast.error("অসমর্থিত ফাইল ফরম্যাট। অনুগ্রহ করে CSV বা DOCX ফাইল আপলোড করুন।");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleExport = async (format: 'csv' | 'docx') => {
    if (format === 'csv') {
      const csvData = allStudentsList.map(s => ({
        'শিক্ষার্থী আইডি': s.studentUid || 'N/A',
        'নাম': s.name,
        'রোল': s.roll,
        'শ্রেণি': classes.find(c => c.id === s.classId)?.name || "N/A",
        'ফোন নম্বর': s.phone || 'N/A',
        'ঠিকানা': s.address || 'N/A',
        'রক্তের গ্রুপ': s.bloodGroup || 'N/A'
      }));
      
      const { default: Papa } = await import("papaparse");
      const csv = Papa.unparse(csvData);
      // Add UTF-8 BOM for Excel to correctly display Bengali characters
      const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
      await exportBlobFile(blob, 'students_list.csv', { title: 'students_list.csv' });
    } else if (format === 'docx') {
      const { Document, Packer, Paragraph, TextRun } = await import('docx');
      const doc = new Document({
        sections: [{
          children: [
            new Paragraph({ text: "Student List", heading: "Heading1" }),
            ...allStudentsList.map(s => new Paragraph({
              children: [
                new TextRun({ text: `${s.roll}. ${s.name} (${classes.find(c => c.id === s.classId)?.name || "N/A"})`, bold: true }),
                new TextRun({ text: `\nFather: ${s.fatherName || "N/A"} | Phone: ${s.phone || "N/A"} | Address: ${s.address || "N/A"}\n\n` })
              ]
            }))
          ]
        }]
      });
      const blob = await Packer.toBlob(doc);
      await exportBlobFile(blob, 'students.docx', { title: 'students.docx' });
    }
  };

  const handlePrint = () => {
    const className = selectedClassId ? classes.find(c => c.id === selectedClassId)?.name : 'সকল শিক্ষার্থী';
    
    // Sort students by roll number for printing
    const sortedStudents = [...filteredStudents].sort((a, b) => a.roll - b.roll);

    if (Capacitor.isNativePlatform()) {
      const nativeHtml = `
        <div style="font-family: sans-serif; padding: 24px; color: #000; background: #fff;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="margin: 0 0 5px 0; font-size: 24px;">${orgName || 'প্রতিষ্ঠান'}</h1>
            <h2 style="margin: 0; font-size: 18px; color: #444;">শ্রেণি: ${className}</h2>
          </div>
          <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
            <thead>
              <tr style="background-color: #f4f4f4;">
                <th style="width: 10%; border: 1px solid #000; padding: 8px; text-align: left; font-size: 14px;">রোল</th>
                <th style="width: 20%; border: 1px solid #000; padding: 8px; text-align: left; font-size: 14px;">ইউনিক আইডি</th>
                <th style="width: 35%; border: 1px solid #000; padding: 8px; text-align: left; font-size: 14px;">নাম</th>
                <th style="width: 35%; border: 1px solid #000; padding: 8px; text-align: left; font-size: 14px;">পিতার নাম</th>
              </tr>
            </thead>
            <tbody>
              ${sortedStudents.map(s => `
                <tr>
                  <td style="border: 1px solid #000; padding: 8px; font-size: 14px;">${toBengaliNumber(s.roll)}</td>
                  <td style="border: 1px solid #000; padding: 8px; font-size: 14px;">${s.studentUid ? toBengaliNumber(s.studentUid) : '-'}</td>
                  <td style="border: 1px solid #000; padding: 8px; font-size: 14px;">${s.name}</td>
                  <td style="border: 1px solid #000; padding: 8px; font-size: 14px;">${s.fatherName || '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      const toastId = toast.loading("PDF তৈরি হচ্ছে...");
      void exportHtmlStringAsPdf(nativeHtml, `students-${className || 'list'}.pdf`)
        .then(() => toast.success("PDF প্রস্তুত হয়েছে!", { id: toastId }))
        .catch(() => toast.error("PDF তৈরি করতে সমস্যা হয়েছে।", { id: toastId }));
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error("Pop-up blocker is preventing printing. Please allow pop-ups for this site.");
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html lang="bn">
        <head>
          <meta charset="UTF-8">
          <title>শিক্ষার্থীর তালিকা - ${className}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #000; }
            .header { text-align: center; margin-bottom: 20px; }
            h1 { margin: 0 0 5px 0; font-size: 24px; }
            h2 { margin: 0; font-size: 18px; color: #444; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #000; padding: 8px; text-align: left; font-size: 14px; }
            th { background-color: #f4f4f4; font-weight: bold; }
            @media print {
              @page { margin: 15mm; }
              body { padding: 0; }
              th { background-color: #f4f4f4 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${orgName || 'প্রতিষ্ঠান'}</h1>
            <h2>শ্রেণি: ${className}</h2>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width: 10%;">রোল</th>
                <th style="width: 20%;">ইউনিক আইডি</th>
                <th style="width: 35%;">নাম</th>
                <th style="width: 35%;">পিতার নাম</th>
              </tr>
            </thead>
            <tbody>
              ${sortedStudents.map(s => `
                <tr>
                  <td>${toBengaliNumber(s.roll)}</td>
                  <td>${s.studentUid ? toBengaliNumber(s.studentUid) : '-'}</td>
                  <td>${s.name}</td>
                  <td>${s.fatherName || '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <script>
            window.onload = () => {
              setTimeout(() => {
                window.print();
                window.onafterprint = () => window.close();
              }, 500);
            };
          </script>
        </body>
      </html>
    `;
    
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const selectedClass = classes.find(c => c.id === selectedClassId);
  const isAssignedTeacher = selectedClass?.teacherIds?.includes(user?.uid || "") || false;
  const canManageStudents = role === 'admin' || role === 'super_admin' || isAssignedTeacher;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 w-full">
        {/* Left Section: Primary actions, Academic actions & Selection */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* File input for CSV/DOCX import */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".csv, .docx"
            className="hidden"
          />

          {/* Delete Selected (Bulk Action) */}
          {selectedStudents.size > 0 && canManageStudents && (
            <button
              onClick={handleDeleteSelected}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[42px] bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/90 font-semibold text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all whitespace-nowrap animate-in fade-in"
            >
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>মুছে ফেলুন ({toBengaliNumber(selectedStudents.size)})</span>
            </button>
          )}

          {/* Add Student (Primary Hero Action) */}
          <button
            onClick={() => setIsAddModalOpen(true)}
            disabled={!selectedClassId || !canManageStudents}
            className={clsx(
              "group inline-flex items-center justify-center gap-2 px-5 py-2.5 h-[42px]",
              "bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white font-semibold text-sm rounded-xl",
              "shadow-[0_4px_14px_rgba(15,118,110,0.25)] hover:shadow-[0_6px_20px_rgba(15,118,110,0.35)]",
              "hover:brightness-105 active:scale-[0.98] transition-all duration-200 whitespace-nowrap",
              (!selectedClassId || !canManageStudents) && "opacity-50 cursor-not-allowed hover:brightness-100 hover:shadow-none active:scale-100"
            )}
          >
            <Plus className="w-4 h-4 stroke-[2.5] transition-transform duration-200 group-hover:rotate-90" />
            <span>শিক্ষার্থী যোগ</span>
          </button>
          {/* Promotion (Academic Workflow - visible on tablet/desktop) */}
          <button
            onClick={() => setIsPromotionModalOpen(true)}
            disabled={!selectedClassId || !canManageStudents || allStudentsList.filter(s => s.isActive !== false).length === 0}
            className={clsx(
              "hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[42px]",
              "bg-emerald-50/90 hover:bg-emerald-100/90 text-emerald-800 border border-emerald-200/90 hover:border-emerald-300",
              "font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap",
              (!selectedClassId || !canManageStudents || allStudentsList.filter(s => s.isActive !== false).length === 0) && "opacity-50 cursor-not-allowed active:scale-100 hover:bg-emerald-50/90 hover:border-emerald-200/90"
            )}
          >
            <ArrowRight className="w-4 h-4 text-emerald-600 transition-transform duration-200 group-hover:translate-x-0.5" />
            <span>প্রমোশন</span>
          </button>

          {/* Custom Fields (Admin Only) */}
          {role === "admin" && (
            <button
              onClick={() => setIsCustomFieldsModalOpen(true)}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[42px] bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200 font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-slate-500" />
              <span>অতিরিক্ত ফিল্ড</span>
            </button>
          )}

          {/* Mobile Actions Dropdown Trigger (Hidden on Desktop/Tablet) */}
          <div className="sm:hidden relative ml-auto" ref={actionMenuRef}>
            <button
              onClick={() => setIsActionMenuOpen(!isActionMenuOpen)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 h-[42px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 rounded-xl shadow-xs font-medium text-sm transition-all"
            >
              <MoreHorizontal className="w-4 h-4 text-slate-600" />
              <span>আরও</span>
            </button>
            
            {isActionMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden flex flex-col p-2 gap-1 animate-in fade-in zoom-in-95 duration-200">
                <button
                  onClick={() => { setIsPromotionModalOpen(true); setIsActionMenuOpen(false); }}
                  disabled={!selectedClassId || !canManageStudents || allStudentsList.filter(s => s.isActive !== false).length === 0}
                  className={clsx(
                    "flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors",
                    (!selectedClassId || !canManageStudents || allStudentsList.filter(s => s.isActive !== false).length === 0) 
                      ? "opacity-50 cursor-not-allowed text-slate-400" 
                      : "text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  )}
                >
                  <ArrowRight className="w-4 h-4 text-emerald-600" />
                  <span>প্রমোশন</span>
                </button>
                {role === "admin" && (
                  <button
                    onClick={() => { setIsCustomFieldsModalOpen(true); setIsActionMenuOpen(false); }}
                    className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors text-slate-700 hover:bg-slate-50"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                    <span>অতিরিক্ত ফিল্ড</span>
                  </button>
                )}
                <button
                  onClick={() => { fileInputRef.current?.click(); setIsActionMenuOpen(false); }}
                  disabled={!selectedClassId || !canManageStudents}
                  className={clsx(
                    "flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors",
                    (!selectedClassId || !canManageStudents) 
                      ? "opacity-50 cursor-not-allowed text-slate-400" 
                      : "text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                  )}
                >
                  <Upload className="w-4 h-4 text-teal-600" />
                  <span>CSV আমদানি</span>
                </button>
                <button
                  onClick={() => { setIsCsvInstructionsModalOpen(true); setIsActionMenuOpen(false); }}
                  className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors text-amber-800 hover:bg-amber-50"
                >
                  <Info className="w-4 h-4 text-amber-600" />
                  <span>CSV আমদানির নিয়মাবলী</span>
                </button>
                <div className="h-px bg-slate-100 my-1" />
                <button
                  onClick={() => { handleExport('csv'); setIsActionMenuOpen(false); }}
                  disabled={allStudentsList.length === 0}
                  className={clsx(
                    "flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors",
                    (allStudentsList.length === 0) 
                      ? "opacity-50 cursor-not-allowed text-slate-400" 
                      : "text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  )}
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>CSV এক্সপোর্ট</span>
                </button>
                <button
                  onClick={() => { handleExport('docx'); setIsActionMenuOpen(false); }}
                  disabled={allStudentsList.length === 0}
                  className={clsx(
                    "flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors",
                    (allStudentsList.length === 0) 
                      ? "opacity-50 cursor-not-allowed text-slate-400" 
                      : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                  )}
                >
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>DOCX এক্সপোর্ট</span>
                </button>
                <button
                  onClick={() => { handlePrint(); setIsActionMenuOpen(false); }}
                  disabled={allStudentsList.length === 0}
                  className={clsx(
                    "flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-xl text-left transition-colors",
                    (allStudentsList.length === 0) 
                      ? "opacity-50 cursor-not-allowed text-slate-400" 
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span>প্রিন্ট করুন</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Data Management Tools (Desktop / Tablet) */}
        <div className="hidden sm:flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {/* CSV Import */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={!selectedClassId || !canManageStudents}
            className={clsx(
              "group inline-flex items-center justify-center gap-2 px-3.5 py-2.5 h-[42px]",
              "bg-white hover:bg-teal-50/70 text-slate-700 hover:text-teal-800 border border-slate-200/90 hover:border-teal-300",
              "font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap",
              (!selectedClassId || !canManageStudents) && "opacity-50 cursor-not-allowed active:scale-100 hover:bg-white hover:border-slate-200/90 hover:text-slate-700"
            )}
          >
            <Upload className="w-4 h-4 text-teal-600 transition-transform duration-200 group-hover:-translate-y-0.5" />
            <span>CSV আমদানি</span>
          </button>

          {/* Guidelines */}
          <button
            onClick={() => setIsCsvInstructionsModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 h-[42px] bg-amber-50 hover:bg-amber-100/90 text-amber-800 border border-amber-200/80 font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap"
            title="CSV আমদানির নিয়মাবলী"
          >
            <Info className="w-4 h-4 text-amber-600" />
            <span>নিয়মাবলী</span>
          </button>

          {/* Divider */}
          <div className="h-5 w-px bg-slate-200/90 mx-0.5 hidden md:block" />

          {/* CSV Export */}
          <button
            onClick={() => handleExport('csv')}
            disabled={allStudentsList.length === 0}
            className={clsx(
              "group inline-flex items-center justify-center gap-2 px-3.5 py-2.5 h-[42px]",
              "bg-white hover:bg-emerald-50/70 text-slate-700 hover:text-emerald-800 border border-slate-200/90 hover:border-emerald-200",
              "font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap",
              (allStudentsList.length === 0) && "opacity-50 cursor-not-allowed active:scale-100 hover:bg-white hover:border-slate-200/90 hover:text-slate-700"
            )}
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 transition-transform duration-200 group-hover:scale-110" />
            <span>CSV এক্সপোর্ট</span>
          </button>

          {/* DOCX Export */}
          <button
            onClick={() => handleExport('docx')}
            disabled={allStudentsList.length === 0}
            className={clsx(
              "group inline-flex items-center justify-center gap-2 px-3.5 py-2.5 h-[42px]",
              "bg-white hover:bg-blue-50/70 text-slate-700 hover:text-blue-800 border border-slate-200/90 hover:border-blue-200",
              "font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap",
              (allStudentsList.length === 0) && "opacity-50 cursor-not-allowed active:scale-100 hover:bg-white hover:border-slate-200/90 hover:text-slate-700"
            )}
          >
            <FileText className="w-4 h-4 text-blue-600 transition-transform duration-200 group-hover:scale-110" />
            <span>DOCX এক্সপোর্ট</span>
          </button>

          {/* Print */}
          <button
            onClick={handlePrint}
            disabled={allStudentsList.length === 0}
            className={clsx(
              "group inline-flex items-center justify-center gap-2 px-3.5 py-2.5 h-[42px]",
              "bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 hover:border-slate-300",
              "font-medium text-sm rounded-xl shadow-xs active:scale-[0.98] transition-all duration-200 whitespace-nowrap",
              (allStudentsList.length === 0) && "opacity-50 cursor-not-allowed active:scale-100 hover:bg-white hover:border-slate-200/90 hover:text-slate-700"
            )}
          >
            <Printer className="w-4 h-4 text-slate-600 transition-transform duration-200 group-hover:scale-105" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>

      <div className="card-premium p-8 border-[#0aa7a7]">
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="w-full sm:min-w-[240px]">
            <ClassSelect
              value={selectedClassId}
              onChange={(id) => setSelectedClassId(id)}
              classes={classes}
              placeholder="শ্রেণি নির্বাচন করুন"
              allOptionLabel="সকল শ্রেণি"
              className="w-full"
            />
          </div>

          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5 pointer-events-none" />
            <input
              type="text"
              placeholder="নাম, রোল, ফোন বা ঠিকানা দিয়ে খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-premium w-full text-base font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800/90 pl-12 rounded-2xl py-3 h-[52px] shadow-sm hover:border-[#0F5C7A]/30 focus:border-[#0F5C7A] focus:ring-2 focus:ring-[#0F5C7A]/20 transition-all border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="w-full sm:min-w-[180px]">
            <ClassSelect
              value={bloodGroupFilter}
              onChange={(val) => setBloodGroupFilter(val)}
              options={[
                { id: "", name: "সব রক্তের গ্রুপ" },
                { id: "A+", name: "A+" },
                { id: "A-", name: "A-" },
                { id: "B+", name: "B+" },
                { id: "B-", name: "B-" },
                { id: "AB+", name: "AB+" },
                { id: "AB-", name: "AB-" },
                { id: "O+", name: "O+" },
                { id: "O-", name: "O-" },
              ]}
              placeholder="সব রক্তের গ্রুপ"
              allOptionLabel="সব রক্তের গ্রুপ"
              title="রক্তের গ্রুপ নির্বাচন"
              subtitle="তালিকা থেকে রক্তের গ্রুপ বেছে নিন"
              icon={Droplet}
              className="w-full"
            />
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 h-[52px]">
              <label className="text-sm font-medium text-slate-600 dark:text-slate-300 cursor-pointer flex items-center gap-2 whitespace-nowrap">
                <input 
                  type="checkbox" 
                  checked={showArchived} 
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-[#0F5C7A] focus:ring-[#0F5C7A]"
                />
                আর্কাইভ করা শিক্ষার্থী দেখুন
              </label>
            </div>
            {showArchived && role === 'admin' && (
              <button
                onClick={() => setShowDeleteAllArchivedModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-600 rounded-xl border border-rose-200 hover:bg-rose-100 transition-colors text-sm font-bold whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                সকল আর্কাইভ মুছুন
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto bg-white rounded-[20px] shadow-[0_8px_20px_rgba(0,0,0,0.05)] border border-[#E5E7EB]">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8F9FA] sticky top-0 z-10">
              <tr>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={selectedStudents.size === paginatedStudents.length && paginatedStudents.length > 0}
                    onChange={toggleAllSelection}
                    className="rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A]"
                  />
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB]">
                  রোল
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB]">
                  আইডি
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB]">
                  শিক্ষার্থীর নাম
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB]">
                  শ্রেণি
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB] hidden md:table-cell">
                  ফোন
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB] hidden lg:table-cell">
                  ঠিকানা
                </th>
                <th className="py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB] hidden lg:table-cell">
                  রক্তের গ্রুপ
                </th>
                <th className="text-right py-4 px-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wider border-b border-[#E5E7EB]">
                  কার্যক্রম
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedStudents.map((student) => (
                <tr
                  key={student.id}
                  className={clsx(
                    "border-b border-[#E5E7EB] hover:bg-slate-50 transition-all duration-200 group",
                    selectedStudents.has(student.id) && "bg-[#0F5C7A]/5"
                  )}
                  style={{ height: '72px' }}
                >
                  <td className="py-2 px-3">
                    <input
                      type="checkbox"
                      checked={selectedStudents.has(student.id)}
                      onChange={() => toggleStudentSelection(student.id)}
                      className="rounded border-slate-300 text-[#0F5C7A] focus:ring-[#0F5C7A]"
                    />
                  </td>
                  <td className="py-2 px-3 text-slate-800 font-bold">{toBengaliNumber(student.roll)}</td>
                  <td className="py-2 px-3 text-[#0F5C7A] font-mono text-[13px] font-semibold">{student.studentUid || "-"}</td>
                  <td className="py-2 px-3 text-slate-800 font-medium">
                    <button 
                      onClick={() => navigate(`/student-profile/${student.id}`)}
                      className="flex items-center gap-3 text-[14px] hover:text-[#0F5C7A] transition-colors text-left"
                    >
                      {student.photoUrl ? (
                        <img 
                          src={student.photoUrl} 
                          alt={student.name} 
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0 cursor-pointer hover:scale-110 transition-transform" 
                          referrerPolicy="no-referrer"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingImage({ url: student.photoUrl!, name: student.name });
                          }}
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#0F5C7A]/10 flex items-center justify-center text-[#0F5C7A] font-bold text-xs flex-shrink-0">
                          {student.name.charAt(0)}
                        </div>
                      )}
                      <span className="line-clamp-2">{student.name}</span>
                    </button>
                  </td>
                  <td className="py-2 px-3 text-slate-600 text-[14px] whitespace-nowrap">
                    {classes.find(c => c.id === student.classId)?.name || "N/A"}
                  </td>
                  <td className="py-2 px-3 text-slate-500 text-[14px] hidden md:table-cell whitespace-nowrap">
                    {student.phone || "-"}
                  </td>
                  <td className="py-2 px-3 text-slate-500 text-[14px] hidden lg:table-cell max-w-[150px] truncate" title={student.address}>
                    {student.address || "-"}
                  </td>
                  <td className="py-2 px-3 text-slate-500 text-[14px] hidden lg:table-cell whitespace-nowrap">
                    {student.bloodGroup ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800">
                        {student.bloodGroup}
                      </span>
                    ) : "-"}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <div className="flex justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setViewingStudent(student)}
                        className="p-2 text-[#0F5C7A] bg-[#0F5C7A]/10 hover:bg-[#0F5C7A]/20 rounded-lg transition-colors"
                        title="বিস্তারিত দেখুন"
                      >
                        <Eye className="w-4 h-4" strokeWidth={2} />
                      </button>
                      {canManageStudents && (
                        <>
                          <button
                            onClick={() => setEditingStudent(student)}
                            className="p-2 text-[#0F5C7A] bg-[#0F5C7A]/10 hover:bg-[#0F5C7A]/20 rounded-lg transition-colors"
                            title="সম্পাদনা"
                          >
                            <Edit className="w-4 h-4" strokeWidth={2} />
                          </button>
                          {student.isActive === false ? (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  restoreStudent(student.id, student.classId);
                                }}
                                className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                                title="পুনরায় সক্রিয় করুন"
                              >
                                <CheckCircle className="w-4 h-4" strokeWidth={2} />
                              </button>
                              {role === 'admin' && (
                                <button
                                  onClick={() => setStudentToPermanentDelete(student)}
                                  className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
                                  title="স্থায়ীভাবে মুছুন"
                                >
                                  <Trash2 className="w-4 h-4" strokeWidth={2} />
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              onClick={() => handleDeleteStudent(student)}
                              className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
                              title="আর্কাইভ করুন"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={2} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {paginatedStudents.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    কোন শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages >= 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between mt-6 gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="text-sm text-slate-500 dark:text-slate-400">
                দেখানো হচ্ছে <span className="font-medium text-slate-700 dark:text-slate-200">{toBengaliNumber(filteredStudents.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0)}</span> থেকে <span className="font-medium text-slate-700 dark:text-slate-200">{toBengaliNumber(Math.min(currentPage * itemsPerPage, filteredStudents.length))}</span> পর্যন্ত, মোট <span className="font-medium text-slate-700 dark:text-slate-200">{toBengaliNumber(filteredStudents.length)}</span> জন শিক্ষার্থী
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500 dark:text-slate-400">প্রতি পাতায়:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-sm text-slate-600 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F5C7A]/20"
                >
                  {[5, 10, 20, 50, 100].map(val => (
                    <option key={val} value={val} className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">{toBengaliNumber(val)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                পূর্ববর্তী
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  // Show current, first, last, and pages around current
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={clsx(
                          "w-9 h-9 rounded-xl text-sm transition-all duration-300",
                          currentPage === page
                            ? "bg-[#0F5C7A] text-white shadow-sm font-bold"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                        )}
                      >
                        {toBengaliNumber(page)}
                      </button>
                    );
                  }
                  // Show ellipsis
                  if (
                    page === currentPage - 2 ||
                    page === currentPage + 2
                  ) {
                    return <span key={page} className="px-2 text-slate-400">...</span>;
                  }
                  return null;
                })}
              </div>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                পরবর্তী
              </button>
            </div>
          </div>
        )}
      </div>

      <Suspense fallback={null}>
        {isAddModalOpen && (
          <StudentAddModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            onAdd={handleAddStudent}
          />
        )}

        {editingStudent && (
          <StudentEditModal
            student={editingStudent}
            onClose={() => setEditingStudent(null)}
            onSave={handleUpdateStudent}
          />
        )}
      </Suspense>

      {viewingStudent && createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-center items-start sm:items-center bg-black/35 backdrop-blur-[6px] p-4 overflow-y-auto">
          <div className="w-[92%] max-w-[360px] bg-white rounded-[24px] shadow-[0_20px_40px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden my-auto">
            {/* Header */}
            <div className="bg-gradient-to-br from-[#0F5C7A] to-[#14B8A6] h-[70px] flex-shrink-0 flex items-center justify-between px-5 text-white">
              <div className="flex items-center gap-3">
                <div className="w-[56px] h-[56px] rounded-full bg-white/15 flex items-center justify-center">
                  <User className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">বিস্তারিত</h3>
                  <p className="text-xs text-white/80">শিক্ষার্থীর তথ্য</p>
                </div>
              </div>
              <button
                onClick={() => setViewingStudent(null)}
                className="w-[36px] h-[36px] rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5 overflow-y-auto max-h-[60vh] custom-scrollbar">
              <div className="flex items-center gap-4 bg-[#F4F7FB] p-4 rounded-[16px] border border-[#E5E7EB]">
                {viewingStudent.photoUrl ? (
                  <img src={viewingStudent.photoUrl} alt={viewingStudent.name} className="w-16 h-16 rounded-full object-cover border-2 border-white shadow-sm" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#0F5C7A]/10 flex items-center justify-center text-[#0F5C7A] font-bold text-2xl border-2 border-white shadow-sm">
                    {viewingStudent.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h4 className="text-[16px] font-bold text-[#1F2937] mb-1">{viewingStudent.name}</h4>
                  <p className="text-[14px] text-[#6B7280]">রোল: {toBengaliNumber(viewingStudent.roll)}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="bg-white p-3 rounded-[16px] border border-[#E5E7EB]">
                  <p className="text-[12px] font-semibold text-[#6B7280] uppercase tracking-wider mb-1">পিতার নাম</p>
                  <p className="text-[14px] text-[#1F2937] font-medium">{viewingStudent.fatherName || "-"}</p>
                </div>
                <div className="bg-white p-3 rounded-[16px] border border-[#E5E7EB]">
                  <p className="text-[12px] font-semibold text-[#6B7280] uppercase tracking-wider mb-1">ফোন নম্বর</p>
                  <p className="text-[14px] text-[#1F2937] font-medium">{viewingStudent.phone || "-"}</p>
                </div>
                <div className="bg-white p-3 rounded-[16px] border border-[#E5E7EB]">
                  <p className="text-[12px] font-semibold text-[#6B7280] uppercase tracking-wider mb-1">রক্তের গ্রুপ</p>
                  <p className="text-[14px] text-[#1F2937] font-medium">{viewingStudent.bloodGroup || "-"}</p>
                </div>
                <div className="bg-white p-3 rounded-[16px] border border-[#E5E7EB]">
                  <p className="text-[12px] font-semibold text-[#6B7280] uppercase tracking-wider mb-1">ঠিকানা</p>
                  <p className="text-[14px] text-[#1F2937] font-medium">{viewingStudent.address || "-"}</p>
                </div>
              </div>
              
              {/* Attendance */}
              <div>
                <h4 className="text-[15px] font-bold text-[#1F2937] mb-3 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#0F5C7A]" />
                  সাম্প্রতিক হাজিরা
                </h4>
                <div className="space-y-2">
                  {studentAttendance.length > 0 ? (
                    studentAttendance.map((record, idx) => (
                      <div key={idx} className="flex justify-between items-center p-3 bg-[#F4F7FB] border border-[#E5E7EB] rounded-[14px] text-[13px]">
                        <span className="text-[#6B7280] font-medium">{toBengaliDate(record.date)}</span>
                        <span className={clsx(
                          "font-bold px-3 py-1 rounded-full text-[11px]",
                          record.status === 'present' ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#FEE2E2] text-[#991B1B]"
                        )}>
                          {record.status === 'present' ? 'উপস্থিত' : 'অনুপস্থিত'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[13px] text-[#6B7280] italic bg-[#F4F7FB] p-4 rounded-[14px] text-center">কোন হাজিরা রেকর্ড পাওয়া যায়নি।</p>
                  )}
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="p-5 border-t border-[#E5E7EB] flex-shrink-0 flex gap-3">
              <button
                onClick={() => {
                  setEditingStudent(viewingStudent);
                  setViewingStudent(null);
                }}
                className="flex-1 bg-emerald-600 text-white h-[48px] rounded-[14px] font-bold hover:bg-emerald-700 transition-colors"
              >
                সম্পাদনা
              </button>
              <button
                onClick={() => setViewingStudent(null)}
                className="flex-1 bg-slate-100 text-slate-700 h-[48px] rounded-[14px] font-bold hover:bg-slate-200 transition-colors"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {studentToDelete && (
        <ConfirmationDialog
          isOpen={!!studentToDelete}
          onClose={() => setStudentToDelete(null)}
          onConfirm={() => {
            if (studentToDelete) {
              archiveStudent(studentToDelete.id, studentToDelete.classId);
            }
            setStudentToDelete(null);
          }}
          title="শিক্ষার্থী আর্কাইভ করুন"
          message={`আপনি কি নিশ্চিত যে শিক্ষার্থী ${studentToDelete.name}-কে আর্কাইভ করতে চান? আর্কাইভ করলে তার আগের সব রেকর্ড (হাজিরা, ফলাফল) সংরক্ষিত থাকবে কিন্তু সে বর্তমান তালিকা থেকে সরে যাবে।`}
        />
      )}

      {studentToPermanentDelete && (
        <ConfirmationDialog
          isOpen={!!studentToPermanentDelete}
          onClose={() => setStudentToPermanentDelete(null)}
          onConfirm={() => {
            if (studentToPermanentDelete) {
              permanentDeleteStudent(studentToPermanentDelete.id, studentToPermanentDelete.classId);
            }
            setStudentToPermanentDelete(null);
          }}
          title="স্থায়ীভাবে মুছে ফেলুন"
          message={`আপনি কি নিশ্চিত যে শিক্ষার্থী ${studentToPermanentDelete.name}-কে স্থায়ীভাবে মুছে ফেলতে চান? এটি করলে তার হাজিরা এবং ফলাফল সহ যাবতীয় রেকর্ড চিরতরে মুছে যাবে এবং তা আর ফিরে পাওয়া যাবে না।`}
        />
      )}

      {showDeleteAllArchivedModal && (
        <ConfirmationDialog
          isOpen={showDeleteAllArchivedModal}
          onClose={() => setShowDeleteAllArchivedModal(false)}
          onConfirm={() => {
            deleteAllArchivedStudents();
            setShowDeleteAllArchivedModal(false);
          }}
          title="সকল আর্কাইভ করা শিক্ষার্থী মুছুন"
          message="আপনি কি নিশ্চিত যে আপনি আর্কাইভ করা সকল শিক্ষার্থীকে স্থায়ীভাবে মুছে ফেলতে চান? এটি করলে তাদের হাজিরা এবং ফলাফল সহ যাবতীয় রেকর্ড চিরতরে মুছে যাবে এবং তা আর ফিরে পাওয়া যাবে না।"
        />
      )}

      <Suspense fallback={null}>
        {isPromotionModalOpen && selectedClassId && (
          <StudentPromotionModal
            isOpen={isPromotionModalOpen}
            onClose={() => setIsPromotionModalOpen(false)}
            sourceClassId={selectedClassId}
            classes={classes}
            academicYears={academicYears}
            students={allStudentsList}
            onPromote={promoteStudents}
          />
        )}

        {isCustomFieldsModalOpen && orgId && (
          <CustomFieldsModal
            isOpen={isCustomFieldsModalOpen}
            onClose={() => setIsCustomFieldsModalOpen(false)}
            orgId={orgId}
          />
        )}

        {isCsvInstructionsModalOpen && (
          <CsvImportInstructionsModal
            isOpen={isCsvInstructionsModalOpen}
            onClose={() => setIsCsvInstructionsModalOpen(false)}
          />
        )}

        {pendingCsvReconcileRows && selectedClassId && (
          <StudentCsvReconcileModal
            isOpen={!!pendingCsvReconcileRows}
            onClose={() => setPendingCsvReconcileRows(null)}
            importedRows={pendingCsvReconcileRows}
            existingStudents={(students[selectedClassId] || []).filter(
              (s) => s.isActive !== false
            )}
            className={
              classes.find((c) => c.id === selectedClassId)?.name || "নির্বাচিত শ্রেণি"
            }
            onSingleStudentUpdate={async (studentId, data) => {
              await bulkReconcileStudents([{ studentId, data }], true);
            }}
            onConfirmReconciliation={async ({ updates, newStudents }) => {
              if (updates.length > 0) {
                await bulkReconcileStudents(updates, true);
              }
              if (newStudents.length > 0) {
                await bulkAddStudents(selectedClassId, newStudents);
              }
              if (updates.length > 0 && newStudents.length > 0) {
                toast.success(
                  `${toBengaliNumber(updates.length)} জন শিক্ষার্থীর তথ্য ডাটাবেসে সমন্বয় এবং ${toBengaliNumber(newStudents.length)} জন নতুন শিক্ষার্থী যুক্ত করা হয়েছে!`
                );
              } else if (updates.length > 0) {
                toast.success(
                  `ডাটাবেসে ${toBengaliNumber(updates.length)} জন শিক্ষার্থীর নাম ও তথ্য উৎস ফাইল অনুযায়ী আপডেট করা হয়েছে!`
                );
              } else if (newStudents.length === 0) {
                toast.success("সকল শিক্ষার্থীর নামের মিল নিশ্চিত করা হয়েছে।");
              }
              setPendingCsvReconcileRows(null);
            }}
          />
        )}

        {viewingImage && (
          <ImageModal
            isOpen={!!viewingImage}
            onClose={() => setViewingImage(null)}
            imageUrl={viewingImage.url}
            title={viewingImage.name}
          />
        )}
      </Suspense>
    </div>
  );
};

export default Students;

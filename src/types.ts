export interface Student {
  id: string;
  studentUid?: string; // Unique ID like 202401001 (Optional for backward compatibility)
  classId: string;
  roll: number;
  name: string;
  fatherName?: string;
  phone?: string;
  address?: string;
  bloodGroup?: string;
  photoUrl?: string;
  gender?: string;
  customFields?: Record<string, string>;
  version?: number;
  isActive?: boolean;
  archivedAt?: number;
  isAlumni?: boolean;
  graduationYearId?: string;
  clearedAbsenceDate?: any; // Timestamp
}

export interface CustomFieldDef {
  id: string;
  name: string;
  type?: string;
}

export interface ClassData {
  id: string;
  name: string;
  teacherIds?: string[];
}

export enum AttendanceStatus {
  Present = "present",
  Absent = "absent",
  Late = "late",
  Leave = "leave",
}

export interface AttendanceRecord {
  id: string; // unique id: `${timestamp}-${studentId}`
  studentId: string;
  classId: string;
  timestamp: number;
  status: AttendanceStatus;
  note?: string;
  teacherName?: string;
  teacherId?: string;
  takenAt?: number;
}

export interface Exam {
  id: string;
  institution_id: string;
  academicYearId: string;
  name: string;
  classId: string;
  examDate?: number; // Timestamp
  instructions?: string;
}

export interface Result {
  id: string;
  institution_id: string;
  student_id: string;
  class_id: string;
  academic_year_id: string;
  exam_id: string;
  subject_id: string;
  marks: number;
  status: 'draft' | 'published' | 'hidden';
  isDeleted?: boolean;
  created_by: string;
  updated_by: string;
  created_at: number;
  updated_at: number;
  version?: number;
}

export type ResultRecord = Result;

export interface Subject {
  id: string;
  institution_id: string;
  name: string;
  nameAr?: string;
  classId: string;
  fullMarks: number;
  passMarks: number;
  subjectOrder: number;
  subjectType: 'written' | 'oral' | 'practical';
}

export interface AcademicYear {
  id: string;
  institution_id: string;
  year_name: string;
  hijri_year: string;
  is_active: boolean;
}

export interface Announcement {
  id: string;
  message: string;
  createdAt: number;
  createdBy: string;
  creatorName: string;
  isHidden?: boolean;
}

export interface Holiday {
  id: string;
  name: string;
  startDate: number;
  endDate: number;
  description?: string;
  type: 'holiday' | 'event';
}

export type HeadDesignationPreset =
  | 'muhtamim'
  | 'principal'
  | 'head_teacher'
  | 'superintendent'
  | 'custom';

export type LeftSignaturePreset =
  | 'class_teacher'
  | 'nazem_talimat'
  | 'exam_controller'
  | 'custom';

export interface OrgSignatureSettings {
  headDesignation?: HeadDesignationPreset;
  headDesignationCustom?: string;
  headName?: string;
  leftSignatureDesignation?: LeftSignaturePreset;
  leftSignatureCustom?: string;
  leftSignatureName?: string;
}

export type CertificateType = 'testimonial' | 'bonafide' | 'transfer' | 'merit';

export type CertificateLanguage = 'bn' | 'en' | 'ar';

export type CertificateTemplateStyle = 'classic' | 'royal' | 'minimal';

export interface CertificatePadSettings {
  orgNameBn?: string;
  orgNameEn?: string;
  orgNameAr?: string;
  address?: string;
  addressEn?: string;
  addressAr?: string;
  phone?: string;
  email?: string;
  established?: string;
  eiinOrCode?: string;
  logoUrl?: string;
  principalTitle?: string;
  principalTitleEn?: string;
  principalTitleAr?: string;
  principalName?: string;
  principalNameEn?: string;
  principalNameAr?: string;
  showBismillah?: boolean;
  showWatermark?: boolean;
  showQrCode?: boolean;
}

export interface CertificateRecord {
  id: string;
  orgId: string;
  certificateType: CertificateType;
  language?: CertificateLanguage;
  memoNumber: string;
  studentId: string;
  studentUid?: string;
  studentName: string;
  fatherName: string;
  motherName?: string;
  address?: string;
  roll: number;
  classId: string;
  className: string;
  academicYear: string;
  issueDate: string; // dd mm yyyy
  purposeOrReason?: string;
  achievementDetails?: string;
  characterRemarks?: string;
  customTitle?: string;
  customBody: string;
  templateStyle: CertificateTemplateStyle;
  padSettings?: CertificatePadSettings;
  issuedBy: {
    uid: string;
    name: string;
    email: string;
  };
  createdAt: number;
  updatedAt?: number;
}

export type StudentListType = 'general' | 'cleaning' | 'study' | 'discipline' | 'event';

export type StudentListScope = 'single_class' | 'multi_class';

export interface StudentListCategory {
  id: string;
  name: string;
  color?: string;
}

export type StudentListItemStatus = 'pending' | 'done' | 'present' | 'absent';

export interface StudentListItem {
  id: string;
  studentId?: string;
  studentName: string;
  roll?: number;
  classId?: string;
  className?: string;
  categoryId?: string;
  isDone: boolean;
  itemStatus?: StudentListItemStatus;
  doneAt?: number;
  note?: string;
  addedAt: number;
}

export interface StudentList {
  id: string;
  orgId: string;
  title: string;
  description?: string;
  listType: StudentListType;
  scope: StudentListScope;
  classIds: string[];
  classNames: string[];
  date: string; // dd mm yyyy (en-GB format)
  categories: StudentListCategory[];
  items: StudentListItem[];
  status: 'active' | 'completed';
  createdByUid: string;
  createdByName: string;
  createdAt: number;
  updatedAt: number;
}

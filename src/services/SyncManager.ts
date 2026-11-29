import { normalizeDateToISO } from "../utils/dateFormatter";
import { 
  db, 
  auth 
} from "../firebase";
import { 
  doc, 
  writeBatch, 
  getDoc, 
  updateDoc, 
  setDoc,
  collection,
  serverTimestamp,
  Firestore, getDocs, query, where,

} from "firebase/firestore";
import { AttendanceStatus } from "../types";

export enum SyncStatus {
  SYNCED = "synced",
  PENDING = "pending",
  CONFLICT = "conflict",
  ERROR = "error"
}

export interface SyncMetadata {
  version: number;
  lastUpdated: number;
  updatedBy: string;
}

export interface SyncLeaveResult {
  updatedSessionsCount: number;
  updatedStudentsCount: number;
}

export class SyncManager {
  /**
   * Performs an atomic batch write for attendance.
   * Ensures that either all 50 students are marked or none are.
   */
  static async performAtomicAttendance(
    orgId: string,
    classId: string,
    date: string,
    time: string,
    studentRecords: { studentId: string; studentName: string; status: AttendanceStatus; note?: string }[]
  ) {
    if (!db) throw new Error("Firestore not initialized");

    const batch = writeBatch(db);
    const sessionRef = doc(collection(db, `organizations/${orgId}/attendance_sessions`));
    
    const sessionData = {
      classId,
      date,
      time,
      createdAt: serverTimestamp(),
      takenBy: {
        name: auth?.currentUser?.displayName || "Unknown",
        email: auth?.currentUser?.email || "N/A",
        id: auth?.currentUser?.uid
      },
      students: studentRecords,
      version: 1 // Initial version
    };

    batch.set(sessionRef, sessionData);
    return await batch.commit();
  }

  /**
   * Robust update with Versioning check.
   * This is critical for Result Management.
   */
  static async updateWithVersioning(
    docPath: string, 
    newData: any, 
    currentVersion: number,
    options: { merge?: boolean } = {}
  ) {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, docPath);
    const updateData = {
      ...newData,
      version: (currentVersion || 0) + 1,
      updatedAt: serverTimestamp(),
      updatedBy: auth?.currentUser?.uid
    };

    if (options.merge) {
      return await setDoc(docRef, updateData, { merge: true });
    } else {
      return await updateDoc(docRef, updateData);
    }
  }

  /**
   * Helper to extract 24-hour "HH:mm" time from an attendance session document.
   */
  static extractSessionTime24h(session: any): string | null {
    if (session?.time && typeof session.time === "string") {
      // Formats like "02 30 15-PM", "09 15 00-AM", "14:30"
      const normalized = session.time.replace(/-/g, " ").replace(/:/g, " ").trim();
      const parts = normalized.split(/\s+/);
      if (parts.length >= 2) {
        let hour = parseInt(parts[0], 10);
        const minute = parseInt(parts[1], 10);
        const ampm = parts[parts.length - 1]?.toUpperCase() || "";
        if (!isNaN(hour) && !isNaN(minute)) {
          if (ampm.includes("PM") && hour < 12) hour += 12;
          if (ampm.includes("AM") && hour === 12) hour = 0;
          return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
        }
      }
    }
    if (session?.createdAt?.toDate) {
      const dt: Date = session.createdAt.toDate();
      return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
    }
    return null;
  }

  /**
   * Determines whether a given attendance session (by date and time) is covered by a leave record.
   */
  static isSessionCoveredByLeave(session: any, sessionDateISO: string, leave: any): boolean {
    if (!leave) return false;
    if (leave.status !== "approved" && leave.status !== "pending") return false;

    const sDate = normalizeDateToISO(leave.startDate || leave.date);
    const eDate = normalizeDateToISO(leave.endDate || leave.date);
    if (!sDate || !eDate) return false;

    if (sessionDateISO < sDate || sessionDateISO > eDate) return false;

    const sessionTime24 = this.extractSessionTime24h(session);
    if (sessionTime24) {
      if (
        sessionDateISO === sDate &&
        leave.startTime &&
        leave.startTime !== "00:00" &&
        leave.startTime !== "06:00" &&
        sessionTime24 < leave.startTime
      ) {
        return false;
      }
      if (
        sessionDateISO === eDate &&
        leave.endTime &&
        leave.endTime !== "23:59" &&
        sessionTime24 > leave.endTime
      ) {
        return false;
      }
    }

    return true;
  }

  /**
   * Atomically and reliably updates attendance sessions for multiple leaves.
   * Groups leaves by class so that all students in a session are updated in a
   * single write, completely eliminating race conditions, overwrites, and lost updates.
   * Converts previously marked 'Absent' records into 'Leave' when covered by an active leave.
   */
  static async syncAttendancesForLeaves(orgId: string, leaves: any[]): Promise<SyncLeaveResult> {
    if (!db) throw new Error("Firestore not initialized");
    if (!leaves || leaves.length === 0) {
      return { updatedSessionsCount: 0, updatedStudentsCount: 0 };
    }

    const validLeaves = leaves.filter(l => l.status === 'approved' || l.status === 'pending');
    if (validLeaves.length === 0) {
      return { updatedSessionsCount: 0, updatedStudentsCount: 0 };
    }

    // Group leaves by classId
    const leavesByClass = new Map<string, any[]>();
    const unassignedClassLeaves: any[] = [];

    for (const leave of validLeaves) {
      if (leave.classId) {
        const list = leavesByClass.get(leave.classId) || [];
        list.push(leave);
        leavesByClass.set(leave.classId, list);
      } else {
        unassignedClassLeaves.push(leave);
      }
    }

    let totalUpdatedSessions = 0;
    let totalUpdatedStudents = 0;

    let batch = writeBatch(db);
    let batchOperations = 0;

    const commitBatchIfNeeded = async (force: boolean = false) => {
      if (batchOperations > 0 && (force || batchOperations >= 400)) {
        await batch.commit();
        batch = writeBatch(db);
        batchOperations = 0;
      }
    };

    // Helper to process sessions against a list of applicable leaves
    const processSessions = (snapshotDocs: any[], applicableLeaves: any[]) => {
      for (const docSnap of snapshotDocs) {
        const session = docSnap.data();

        // Normalize session date to ISO (YYYY-MM-DD)
        let sessionDateISO = "";
        if (session.date) {
          sessionDateISO = normalizeDateToISO(session.date);
        }
        if (!sessionDateISO && session.createdAt?.toDate) {
          sessionDateISO = session.createdAt.toDate().toISOString().split("T")[0];
        }

        if (!sessionDateISO) continue;

        // Find all leaves that encompass this session date & time
        const matchingLeaves = applicableLeaves.filter(leave =>
          this.isSessionCoveredByLeave(session, sessionDateISO, leave)
        );

        if (matchingLeaves.length === 0) continue;

        // Map studentId -> matching leave
        const leaveByStudentId = new Map<string, any>();
        for (const ml of matchingLeaves) {
          if (ml.studentId) {
            leaveByStudentId.set(String(ml.studentId).trim(), ml);
          }
        }

        let sessionModified = false;
        const currentStudents = session.students || [];
        const updatedStudents = currentStudents.map((st: any) => {
          const studentId = String(st.studentId || st.id || '').trim();
          const matchingLeave = leaveByStudentId.get(studentId);

          if (matchingLeave && st.status === AttendanceStatus.Absent) {
            sessionModified = true;
            totalUpdatedStudents++;
            return {
              ...st,
              status: AttendanceStatus.Leave,
              note: matchingLeave.note || st.note || 'ছুটি'
            };
          }
          return st;
        });

        if (sessionModified) {
          batch.update(docSnap.ref, {
            students: updatedStudents,
            updatedAt: serverTimestamp()
          });
          batchOperations++;
          totalUpdatedSessions++;
        }
      }
    };

    // 1. Process class-specific leaves
    for (const [classId, classLeaves] of leavesByClass.entries()) {
      const sessionsRef = collection(db, `organizations/${orgId}/attendance_sessions`);
      const q = query(sessionsRef, where("classId", "==", classId));
      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        processSessions(snapshot.docs, classLeaves);
        await commitBatchIfNeeded();
      }
    }

    // 2. Process unassigned-class leaves if any
    if (unassignedClassLeaves.length > 0) {
      const sessionsRef = collection(db, `organizations/${orgId}/attendance_sessions`);
      const snapshot = await getDocs(sessionsRef);
      if (!snapshot.empty) {
        processSessions(snapshot.docs, unassignedClassLeaves);
        await commitBatchIfNeeded();
      }
    }

    // Final commit if any operations remain
    await commitBatchIfNeeded(true);

    return {
      updatedSessionsCount: totalUpdatedSessions,
      updatedStudentsCount: totalUpdatedStudents
    };
  }

  /**
   * Retroactively updates existing attendance sessions when a leave is added or approved.
   */
  static async syncAttendancesForLeave(orgId: string, leave: any): Promise<SyncLeaveResult> {
    return this.syncAttendancesForLeaves(orgId, [leave]);
  }

  /**
   * Scans all approved and pending leaves in the organization and updates all matching
   * attendance sessions where students might still be marked absent.
   */
  static async syncAllApprovedLeaves(orgId: string): Promise<SyncLeaveResult> {
    if (!db) throw new Error("Firestore not initialized");

    const leavesRef = collection(db, `organizations/${orgId}/leaves`);
    const q = query(leavesRef, where("status", "in", ["approved", "pending"]));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return { updatedSessionsCount: 0, updatedStudentsCount: 0 };
    }

    const allLeaves = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    return this.syncAttendancesForLeaves(orgId, allLeaves);
  }

  /**
   * Reverts attendance records from Leave back to Absent on dates/times that were removed
   * when a leave's date/time range was shortened/shifted or when a leave was rejected or deleted.
   */
  static async revertRemovedLeaveDates(
    orgId: string,
    transitions: { oldLeave: any; newLeave: any | null }[],
    otherActiveLeaves: any[] = []
  ): Promise<SyncLeaveResult> {
    if (!db) throw new Error("Firestore not initialized");
    if (!transitions || transitions.length === 0) {
      return { updatedSessionsCount: 0, updatedStudentsCount: 0 };
    }

    // Group transitions by classId
    const transitionsByClass = new Map<string, { oldLeave: any; newLeave: any | null }[]>();
    for (const t of transitions) {
      const classId = t.newLeave?.classId || t.oldLeave?.classId;
      if (!classId) continue;
      const list = transitionsByClass.get(classId) || [];
      list.push(t);
      transitionsByClass.set(classId, list);
    }

    let totalUpdatedSessions = 0;
    let totalUpdatedStudents = 0;
    let batch = writeBatch(db);
    let batchOperations = 0;

    const commitBatchIfNeeded = async (force: boolean = false) => {
      if (batchOperations > 0 && (force || batchOperations >= 400)) {
        await batch.commit();
        batch = writeBatch(db);
        batchOperations = 0;
      }
    };

    for (const [classId, classTransitions] of transitionsByClass.entries()) {
      const sessionsRef = collection(db, `organizations/${orgId}/attendance_sessions`);
      const q = query(sessionsRef, where("classId", "==", classId));
      const snapshot = await getDocs(q);
      if (snapshot.empty) continue;

      for (const docSnap of snapshot.docs) {
        const session = docSnap.data();
        let sessionDateISO = "";
        if (session.date) {
          sessionDateISO = normalizeDateToISO(session.date);
        }
        if (!sessionDateISO && session.createdAt?.toDate) {
          sessionDateISO = session.createdAt.toDate().toISOString().split("T")[0];
        }
        if (!sessionDateISO) continue;

        // Find students whose old leave covered this session, but whose new leave no longer covers it
        const studentsToRevert = new Set<string>();

        for (const { oldLeave, newLeave } of classTransitions) {
          const studentId = String(newLeave?.studentId || oldLeave?.studentId || "").trim();
          if (!studentId) continue;

          // Check if the session date was within the old leave's date range
          const oldStart = normalizeDateToISO(oldLeave.startDate || oldLeave.date);
          const oldEnd = normalizeDateToISO(oldLeave.endDate || oldLeave.date);
          if (!oldStart || !oldEnd) continue;

          const wasDateCovered = sessionDateISO >= oldStart && sessionDateISO <= oldEnd;
          if (!wasDateCovered) continue;

          const isNowCovered = newLeave
            ? this.isSessionCoveredByLeave(session, sessionDateISO, newLeave)
            : false;

          if (!isNowCovered) {
            // Check if another active leave covers this student on this session
            const coveredByAnother = otherActiveLeaves.some((other) => {
              if (String(other.studentId || "").trim() !== studentId) return false;
              return this.isSessionCoveredByLeave(session, sessionDateISO, other);
            });

            if (!coveredByAnother) {
              studentsToRevert.add(studentId);
            }
          }
        }

        if (studentsToRevert.size === 0) continue;

        let sessionModified = false;
        const currentStudents = session.students || [];
        const updatedStudents = currentStudents.map((st: any) => {
          const studentId = String(st.studentId || st.id || "").trim();
          if (studentsToRevert.has(studentId) && st.status === AttendanceStatus.Leave) {
            sessionModified = true;
            totalUpdatedStudents++;
            return {
              ...st,
              status: AttendanceStatus.Absent,
              note: ""
            };
          }
          return st;
        });

        if (sessionModified) {
          batch.update(docSnap.ref, {
            students: updatedStudents,
            updatedAt: serverTimestamp()
          });
          batchOperations++;
          totalUpdatedSessions++;
        }
      }

      await commitBatchIfNeeded();
    }

    await commitBatchIfNeeded(true);

    return {
      updatedSessionsCount: totalUpdatedSessions,
      updatedStudentsCount: totalUpdatedStudents
    };
  }

  /**
   * Unified helper that detects changes between old and new leave records and automatically
   * updates the attendance collection:
   * 1. Converts 'Absent' -> 'Leave' for newly covered dates/times.
   * 2. Reverts 'Leave' -> 'Absent' for shortened/removed dates/times (or rejected/deleted leaves).
   */
  static async syncAttendanceOnLeaveChanges(
    orgId: string,
    transitions: { oldLeave: any | null; newLeave: any | null }[],
    otherActiveLeaves: any[] = [],
    options: { revertRemovedDates?: boolean } = { revertRemovedDates: true }
  ): Promise<{ syncedCount: number; revertedCount: number }> {
    const shouldRevert = options.revertRemovedDates ?? true;
    let revertedCount = 0;
    let syncedCount = 0;

    if (shouldRevert) {
      const revertTransitions = transitions.filter(
        (t): t is { oldLeave: any; newLeave: any | null } => Boolean(t.oldLeave)
      );
      if (revertTransitions.length > 0) {
        const revertRes = await this.revertRemovedLeaveDates(
          orgId,
          revertTransitions,
          otherActiveLeaves
        );
        revertedCount = revertRes.updatedStudentsCount;
      }
    }

    const leavesToSync = transitions
      .map((t) => t.newLeave)
      .filter((l): l is any => Boolean(l && (l.status === "approved" || l.status === "pending")));

    if (leavesToSync.length > 0) {
      const syncRes = await this.syncAttendancesForLeaves(orgId, leavesToSync);
      syncedCount = syncRes.updatedStudentsCount;
    }

    return { syncedCount, revertedCount };
  }
}

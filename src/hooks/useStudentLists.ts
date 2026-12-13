import { useState, useEffect, useCallback } from "react";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  where,
  getDocs,
} from "firebase/firestore";
import toast from "react-hot-toast";
import { db, handleFirestoreError, OperationType } from "../firebase";
import {
  ClassData,
  Student,
  StudentList,
  StudentListCategory,
  StudentListItem,
  StudentListItemStatus,
  StudentListScope,
  StudentListType,
  AttendanceStatus,
} from "../types";
import {
  formatAttendanceTimeBn,
  getDefaultInitialItemStatus,
  getTodayEnGB,
} from "../utils/studentListsUtils";

const MAX_TITLE_LEN = 160;
const MAX_DESC_LEN = 600;
const MAX_CATEGORIES = 30;
const MAX_ITEMS = 300;
const MAX_CLASSES = 60;
const VALID_ITEM_STATUSES: StudentListItemStatus[] = [
  "pending",
  "done",
  "present",
  "absent",
];

function sanitizeCategories(categories: StudentListCategory[]): StudentListCategory[] {
  return categories
    .slice(0, MAX_CATEGORIES)
    .map((cat) => ({
      id: String(cat.id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || `cat_${Date.now()}`,
      name: String(cat.name || "").trim().slice(0, 80),
      color: cat.color || "teal",
    }))
    .filter((cat) => cat.name.length > 0);
}

function sanitizeItems(items: StudentListItem[]): StudentListItem[] {
  return items.slice(0, MAX_ITEMS).map((item) => {
    const resolvedStatus: StudentListItemStatus =
      item.itemStatus && VALID_ITEM_STATUSES.includes(item.itemStatus)
        ? item.itemStatus
        : item.isDone
          ? "done"
          : "pending";

    const clean: StudentListItem = {
      id: String(item.id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || `item_${Date.now()}`,
      studentName: String(item.studentName || "").trim().slice(0, 120),
      isDone: resolvedStatus === "done" || resolvedStatus === "present",
      itemStatus: resolvedStatus,
      addedAt: typeof item.addedAt === "number" ? item.addedAt : Date.now(),
    };
    if (item.studentId) clean.studentId = String(item.studentId).slice(0, 128);
    if (typeof item.roll === "number" && !isNaN(item.roll)) clean.roll = item.roll;
    if (item.classId) clean.classId = String(item.classId).slice(0, 128);
    if (item.className) clean.className = String(item.className).slice(0, 120);
    if (item.categoryId) clean.categoryId = String(item.categoryId).slice(0, 64);
    if (typeof item.doneAt === "number") clean.doneAt = item.doneAt;
    if (item.note && item.note.trim()) clean.note = item.note.trim().slice(0, 240);
    return clean;
  });
}

export interface CreateStudentListPayload {
  title: string;
  description?: string;
  listType: StudentListType;
  scope: StudentListScope;
  classIds: string[];
  classNames: string[];
  date: string;
  categories: StudentListCategory[];
  items?: StudentListItem[];
}

export interface AbsentStudentCandidate {
  studentId: string;
  studentName: string;
  roll?: number;
  classId: string;
  className: string;
  sessionId?: string;
  sessionOrder?: number;
  sessionTime?: string;
  sessionTimeLabel?: string;
  absentCountOnDate?: number;
}

export type TodayAbsentCandidate = AbsentStudentCandidate;

export interface AttendanceAbsentSessionInfo {
  sessionId: string;
  classId: string;
  className: string;
  date: string;
  time?: string;
  timeLabel: string;
  sessionOrder: number;
  createdAtMs: number;
  absentStudents: AbsentStudentCandidate[];
}

export interface AbsentByDateResult {
  date: string;
  sessions: AttendanceAbsentSessionInfo[];
  maxSessionOrder: number;
  combinedAbsents: AbsentStudentCandidate[];
}

export const useStudentLists = (orgId: string | null, user: any) => {
  const [lists, setLists] = useState<StudentList[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !db || !orgId) {
      setLists([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `organizations/${orgId}/student_lists`;
    const listsRef = collection(db, path);
    const q = query(listsRef, orderBy("updatedAt", "desc"), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((d) => {
          const data = d.data() as StudentList;
          return {
            ...data,
            id: d.id,
            classIds: Array.isArray(data.classIds) ? data.classIds : [],
            classNames: Array.isArray(data.classNames) ? data.classNames : [],
            categories: Array.isArray(data.categories) ? data.categories : [],
            items: Array.isArray(data.items) ? data.items : [],
          };
        });
        setLists(fetched);
        setLoading(false);
      },
      (error) => {
        console.error("Error loading student lists:", error);
        setLoading(false);
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          toast.error("ছাত্র তালিকা লোড করতে সমস্যা হয়েছে।");
        }
      }
    );

    return () => unsubscribe();
  }, [orgId, user?.uid]);

  const createList = useCallback(
    async (payload: CreateStudentListPayload): Promise<string | null> => {
      if (!user || !db || !orgId) {
        toast.error("ব্যবহারকারী বা প্রতিষ্ঠানের তথ্য পাওয়া যায়নি।");
        return null;
      }

      const trimmedTitle = payload.title.trim().slice(0, MAX_TITLE_LEN);
      if (!trimmedTitle) {
        toast.error("লিস্টের শিরোনাম লিখুন।");
        return null;
      }

      const listId = `list_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const path = `organizations/${orgId}/student_lists/${listId}`;
      const now = Date.now();

      const newDoc: StudentList = {
        id: listId,
        orgId,
        title: trimmedTitle,
        listType: payload.listType || "general",
        scope: payload.scope || "single_class",
        classIds: payload.classIds.slice(0, MAX_CLASSES),
        classNames: payload.classNames.slice(0, MAX_CLASSES),
        date: (payload.date || getTodayEnGB()).slice(0, 32),
        categories: sanitizeCategories(payload.categories || []),
        items: sanitizeItems(payload.items || []),
        status: "active",
        createdByUid: user.uid,
        createdByName: (user.displayName || user.email?.split("@")[0] || "শিক্ষক").slice(0, 120),
        createdAt: now,
        updatedAt: now,
      };

      const trimmedDesc = (payload.description || "").trim().slice(0, MAX_DESC_LEN);
      if (trimmedDesc) {
        newDoc.description = trimmedDesc;
      }

      try {
        await setDoc(doc(db, path), newDoc);
        toast.success("নতুন লিস্ট তৈরি করা হয়েছে!");
        return listId;
      } catch (error) {
        console.error("Error creating student list:", error);
        try {
          handleFirestoreError(error, OperationType.CREATE, path);
        } catch {
          toast.error("লিস্ট তৈরি করতে ব্যর্থ হয়েছে।");
        }
        return null;
      }
    },
    [orgId, user]
  );

  const updateListMeta = useCallback(
    async (
      listId: string,
      updates: Partial<
        Pick<
          StudentList,
          | "title"
          | "description"
          | "listType"
          | "scope"
          | "classIds"
          | "classNames"
          | "date"
          | "categories"
          | "status"
        >
      >
    ): Promise<boolean> => {
      if (!user || !db || !orgId) return false;

      const path = `organizations/${orgId}/student_lists/${listId}`;
      const cleanUpdate: Record<string, any> = {
        updatedAt: Date.now(),
      };

      if (updates.title !== undefined) {
        const trimmed = updates.title.trim().slice(0, MAX_TITLE_LEN);
        if (!trimmed) {
          toast.error("লিস্টের শিরোনাম ফাঁকা রাখা যাবে না।");
          return false;
        }
        cleanUpdate.title = trimmed;
      }
      if (updates.description !== undefined) {
        cleanUpdate.description = updates.description.trim().slice(0, MAX_DESC_LEN);
      }
      if (updates.listType !== undefined) cleanUpdate.listType = updates.listType;
      if (updates.scope !== undefined) cleanUpdate.scope = updates.scope;
      if (updates.classIds !== undefined) {
        cleanUpdate.classIds = updates.classIds.slice(0, MAX_CLASSES);
      }
      if (updates.classNames !== undefined) {
        cleanUpdate.classNames = updates.classNames.slice(0, MAX_CLASSES);
      }
      if (updates.date !== undefined) cleanUpdate.date = updates.date.slice(0, 32);
      if (updates.categories !== undefined) {
        cleanUpdate.categories = sanitizeCategories(updates.categories);
      }
      if (updates.status !== undefined) cleanUpdate.status = updates.status;

      try {
        await updateDoc(doc(db, path), cleanUpdate);
        return true;
      } catch (error) {
        console.error("Error updating student list meta:", error);
        try {
          handleFirestoreError(error, OperationType.UPDATE, path);
        } catch {
          toast.error("লিস্ট আপডেট করতে ব্যর্থ হয়েছে।");
        }
        return false;
      }
    },
    [orgId, user]
  );

  const updateListItems = useCallback(
    async (
      listId: string,
      items: StudentListItem[],
      extra?: { classIds?: string[]; classNames?: string[]; categories?: StudentListCategory[] }
    ): Promise<boolean> => {
      if (!user || !db || !orgId) return false;
      const path = `organizations/${orgId}/student_lists/${listId}`;
      const payload: Record<string, any> = {
        items: sanitizeItems(items),
        updatedAt: Date.now(),
      };
      if (extra?.classIds) payload.classIds = extra.classIds.slice(0, MAX_CLASSES);
      if (extra?.classNames) payload.classNames = extra.classNames.slice(0, MAX_CLASSES);
      if (extra?.categories) payload.categories = sanitizeCategories(extra.categories);

      try {
        await updateDoc(doc(db, path), payload);
        return true;
      } catch (error) {
        console.error("Error updating student list items:", error);
        try {
          handleFirestoreError(error, OperationType.UPDATE, path);
        } catch {
          toast.error("তালিকা সংরক্ষণ করতে ব্যর্থ হয়েছে।");
        }
        return false;
      }
    },
    [orgId, user]
  );

  const toggleListStatus = useCallback(
    async (listId: string, nextStatus: "active" | "completed"): Promise<boolean> => {
      const ok = await updateListMeta(listId, { status: nextStatus });
      if (ok) {
        toast.success(
          nextStatus === "completed"
            ? "লিস্টটি সম্পন্ন হিসেবে চিহ্নিত করা হয়েছে।"
            : "লিস্টটি পুনরায় সক্রিয় করা হয়েছে।"
        );
      }
      return ok;
    },
    [updateListMeta]
  );

  const duplicateList = useCallback(
    async (source: StudentList): Promise<string | null> => {
      const defaultStatus = getDefaultInitialItemStatus(source.listType);
      const resetItems: StudentListItem[] = source.items.map((item, idx) => ({
        ...item,
        id: `item_${Date.now()}_${idx}`,
        isDone: false,
        itemStatus: defaultStatus,
        doneAt: undefined,
        addedAt: Date.now(),
      }));

      return createList({
        title: `${source.title} (কপি)`.slice(0, MAX_TITLE_LEN),
        description: source.description,
        listType: source.listType,
        scope: source.scope,
        classIds: source.classIds,
        classNames: source.classNames,
        date: getTodayEnGB(),
        categories: source.categories,
        items: resetItems,
      });
    },
    [createList]
  );

  const deleteList = useCallback(
    async (listId: string): Promise<boolean> => {
      if (!user || !db || !orgId) return false;
      const path = `organizations/${orgId}/student_lists/${listId}`;
      try {
        await deleteDoc(doc(db, path));
        toast.success("লিস্টটি মুছে ফেলা হয়েছে।");
        return true;
      } catch (error) {
        console.error("Error deleting student list:", error);
        try {
          handleFirestoreError(error, OperationType.DELETE, path);
        } catch {
          toast.error("লিস্টটি মুছতে ব্যর্থ হয়েছে (অ্যাডমিন বা তৈরিকারী অনুমতি প্রয়োজন)।");
        }
        return false;
      }
    },
    [orgId, user]
  );

  const fetchAbsentStudentsByDate = useCallback(
    async (
      dateEnGB: string,
      classes: ClassData[],
      studentsByClass: { [classId: string]: Student[] }
    ): Promise<AbsentByDateResult> => {
      const targetDate = (dateEnGB || getTodayEnGB()).trim();
      const emptyResult: AbsentByDateResult = {
        date: targetDate,
        sessions: [],
        maxSessionOrder: 0,
        combinedAbsents: [],
      };
      if (!user || !db || !orgId) return emptyResult;

      const path = `organizations/${orgId}/attendance_sessions`;
      try {
        const q = query(
          collection(db, path),
          where("date", "==", targetDate),
          limit(100)
        );
        const snap = await getDocs(q);
        const classMap = new Map<string, string>(
          classes.map((c) => [c.id, c.name])
        );

        const parseCreatedAtMs = (raw: any, fallbackTime?: string): number => {
          if (raw && typeof raw.toMillis === "function") return raw.toMillis();
          if (typeof raw === "number") return raw;
          if (raw && typeof raw.seconds === "number") return raw.seconds * 1000;
          if (fallbackTime) {
            const m = fallbackTime
              .trim()
              .match(/^(\d{1,2})[\s:](\d{2})(?:[\s:](\d{2}))?[-\s]*(AM|PM)?$/i);
            if (m) {
              let h = parseInt(m[1], 10);
              const min = parseInt(m[2], 10);
              const sec = m[3] ? parseInt(m[3], 10) : 0;
              const mer = (m[4] || "").toUpperCase();
              if (mer === "PM" && h < 12) h += 12;
              if (mer === "AM" && h === 12) h = 0;
              return h * 3600 + min * 60 + sec;
            }
          }
          return 0;
        };

        // Group raw docs by classId so we can assign chronological 1-based sessionOrder per class
        const rawByClass = new Map<
          string,
          Array<{ id: string; data: any; createdAtMs: number }>
        >();

        snap.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const cid = data.classId || "";
          const createdAtMs = parseCreatedAtMs(data.createdAt, data.time);
          const list = rawByClass.get(cid) || [];
          list.push({ id: docSnap.id, data, createdAtMs });
          rawByClass.set(cid, list);
        });

        const sessions: AttendanceAbsentSessionInfo[] = [];
        let maxSessionOrder = 0;

        rawByClass.forEach((classDocs, cid) => {
          classDocs.sort((a, b) => a.createdAtMs - b.createdAtMs);
          const className = classMap.get(cid) || "অজানা জামাত";
          const classStudents = studentsByClass[cid] || [];

          classDocs.forEach((entry, idx) => {
            const sessionOrder = idx + 1;
            if (sessionOrder > maxSessionOrder) maxSessionOrder = sessionOrder;

            const timeStr =
              typeof entry.data.time === "string" ? entry.data.time : "";
            const timeLabel = formatAttendanceTimeBn(timeStr);
            const listArr = Array.isArray(entry.data.students)
              ? entry.data.students
              : [];

            const absentStudents: AbsentStudentCandidate[] = [];
            const seenInSession = new Set<string>();

            listArr.forEach((st: any) => {
              if (st.status !== AttendanceStatus.Absent) return;
              const sid = st.studentId || st.id;
              if (!sid || seenInSession.has(sid)) return;
              seenInSession.add(sid);

              const studentInfo = classStudents.find((s) => s.id === sid);
              if (studentInfo && studentInfo.isActive === false) return;

              absentStudents.push({
                studentId: sid,
                studentName:
                  studentInfo?.name || st.studentName || "অজানা শিক্ষার্থী",
                roll: studentInfo?.roll,
                classId: cid,
                className,
                sessionId: entry.id,
                sessionOrder,
                sessionTime: timeStr,
                sessionTimeLabel: timeLabel,
                absentCountOnDate: 1,
              });
            });

            absentStudents.sort(
              (a, b) => (a.roll ?? 9999) - (b.roll ?? 9999)
            );

            sessions.push({
              sessionId: entry.id,
              classId: cid,
              className,
              date: targetDate,
              time: timeStr,
              timeLabel,
              sessionOrder,
              createdAtMs: entry.createdAtMs,
              absentStudents,
            });
          });
        });

        sessions.sort((a, b) => {
          if (a.sessionOrder !== b.sessionOrder) {
            return a.sessionOrder - b.sessionOrder;
          }
          const clsCmp = a.className.localeCompare(b.className);
          if (clsCmp !== 0) return clsCmp;
          return a.createdAtMs - b.createdAtMs;
        });

        // Deduplicated combined list across all sessions on that date
        const combinedMap = new Map<
          string,
          AbsentStudentCandidate & { _orders: number[] }
        >();
        sessions.forEach((sec) => {
          sec.absentStudents.forEach((st) => {
            const existing = combinedMap.get(st.studentId);
            if (!existing) {
              combinedMap.set(st.studentId, {
                ...st,
                absentCountOnDate: 1,
                _orders: [sec.sessionOrder],
              });
            } else {
              existing.absentCountOnDate =
                (existing.absentCountOnDate || 1) + 1;
              if (!existing._orders.includes(sec.sessionOrder)) {
                existing._orders.push(sec.sessionOrder);
              }
            }
          });
        });

        const combinedAbsents: AbsentStudentCandidate[] = Array.from(
          combinedMap.values()
        )
          .map(({ _orders, ...rest }) => rest)
          .sort((a, b) => {
            const classCompare = a.className.localeCompare(b.className);
            if (classCompare !== 0) return classCompare;
            return (a.roll ?? 9999) - (b.roll ?? 9999);
          });

        return {
          date: targetDate,
          sessions,
          maxSessionOrder,
          combinedAbsents,
        };
      } catch (error) {
        console.error("Error fetching absent students by date:", error);
        toast.error("অনুপস্থিত ছাত্রদের তথ্য আনতে ব্যর্থ হয়েছে।");
        return emptyResult;
      }
    },
    [orgId, user]
  );

  const fetchRecentAttendanceDates = useCallback(async (): Promise<string[]> => {
    if (!user || !db || !orgId) return [];
    const path = `organizations/${orgId}/attendance_sessions`;
    try {
      const q = query(
        collection(db, path),
        orderBy("createdAt", "desc"),
        limit(80)
      );
      const snap = await getDocs(q);
      const seen = new Set<string>();
      const dates: string[] = [];
      snap.docs.forEach((docSnap) => {
        const d = docSnap.data()?.date;
        if (typeof d === "string" && d.trim() && !seen.has(d.trim())) {
          seen.add(d.trim());
          dates.push(d.trim());
        }
      });
      return dates.slice(0, 7);
    } catch (error) {
      console.error("Error fetching recent attendance dates:", error);
      return [];
    }
  }, [orgId, user]);

  const fetchTodayAbsentStudents = useCallback(
    async (
      classes: ClassData[],
      studentsByClass: { [classId: string]: Student[] }
    ): Promise<TodayAbsentCandidate[]> => {
      const res = await fetchAbsentStudentsByDate(
        getTodayEnGB(),
        classes,
        studentsByClass
      );
      return res.combinedAbsents;
    },
    [fetchAbsentStudentsByDate]
  );

  return {
    lists,
    loading,
    createList,
    updateListMeta,
    updateListItems,
    toggleListStatus,
    duplicateList,
    deleteList,
    fetchTodayAbsentStudents,
    fetchAbsentStudentsByDate,
    fetchRecentAttendanceDates,
  };
};

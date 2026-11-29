import { useState, useEffect, useCallback, useRef } from "react";
import { collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import toast from "react-hot-toast";
import { User } from "firebase/auth";
import { SyncManager, SyncLeaveResult } from "../services/SyncManager";
import { toBengaliNumber } from "../utils/dateFormatter";

export interface LeaveRecord {
  id: string;
  studentId: string;
  classId: string;
  date?: string; // Legacy
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endDate: string; // YYYY-MM-DD
  endTime: string; // HH:mm
  note?: string;
  status?: 'pending' | 'approved' | 'rejected';
  createdAt?: any;
}

export const hasLeaveDateOrStatusChanged = (oldLeave: LeaveRecord, newLeave: LeaveRecord): boolean => {
  return (
    (oldLeave.startDate || oldLeave.date) !== (newLeave.startDate || newLeave.date) ||
    (oldLeave.endDate || oldLeave.date) !== (newLeave.endDate || newLeave.date) ||
    (oldLeave.startTime || "") !== (newLeave.startTime || "") ||
    (oldLeave.endTime || "") !== (newLeave.endTime || "") ||
    (oldLeave.status || "pending") !== (newLeave.status || "pending")
  );
};

export const useLeaves = (orgId: string | null, user: User | null) => {
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const prevLeavesMapRef = useRef<Map<string, LeaveRecord> | null>(null);
  const manualSyncInProgressRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!orgId || !user || !db) {
      setLeaves([]);
      prevLeavesMapRef.current = null;
      setLoading(false);
      return;
    }

    const leavesRef = collection(db, `organizations/${orgId}/leaves`);
    const q = query(leavesRef);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedLeaves = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      })) as LeaveRecord[];

      // Automatic change detection across snapshots for any external or untracked leave date edits
      if (prevLeavesMapRef.current) {
        const prevMap = prevLeavesMapRef.current;
        const currentMap = new Map<string, LeaveRecord>();
        const autoTransitions: { oldLeave: LeaveRecord | null; newLeave: LeaveRecord | null }[] = [];

        for (const current of loadedLeaves) {
          currentMap.set(current.id, current);
          if (manualSyncInProgressRef.current.has(current.id)) continue;

          const prev = prevMap.get(current.id);
          if (!prev) {
            autoTransitions.push({ oldLeave: null, newLeave: current });
          } else if (hasLeaveDateOrStatusChanged(prev, current)) {
            autoTransitions.push({ oldLeave: prev, newLeave: current });
          }
        }

        for (const [prevId, prevLeave] of prevMap.entries()) {
          if (!currentMap.has(prevId) && !manualSyncInProgressRef.current.has(prevId)) {
            autoTransitions.push({ oldLeave: prevLeave, newLeave: null });
          }
        }

        if (autoTransitions.length > 0) {
          const changedIds = new Set(
            autoTransitions.map(t => t.newLeave?.id || t.oldLeave?.id).filter(Boolean) as string[]
          );
          const otherLeaves = loadedLeaves.filter(l => !changedIds.has(l.id));
          SyncManager.syncAttendanceOnLeaveChanges(orgId, autoTransitions, otherLeaves, {
            revertRemovedDates: true
          }).catch(console.error);
        }

        prevLeavesMapRef.current = currentMap;
      } else {
        const initialMap = new Map<string, LeaveRecord>();
        loadedLeaves.forEach(l => initialMap.set(l.id, l));
        prevLeavesMapRef.current = initialMap;
      }

      setLeaves(loadedLeaves);
      setLoading(false);
    }, (error: any) => {
      console.error("Error fetching leaves:", error);
      toast.error(`ছুটির তালিকা লোড করতে সমস্যা হয়েছে। এরর: ${error?.code || error?.message || 'অজানা'}`);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [orgId, user]);

  const addLeaves = async (leaveData: Omit<LeaveRecord, "id" | "createdAt">[]): Promise<string[]> => {
    if (!orgId || !db) return [];
    try {
      const leavesRef = collection(db, `organizations/${orgId}/leaves`);
      
      // Save all leaves
      const docRefs = await Promise.all(
        leaveData.map(async (data) => {
          const ref = await addDoc(leavesRef, {
            ...data,
            createdAt: serverTimestamp()
          });
          manualSyncInProgressRef.current.add(ref.id);
          return ref;
        })
      );

      const createdIds = docRefs.map(r => r.id);

      // Perform unified, atomic retroactive attendance sync for all added leaves
      const syncResult = await SyncManager.syncAttendancesForLeaves(orgId, leaveData);
      
      createdIds.forEach(id => manualSyncInProgressRef.current.delete(id));

      if (syncResult.updatedStudentsCount > 0) {
        toast.success(`ছুটি যুক্ত হয়েছে এবং ${toBengaliNumber(syncResult.updatedStudentsCount)} জন শিক্ষার্থীর অনুপস্থিতি ছুটিতে হালনাগাদ করা হয়েছে!`);
      } else {
        toast.success("ছুটির তালিকায় যুক্ত করা হয়েছে।");
      }
      return createdIds;
    } catch (error) {
      console.error("Error adding leaves:", error);
      toast.error("ছুটি যুক্ত করতে সমস্যা হয়েছে।");
      return [];
    }
  };

  const updateLeave = async (
    id: string,
    data: Partial<LeaveRecord>,
    options?: { revertRemovedDates?: boolean; silent?: boolean }
  ) => {
    if (!orgId || !db) return;
    manualSyncInProgressRef.current.add(id);
    try {
      const oldLeave = leaves.find(l => l.id === id) || prevLeavesMapRef.current?.get(id);
      const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
      await updateDoc(leaveRef, data);
      
      let revertedCount = 0;
      let syncedCount = 0;

      if (oldLeave) {
        const updatedLeave = { ...oldLeave, ...data };
        const otherLeaves = leaves.filter(l => l.id !== id);
        const shouldRevert = options?.revertRemovedDates ?? true;

        const res = await SyncManager.syncAttendanceOnLeaveChanges(
          orgId,
          [{ oldLeave, newLeave: updatedLeave }],
          otherLeaves,
          { revertRemovedDates: shouldRevert }
        );
        syncedCount = res.syncedCount;
        revertedCount = res.revertedCount;
      }

      if (!options?.silent) {
        if (syncedCount > 0 && revertedCount > 0) {
          toast.success(
            `ছুটি আপডেট হয়েছে! ${toBengaliNumber(syncedCount)} টি নতুন হাজিরা ছুটিতে এবং ${toBengaliNumber(revertedCount)} টি বাদ পড়া দিনের হাজিরা অনুপস্থিতিতে হালনাগাদ হয়েছে।`
          );
        } else if (syncedCount > 0) {
          toast.success(`ছুটি আপডেট হয়েছে এবং ${toBengaliNumber(syncedCount)} জন শিক্ষার্থীর অনুপস্থিতি ছুটিতে হালনাগাদ হয়েছে!`);
        } else if (revertedCount > 0) {
          toast.success(`ছুটি কমানো/পরিবর্তন হয়েছে এবং বাদ পড়া দিনের ${toBengaliNumber(revertedCount)} টি হাজিরা পুনরায় অনুপস্থিত করা হয়েছে!`);
        } else {
          toast.success("ছুটির তারিখ ও সময় আপডেট করা হয়েছে।");
        }
      }
    } catch (error) {
      console.error("Error updating leave:", error);
      if (!options?.silent) {
        toast.error("আপডেট করতে সমস্যা হয়েছে।");
      }
    } finally {
      manualSyncInProgressRef.current.delete(id);
    }
  };

  const bulkUpdateLeaves = async (
    ids: string[],
    data: Partial<LeaveRecord>,
    options?: { revertRemovedDates?: boolean }
  ) => {
    if (!orgId || !db || ids.length === 0) return;
    ids.forEach(id => manualSyncInProgressRef.current.add(id));
    try {
      const batch = writeBatch(db);
      const transitions: { oldLeave: LeaveRecord; newLeave: LeaveRecord }[] = [];
      const targetIdSet = new Set(ids);

      for (const id of ids) {
        const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
        batch.update(leaveRef, data);
        const oldLeave = leaves.find(l => l.id === id) || prevLeavesMapRef.current?.get(id);
        if (oldLeave) {
          const newLeave = { ...oldLeave, ...data };
          transitions.push({ oldLeave, newLeave });
        }
      }

      await batch.commit();

      const otherLeaves = leaves.filter(l => !targetIdSet.has(l.id));
      const shouldRevert = options?.revertRemovedDates ?? true;

      const { syncedCount, revertedCount } = await SyncManager.syncAttendanceOnLeaveChanges(
        orgId,
        transitions,
        otherLeaves,
        { revertRemovedDates: shouldRevert }
      );

      if (syncedCount > 0 && revertedCount > 0) {
        toast.success(
          `${toBengaliNumber(ids.length)} টি ছুটি আপডেট হয়েছে! (${toBengaliNumber(syncedCount)} টি হাজিরা ছুটিতে ও ${toBengaliNumber(revertedCount)} টি বাদ পড়া দিনের হাজিরা অনুপস্থিতিতে সমন্বয় হয়েছে)`
        );
      } else if (syncedCount > 0) {
        toast.success(
          `${toBengaliNumber(ids.length)} টি ছুটি আপডেট হয়েছে এবং ${toBengaliNumber(syncedCount)} টি অনুপস্থিত হাজিরা ছুটিতে হালনাগাদ হয়েছে!`
        );
      } else if (revertedCount > 0) {
        toast.success(
          `${toBengaliNumber(ids.length)} টি ছুটি আপডেট হয়েছে এবং বাদ পড়া দিনের ${toBengaliNumber(revertedCount)} টি হাজিরা অনুপস্থিতিতে হালনাগাদ হয়েছে!`
        );
      } else {
        toast.success(`${toBengaliNumber(ids.length)} জন শিক্ষার্থীর ছুটির তথ্য একসাথে আপডেট করা হয়েছে।`);
      }
    } catch (error) {
      console.error("Error bulk updating leaves:", error);
      toast.error("একসাথে আপডেট করতে সমস্যা হয়েছে।");
    } finally {
      ids.forEach(id => manualSyncInProgressRef.current.delete(id));
    }
  };

  const deleteLeave = async (id: string) => {
    if (!orgId || !db) return;
    manualSyncInProgressRef.current.add(id);
    try {
      const oldLeave = leaves.find(l => l.id === id) || prevLeavesMapRef.current?.get(id);
      const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
      await deleteDoc(leaveRef);

      let revertedCount = 0;
      if (oldLeave) {
        const otherLeaves = leaves.filter(l => l.id !== id);
        const res = await SyncManager.syncAttendanceOnLeaveChanges(
          orgId,
          [{ oldLeave, newLeave: null }],
          otherLeaves,
          { revertRemovedDates: true }
        );
        revertedCount = res.revertedCount;
      }

      if (revertedCount > 0) {
        toast.success(`ছুটি মুছে ফেলা হয়েছে এবং ${toBengaliNumber(revertedCount)} টি হাজিরা পুনরায় অনুপস্থিত করা হয়েছে।`);
      } else {
        toast.success("ছুটি মুছে ফেলা হয়েছে।");
      }
    } catch (error) {
      console.error("Error deleting leave:", error);
      toast.error("মুছে ফেলতে সমস্যা হয়েছে।");
    } finally {
      manualSyncInProgressRef.current.delete(id);
    }
  };

  const bulkDeleteLeaves = async (ids: string[]) => {
    if (!orgId || !db || ids.length === 0) return;
    ids.forEach(id => manualSyncInProgressRef.current.add(id));
    try {
      const batch = writeBatch(db);
      const targetIdSet = new Set(ids);
      const transitions: { oldLeave: LeaveRecord; newLeave: null }[] = [];

      for (const id of ids) {
        const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
        batch.delete(leaveRef);
        const oldLeave = leaves.find(l => l.id === id) || prevLeavesMapRef.current?.get(id);
        if (oldLeave) {
          transitions.push({ oldLeave, newLeave: null });
        }
      }

      await batch.commit();

      const otherLeaves = leaves.filter(l => !targetIdSet.has(l.id));
      const { revertedCount } = await SyncManager.syncAttendanceOnLeaveChanges(
        orgId,
        transitions,
        otherLeaves,
        { revertRemovedDates: true }
      );

      if (revertedCount > 0) {
        toast.success(
          `${toBengaliNumber(ids.length)} টি ছুটি মুছে ফেলা হয়েছে এবং ${toBengaliNumber(revertedCount)} টি হাজিরা পুনরায় অনুপস্থিত করা হয়েছে।`
        );
      } else {
        toast.success(`${toBengaliNumber(ids.length)} টি ছুটি একসাথে মুছে ফেলা হয়েছে।`);
      }
    } catch (error) {
      console.error("Error bulk deleting leaves:", error);
      toast.error("একসাথে মুছে ফেলতে সমস্যা হয়েছে।");
    } finally {
      ids.forEach(id => manualSyncInProgressRef.current.delete(id));
    }
  };

  const syncAllLeaves = useCallback(async (silent = false): Promise<SyncLeaveResult> => {
    if (!orgId) return { updatedSessionsCount: 0, updatedStudentsCount: 0 };
    setIsSyncing(true);
    try {
      const result = await SyncManager.syncAllApprovedLeaves(orgId);
      if (result.updatedStudentsCount > 0 && !silent) {
        toast.success(`${toBengaliNumber(result.updatedStudentsCount)} জন শিক্ষার্থীর অনুপস্থিতি সফলভাবে ছুটিতে হালনাগাদ হয়েছে (${toBengaliNumber(result.updatedSessionsCount)} টি সেশন)!`);
      }
      return result;
    } catch (error) {
      console.error("Error syncing leaves:", error);
      if (!silent) {
        toast.error("হাজিরা সিঙ্ক করতে ব্যর্থ হয়েছে।");
      }
      return { updatedSessionsCount: 0, updatedStudentsCount: 0 };
    } finally {
      setIsSyncing(false);
    }
  }, [orgId]);

  return {
    leaves,
    loading,
    isSyncing,
    addLeaves,
    updateLeave,
    bulkUpdateLeaves,
    deleteLeave,
    bulkDeleteLeaves,
    syncAllLeaves
  };
};

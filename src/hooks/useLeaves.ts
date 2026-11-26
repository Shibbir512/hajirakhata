import { useState, useEffect, useCallback } from "react";
import { collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, getDocs, where, writeBatch } from "firebase/firestore";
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

export const useLeaves = (orgId: string | null, user: User | null) => {
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    if (!orgId || !user || !db) {
      setLeaves([]);
      setLoading(false);
      return;
    }

    const leavesRef = collection(db, `organizations/${orgId}/leaves`);
    const q = query(leavesRef);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedLeaves = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as LeaveRecord[];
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
          return await addDoc(leavesRef, {
            ...data,
            createdAt: serverTimestamp()
          });
        })
      );

      // Perform unified, atomic retroactive attendance sync for all added leaves
      const syncResult = await SyncManager.syncAttendancesForLeaves(orgId, leaveData);
      
      if (syncResult.updatedStudentsCount > 0) {
        toast.success(`ছুটি যুক্ত হয়েছে এবং ${toBengaliNumber(syncResult.updatedStudentsCount)} জন শিক্ষার্থীর অনুপস্থিতি ছুটিতে হালনাগাদ করা হয়েছে!`);
      } else {
        toast.success("ছুটির তালিকায় যুক্ত করা হয়েছে।");
      }
      return docRefs.map(r => r.id);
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
    try {
      const oldLeave = leaves.find(l => l.id === id);
      const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
      await updateDoc(leaveRef, data);
      
      let revertedCount = 0;
      let syncedCount = 0;

      if (oldLeave) {
        const updatedLeave = { ...oldLeave, ...data };

        if (options?.revertRemovedDates) {
          const otherLeaves = leaves.filter(l => l.id !== id);
          const revertResult = await SyncManager.revertRemovedLeaveDates(
            orgId,
            [{ oldLeave, newLeave: updatedLeave }],
            otherLeaves
          );
          revertedCount = revertResult.updatedStudentsCount;
        }

        if (updatedLeave.status === 'approved' || updatedLeave.status === 'pending') {
          const syncResult = await SyncManager.syncAttendancesForLeaves(orgId, [updatedLeave]);
          syncedCount = syncResult.updatedStudentsCount;
        }
      }

      if (!options?.silent) {
        if (syncedCount > 0 && revertedCount > 0) {
          toast.success(
            `ছুটি আপডেট হয়েছে! ${toBengaliNumber(syncedCount)} টি নতুন হাজিরা ছুটিতে এবং ${toBengaliNumber(revertedCount)} টি বাদ পড়া দিনের হাজিরা অনুপস্থিতিতে হালনাগাদ হয়েছে।`
          );
        } else if (syncedCount > 0) {
          toast.success(`ছুটি আপডেট হয়েছে এবং ${toBengaliNumber(syncedCount)} জন শিক্ষার্থীর হাজিরা হালনাগাদ হয়েছে!`);
        } else if (revertedCount > 0) {
          toast.success(`ছুটি আপডেট হয়েছে এবং বাদ পড়া দিনের ${toBengaliNumber(revertedCount)} টি হাজিরা পুনরায় অনুপস্থিত করা হয়েছে!`);
        } else {
          toast.success("ছুটির তারিখ ও সময় আপডেট করা হয়েছে।");
        }
      }
    } catch (error) {
      console.error("Error updating leave:", error);
      if (!options?.silent) {
        toast.error("আপডেট করতে সমস্যা হয়েছে।");
      }
    }
  };

  const bulkUpdateLeaves = async (
    ids: string[],
    data: Partial<LeaveRecord>,
    options?: { revertRemovedDates?: boolean }
  ) => {
    if (!orgId || !db || ids.length === 0) return;
    try {
      const batch = writeBatch(db);
      const transitions: { oldLeave: LeaveRecord; newLeave: LeaveRecord }[] = [];
      const updatedLeaves: LeaveRecord[] = [];
      const targetIdSet = new Set(ids);

      for (const id of ids) {
        const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
        batch.update(leaveRef, data);
        const oldLeave = leaves.find(l => l.id === id);
        if (oldLeave) {
          const newLeave = { ...oldLeave, ...data };
          transitions.push({ oldLeave, newLeave });
          if (newLeave.status === 'approved' || newLeave.status === 'pending') {
            updatedLeaves.push(newLeave);
          }
        }
      }

      await batch.commit();

      let revertedCount = 0;
      let syncedCount = 0;

      if (options?.revertRemovedDates && transitions.length > 0) {
        const otherLeaves = leaves.filter(l => !targetIdSet.has(l.id));
        const revertResult = await SyncManager.revertRemovedLeaveDates(orgId, transitions, otherLeaves);
        revertedCount = revertResult.updatedStudentsCount;
      }

      if (updatedLeaves.length > 0) {
        const syncResult = await SyncManager.syncAttendancesForLeaves(orgId, updatedLeaves);
        syncedCount = syncResult.updatedStudentsCount;
      }

      if (syncedCount > 0 || revertedCount > 0) {
        toast.success(
          `${toBengaliNumber(ids.length)} জন শিক্ষার্থীর ছুটির তারিখ ও সময় আপডেট হয়েছে এবং হাজিরা সমন্বয় করা হয়েছে!`
        );
      } else {
        toast.success(`${toBengaliNumber(ids.length)} জন শিক্ষার্থীর ছুটির তারিখ ও সময় একসাথে আপডেট করা হয়েছে।`);
      }
    } catch (error) {
      console.error("Error bulk updating leaves:", error);
      toast.error("একসাথে আপডেট করতে সমস্যা হয়েছে।");
    }
  };

  const deleteLeave = async (id: string) => {
    if (!orgId || !db) return;
    try {
      const leaveRef = doc(db, `organizations/${orgId}/leaves`, id);
      await deleteDoc(leaveRef);
      toast.success("ছুটি মুছে ফেলা হয়েছে।");
    } catch (error) {
      console.error("Error deleting leave:", error);
      toast.error("মুছে ফেলতে সমস্যা হয়েছে।");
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
    syncAllLeaves
  };
};

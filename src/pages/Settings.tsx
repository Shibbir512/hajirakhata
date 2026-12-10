import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { AnimatePresence, motion } from "framer-motion";
import { FileBadge, User, LogOut, Building, Mail, Shield, Users, Trash2, Ban, ShieldCheck, UserCog, UserMinus, Phone, List, X, Camera, Upload, Loader2, Bell, Clock, MessageCircle, PenTool, Save, Smartphone, RefreshCw, CheckCircle2, AlertCircle, ChevronDown, ChevronsUpDown, Database, Info, HelpCircle } from "lucide-react";
import { doc, updateDoc, collection, query, where, getDocs, getDoc, deleteField, deleteDoc, onSnapshot, setDoc } from "firebase/firestore";
import { deleteUser, updateProfile } from "firebase/auth";
import { db, auth, storage } from "../firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import toast from "react-hot-toast";
import { toEnglishNumber } from "../utils/dateFormatter";
import WhatsAppSupportButton from "../components/WhatsAppSupportButton";
import DataBackupCard from "../components/DataBackupCard";
import { usePushNotifications } from "../hooks/usePushNotifications";
import { useOtaUpdater } from "../hooks/useOtaUpdater";

import { SUPER_ADMIN_EMAILS } from "../constants";
import { HeadDesignationPreset, LeftSignaturePreset } from "../types";
import {
  HEAD_DESIGNATION_OPTIONS,
  LEFT_SIGNATURE_OPTIONS,
  extractSignatureSettings,
  resolveHeadSignatureLabel,
  resolveHeadTitleBn,
  resolveLeftSignatureLabel,
} from "../utils/signatureDesignations";

interface CollapsibleSettingsCardProps {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconClassName?: string;
  badge?: React.ReactNode;
  isOpen: boolean;
  onToggle: (id: string) => void;
  danger?: boolean;
  children: React.ReactNode;
}

const CollapsibleSettingsCard: React.FC<CollapsibleSettingsCardProps> = ({
  id,
  title,
  subtitle,
  icon,
  iconClassName = "bg-gradient-to-tr from-[#0F5C7A]/10 to-[#14B8A6]/10 text-[#0F5C7A] dark:text-[#2DD4BF]",
  badge,
  isOpen,
  onToggle,
  danger = false,
  children,
}) => (
  <div
    className={`card-premium overflow-hidden transition-all duration-200 ${
      danger
        ? "border-rose-200/80 dark:border-rose-900/50 relative"
        : isOpen
          ? "ring-1 ring-[#0F5C7A]/15 dark:ring-teal-500/20"
          : ""
    }`}
  >
    {danger && (
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-rose-400 to-pink-500" />
    )}
    <button
      type="button"
      onClick={() => onToggle(id)}
      aria-expanded={isOpen}
      className="w-full flex items-center justify-between gap-3 sm:gap-4 p-4 sm:p-5 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border border-white/80 dark:border-slate-700/70 shadow-sm ${iconClassName}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`text-base sm:text-lg font-bold tracking-tight ${
                danger
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-800 dark:text-slate-100"
              }`}
            >
              {title}
            </h3>
            {badge}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>

      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
          isOpen
            ? danger
              ? "bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rotate-180"
              : "bg-[#0F5C7A]/10 dark:bg-teal-500/20 text-[#0F5C7A] dark:text-teal-300 rotate-180"
            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
        }`}
      >
        <ChevronDown className="w-4 h-4" />
      </div>
    </button>

    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key={`${id}-content`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeInOut" }}
          className="overflow-hidden"
        >
          <div className="px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 border-t border-slate-100 dark:border-slate-800/80">
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

const Settings: React.FC = () => {
  const { user, orgId, role, phone, photoURL, logout, visitedOrgs, isApprovalEnabled, supportWhatsApp, notificationPreferences, attendanceReminderEnabled, attendanceReminderTime, pushNotificationsAllowed } = useAuth();
  const {
    isNative: isNativePushSupported,
    isEnabled: isNativePushEnabled,
    isRegistered: isNativePushRegistered,
    isRegistering: isNativePushRegistering,
    errorMessage: nativePushError,
    enablePushNotifications,
    disablePushNotifications,
    refreshRegistration,
  } = usePushNotifications();
  const {
    isNative: isNativeOtaSupported,
    currentVersion: otaCurrentVersion,
    isChecking: isCheckingOta,
    isDownloading: isDownloadingOta,
    readyVersion: otaReadyVersion,
    checkForUpdate: checkOtaUpdate,
    applyPendingUpdate: applyOtaUpdate,
  } = useOtaUpdater();
  const [orgName, setOrgName] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [whatsappNum, setWhatsappNum] = useState(supportWhatsApp || "8801911963117");
  const [isSavingWhatsApp, setIsSavingWhatsApp] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (supportWhatsApp) {
      setWhatsappNum(supportWhatsApp);
    }
  }, [supportWhatsApp]);


  const handleSaveWhatsApp = async () => {
    if (!whatsappNum.trim()) {
      toast.error("হোয়াটসঅ্যাপ নম্বর প্রদান করুন");
      return;
    }
    setIsSavingWhatsApp(true);
    try {
      await setDoc(doc(db, "globalSettings", "config"), { supportWhatsApp: whatsappNum.trim() }, { merge: true });
      toast.success("সাপোর্ট হোয়াটসঅ্যাপ নম্বর সফলভাবে আপডেট করা হয়েছে!");
    } catch (e) {
      console.error("Error saving WhatsApp number:", e);
      toast.error("হোয়াটসঅ্যাপ নম্বর আপডেট করতে ব্যর্থ হয়েছে।");
    } finally {
      setIsSavingWhatsApp(false);
    }
  };
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [staff, setStaff] = useState<any[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [allOrgs, setAllOrgs] = useState<any[]>([]);
  const [loadingAllOrgs, setLoadingAllOrgs] = useState(false);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loadingPendingUsers, setLoadingPendingUsers] = useState(false);
  const [isTogglingApproval, setIsTogglingApproval] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [orgCode, setOrgCode] = useState("");
  const [headDesignation, setHeadDesignation] = useState<HeadDesignationPreset>("principal");
  const [headDesignationCustom, setHeadDesignationCustom] = useState("");
  const [headName, setHeadName] = useState("");
  const [leftSignatureDesignation, setLeftSignatureDesignation] = useState<LeftSignaturePreset>("class_teacher");
  const [leftSignatureCustom, setLeftSignatureCustom] = useState("");
  const [leftSignatureName, setLeftSignatureName] = useState("");
  const [isSavingSignatures, setIsSavingSignatures] = useState(false);

  
  const [isResettingId, setIsResettingId] = useState(false);

  const handleResetIdCounter = async () => {
    if (!orgId) return;
    
    if (!window.confirm("আপনি কি নিশ্চিত যে আপনি স্টুডেন্ট আইডি কাউন্টার রিসেট করতে চান? এটি শুধুমাত্র তখনই করা উচিত যখন আপনি সমস্ত ছাত্র মুছে ফেলেছেন।")) {
      return;
    }

    setIsResettingId(true);
    try {
      const year = new Date().getFullYear();
      const counterRef = doc(db, "counters", `students_${orgCode}_${year}`);
      
      // We set last_serial to 0 so the next student gets 001
      await setDoc(counterRef, { last_serial: 0 }, { merge: true });
      
      toast.success("স্টুডেন্ট আইডি কাউন্টার সফলভাবে রিসেট করা হয়েছে!");
    } catch (error) {
      console.error("Error resetting ID counter:", error);
      toast.error("কাউন্টার রিসেট করতে ব্যর্থ হয়েছে।");
    } finally {
      setIsResettingId(false);
    }
  };



  const isSuperAdmin = Boolean(user?.email && SUPER_ADMIN_EMAILS.includes(user.email));
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const visibleSectionIds = useMemo(() => {
    const ids = ["profile", "organization", "signatures", "notifications"];
    if (isNativeOtaSupported) ids.push("ota");
    if (role === "admin") ids.push("staff");
    ids.push("backup");
    if (isSuperAdmin) {
      ids.push("pending-users", "whatsapp", "system-overview");
    }
    ids.push("about", "danger");
    return ids;
  }, [isNativeOtaSupported, role, isSuperAdmin]);

  const areAllExpanded = visibleSectionIds.length > 0 && visibleSectionIds.every((id) => openSections[id]);

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleAllSections = () => {
    if (areAllExpanded) {
      setOpenSections({});
    } else {
      const next: Record<string, boolean> = {};
      for (const id of visibleSectionIds) {
        next[id] = true;
      }
      setOpenSections(next);
    }
  };

  const handleToggleNotificationPreference = async (key: 'signupRequests' | 'joinRequests') => {
    if (!user) return;
    try {
      const userRef = doc(db, "users", user.uid);
      const newPreferences = {
        ...notificationPreferences,
        [key]: !notificationPreferences?.[key]
      };
      await updateDoc(userRef, { notificationPreferences: newPreferences });
      toast.success("নোটিফিকেশন সেটিংস আপডেট করা হয়েছে।");
    } catch (error) {
      console.error("Error updating notification preferences:", error);
      toast.error("নোটিফিকেশন সেটিংস আপডেট করতে ব্যর্থ হয়েছে।");
    }
  };

  const handleToggleAttendanceReminder = async () => {
    if (!user) return;
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { attendanceReminderEnabled: !attendanceReminderEnabled });
      toast.success("উপস্থিতি রিমাইন্ডার সেটিংস আপডেট করা হয়েছে।");
    } catch (error) {
      console.error("Error updating attendance reminder:", error);
      toast.error("উপস্থিতি রিমাইন্ডার সেটিংস আপডেট করতে ব্যর্থ হয়েছে।");
    }
  };

  const handleUpdateAttendanceReminderTime = async (time: string) => {
    if (!user) return;
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { attendanceReminderTime: time });
      toast.success("উপস্থিতি রিমাইন্ডার সময় আপডেট করা হয়েছে।");
    } catch (error) {
      console.error("Error updating attendance reminder time:", error);
      toast.error("উপস্থিতি রিমাইন্ডার সময় আপডেট করতে ব্যর্থ হয়েছে।");
    }
  };

  const toggleApproval = async () => {
    setIsTogglingApproval(true);
    try {
      await setDoc(doc(db, "globalSettings", "config"), { isApprovalEnabled: !isApprovalEnabled }, { merge: true });
      toast.success(isApprovalEnabled ? "নতুন ব্যবহারকারী ও প্রতিষ্ঠান অনুমোদন সিস্টেম বন্ধ করা হয়েছে।" : "নতুন ব্যবহারকারী ও প্রতিষ্ঠান অনুমোদন সিস্টেম চালু করা হয়েছে।");
    } catch (e) {
      console.error("Error toggling approval:", e);
      toast.error("সিস্টেম আপডেট করতে ব্যর্থ হয়েছে।");
    } finally {
      setIsTogglingApproval(false);
    }
  };

  useEffect(() => {
    if (orgId && visitedOrgs[orgId]) {
      setOrgName(visitedOrgs[orgId]);
    }
    
    if (orgId) {
      const fetchOrgData = async () => {
        try {
          const orgDoc = await getDoc(doc(db, "organizations", orgId));
          if (orgDoc.exists()) {
            const data = orgDoc.data();
            setOrgCode(data.orgCode || "");
            const sig = extractSignatureSettings(data);
            setHeadDesignation(sig.headDesignation || "principal");
            setHeadDesignationCustom(sig.headDesignationCustom || "");
            setHeadName(sig.headName || data.certificatePadSettings?.principalName || "");
            setLeftSignatureDesignation(sig.leftSignatureDesignation || "class_teacher");
            setLeftSignatureCustom(sig.leftSignatureCustom || "");
            setLeftSignatureName(sig.leftSignatureName || "");
          }
        } catch (error) {
          console.error("Error fetching org data:", error);
        }
      };
      fetchOrgData();
    }
  }, [orgId, visitedOrgs]);

  useEffect(() => {
    if (phone) {
      setUserPhone(phone);
    }
  }, [phone]);

  useEffect(() => {
    if (!orgId || role !== "admin" || !db) return;
    
    setLoadingStaff(true);
    const q = query(collection(db, "users"), where("organizationId", "==", orgId));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const staffList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setStaff(staffList);
      setLoadingStaff(false);
    }, (error) => {
      console.error("Error fetching staff:", error);
      setLoadingStaff(false);
    });

    return () => unsubscribe();
  }, [orgId, role]);

  useEffect(() => {
    if (isSuperAdmin && db) {
      const fetchAllOrgs = async () => {
        setLoadingAllOrgs(true);
        try {
          const q = query(collection(db, "organizations"));
          const snap = await getDocs(q);
          const orgsData = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          
          // For orgs missing creator info, try to fetch from users collection
          const updatedOrgs = await Promise.all(orgsData.map(async (org: any) => {
            if ((!org.creatorName || org.creatorName === "অজানা") && org.createdBy) {
              try {
                const userSnap = await getDoc(doc(db, "users", org.createdBy));
                if (userSnap.exists()) {
                  const userData = userSnap.data();
                  return {
                    ...org,
                    creatorName: userData.displayName || userData.email?.split('@')[0] || "অজানা",
                    creatorEmail: userData.email || "ইমেইল নেই"
                  };
                }
              } catch (e) {
                console.error("Error fetching creator info for org:", org.id, e);
              }
            }
            return org;
          }));

          setAllOrgs(updatedOrgs);
        } catch (e) {
          console.error("Error fetching all orgs:", e);
        } finally {
          setLoadingAllOrgs(false);
        }
      };
      
      const fetchPendingUsers = () => {
        setLoadingPendingUsers(true);
        const q = query(collection(db, "users"), where("status", "==", "pending"));
        return onSnapshot(q, (snapshot) => {
          const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setPendingUsers(usersData);
          setLoadingPendingUsers(false);
        }, (error) => {
          console.error("Error fetching pending users:", error);
          setLoadingPendingUsers(false);
        });
      };
      
      fetchAllOrgs();
      const unsubPending = fetchPendingUsers();
      
      return () => {
        unsubPending();
      };
    }
  }, [isSuperAdmin]);

  const handleOrgNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setOrgName(e.target.value);
  };

  const handleSaveOrg = async () => {
    if (!orgId || !orgName.trim()) return;
    setIsSaving(true);
    try {
      const orgRef = doc(db, "organizations", orgId);
      await updateDoc(orgRef, { name: orgName.trim() });
      toast.success("প্রতিষ্ঠানের নাম সফলভাবে আপডেট করা হয়েছে!");
    } catch (error) {
      console.error("Error updating organization name:", error);
      toast.error("প্রতিষ্ঠানের নাম আপডেট করতে ব্যর্থ হয়েছে।");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSignatures = async () => {
    if (!orgId || role !== "admin") return;
    if (headDesignation === "custom" && !headDesignationCustom.trim()) {
      toast.error("অনুগ্রহ করে প্রতিষ্ঠান প্রধানের কাস্টম পদবি লিখুন।");
      return;
    }
    if (leftSignatureDesignation === "custom" && !leftSignatureCustom.trim()) {
      toast.error("অনুগ্রহ করে বাম পাশের স্বাক্ষরকারীর কাস্টম পদবি লিখুন।");
      return;
    }
    setIsSavingSignatures(true);
    try {
      const orgRef = doc(db, "organizations", orgId);
      await updateDoc(orgRef, {
        headDesignation,
        headDesignationCustom: headDesignation === "custom" ? headDesignationCustom.trim() : "",
        headName: headName.trim(),
        leftSignatureDesignation,
        leftSignatureCustom: leftSignatureDesignation === "custom" ? leftSignatureCustom.trim() : "",
        leftSignatureName: leftSignatureName.trim(),
      });
      toast.success("স্বাক্ষর ও পদবি সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে!");
    } catch (error) {
      console.error("Error saving signature settings:", error);
      toast.error("স্বাক্ষর ও পদবি সেটিংস সংরক্ষণ করতে ব্যর্থ হয়েছে।");
    } finally {
      setIsSavingSignatures(false);
    }
  };

  const handleSavePhone = async () => {
    if (!user) return;
    setIsSavingPhone(true);
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { phone: userPhone.trim() });
      toast.success("ফোন নম্বর সফলভাবে আপডেট করা হয়েছে!");
    } catch (error) {
      console.error("Error updating phone number:", error);
      toast.error("ফোন নম্বর আপডেট করতে ব্যর্থ হয়েছে।");
    } finally {
      setIsSavingPhone(false);
    }
  };
  
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error("ছবিটি ২ মেগাবাইটের চেয়ে ছোট হতে হবে।");
      return;
    }

    setIsUploading(true);
    const toastId = toast.loading("ছবি আপলোড করা হচ্ছে...");

    try {
      if (!storage) {
        throw new Error("Storage is not configured");
      }
      
      const fileExtension = file.name.split('.').pop() || 'jpg';
      const storageRef = ref(storage, `profile_pictures/${user.uid}.${fileExtension}`);
      
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { photoURL: downloadURL });
      
      await updateProfile(auth.currentUser!, { photoURL: downloadURL });
      
      toast.success("প্রোফাইল ছবি সফলভাবে আপডেট করা হয়েছে!", { id: toastId });
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error("ছবি আপলোড করতে ব্যর্থ হয়েছে।", { id: toastId });
    } finally {
      setIsUploading(false);
    }
  };

  const handleCopyId = () => {
    if (orgId) {
      navigator.clipboard.writeText(orgId);
      toast.success("অর্গানাইজেশন আইডি ক্লিপবোর্ডে কপি করা হয়েছে!");
    }
  };

  const handleRemoveUser = async (userId: string) => {
    if (userId === user?.uid) {
      toast.error("আপনি নিজেকে মুছে ফেলতে পারবেন না।");
      return;
    }
    
    try {
      const userRef = doc(db, "users", userId);
      await updateDoc(userRef, {
        organizationId: null,
        [`visitedOrgs.${orgId}`]: deleteField(),
        [`roles.${orgId}`]: deleteField()
      });
      setStaff(staff.filter(s => s.id !== userId));
      toast.success("ব্যবহারকারীকে সফলভাবে মুছে ফেলা হয়েছে।");
    } catch (error) {
      console.error("Error removing user:", error);
      toast.error("ব্যবহারকারীকে মুছে ফেলতে ব্যর্থ হয়েছে।");
    }
  };

  const executeDeleteAccount = async () => {
    if (!user) {
      toast.error("ব্যবহারকারী খুঁজে পাওয়া যায়নি।");
      return;
    }

    setIsDeleting(true);
    const toastId = toast.loading("অ্যাকাউন্ট মুছে ফেলা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...");

    try {
      // 1. Delete from Firestore first
      const userRef = doc(db, "users", user.uid);
      await deleteDoc(userRef);
      
      // 2. Delete from Firebase Auth
      await deleteUser(user);
      
      toast.success("আপনার অ্যাকাউন্ট সফলভাবে মুছে ফেলা হয়েছে।", { id: toastId, duration: 5000 });
      logout();
    } catch (error: any) {
      console.error("Error deleting own account:", error);
      if (error.code === 'auth/requires-recent-login') {
        toast.error("নিরাপত্তার জন্য অনুগ্রহ করে লগআউট করে আবার লগইন করুন, তারপর চেষ্টা করুন।", { id: toastId, duration: 6000 });
      } else {
        toast.error(`অ্যাকাউন্ট মুছে ফেলতে ব্যর্থ হয়েছে: ${error.message || "অজানা ত্রুটি"}`, { id: toastId, duration: 6000 });
      }
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: string) => {
    if (userId === user?.uid) {
      toast.error("আপনি নিজের পদবি পরিবর্তন করতে পারবেন না।");
      return;
    }
    try {
      const userRef = doc(db, "users", userId);
      await updateDoc(userRef, {
        [`roles.${orgId}`]: newRole
      });
      setStaff(staff.map(s => s.id === userId ? { ...s, roles: { ...s.roles, [orgId!]: newRole } } : s));
      toast.success("ব্যবহারকারীর পদবি আপডেট করা হয়েছে।");
    } catch (error) {
      console.error("Error updating role:", error);
      toast.error("পদবি আপডেট করতে ব্যর্থ হয়েছে।");
    }
  };

  const headTitlePreview = resolveHeadTitleBn({ headDesignation, headDesignationCustom });
  const leftTitlePreview = resolveLeftSignatureLabel(
    { leftSignatureDesignation, leftSignatureCustom },
    "bn",
    "শ্রেণি শিক্ষকের স্বাক্ষর"
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Modern Profile Overview & Quick Controls Header */}
      <div className="card-premium p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-tr from-[#0F5C7A]/15 to-[#14B8A6]/15 rounded-full flex items-center justify-center text-[#0F5C7A] dark:text-[#2DD4BF] shadow-inner border-2 border-white dark:border-slate-700 overflow-hidden">
                {photoURL ? (
                  <img src={photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-7 h-7" />
                )}
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 truncate">
                  {user?.displayName || "সেটিংস"}
                </h2>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0F5C7A]/10 dark:bg-teal-500/20 text-[#0F5C7A] dark:text-teal-300">
                  {isSuperAdmin ? "সুপার অ্যাডমিন" : role === "admin" ? "অ্যাডমিন" : "শিক্ষক"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {orgName || "প্রতিষ্ঠান"} {user?.email ? `• ${user.email}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAllSections}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ChevronsUpDown className="w-4 h-4" />
              <span>{areAllExpanded ? "সব বন্ধ করুন" : "সব খুলুন"}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>সাইন আউট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Group 1: Account & Institution */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          অ্যাকাউন্ট ও প্রতিষ্ঠান
        </p>

        {/* Profile Section */}
        <CollapsibleSettingsCard
          id="profile"
          title="প্রোফাইল সেটিংস"
          subtitle={`${user?.displayName || "অ্যাকাউন্ট"} • ${userPhone || "ফোন নম্বর যুক্ত নেই"}`}
          icon={<User className="w-5 h-5" />}
          isOpen={Boolean(openSections["profile"])}
          onToggle={toggleSection}
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="relative group">
              <div className="w-20 h-20 bg-gradient-to-tr from-[#0F5C7A]/10 to-[#14B8A6]/10 rounded-full flex items-center justify-center text-[#0F5C7A] dark:text-[#2DD4BF] shadow-inner border-2 border-white dark:border-slate-700 overflow-hidden relative">
                {photoURL ? (
                  <img src={photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-10 h-10" />
                )}
                {isUploading && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>
              <label className="absolute bottom-0 right-0 w-8 h-8 bg-[#0F5C7A] text-white rounded-full flex items-center justify-center cursor-pointer shadow-lg hover:bg-[#0C6C8A] transition-colors border-2 border-white">
                <Camera className="w-4 h-4" />
                <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={isUploading} />
              </label>
            </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  প্রোফাইল ছবি ও অ্যাকাউন্ট তথ্য
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ছবি পরিবর্তন এবং ফোন নম্বর আপডেট করুন
                </p>
              </div>
            </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                পুরো নাম
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={user?.displayName || ""}
                  disabled
                  className="input-premium pl-10 bg-slate-50/50 cursor-not-allowed opacity-70"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="input-premium pl-10 bg-slate-50/50 cursor-not-allowed opacity-70"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                পদবি (Role)
              </label>
              <div className="relative">
                <Shield className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={role === "admin" ? "অ্যাডমিন" : "শিক্ষক"}
                  disabled
                  className="input-premium pl-10 bg-slate-50/50 cursor-not-allowed opacity-70 font-medium text-[#0F5C7A]"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                সর্বশেষ লগইন (Last Login)
              </label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={user?.metadata?.lastSignInTime ? new Date(user.metadata.lastSignInTime).toLocaleString('bn-BD', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  }) : "অজানা"}
                  disabled
                  className="input-premium pl-10 bg-slate-50/50 cursor-not-allowed opacity-70"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ফোন নম্বর
              </label>
              <div className="relative flex gap-2">
                <div className="relative flex-1">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={userPhone}
                    onChange={(e) => setUserPhone(toEnglishNumber(e.target.value))}
                    placeholder="ফোন নম্বর লিখুন"
                    className="input-premium pl-10"
                  />
                </div>
                <button
                  onClick={handleSavePhone}
                  disabled={isSavingPhone || userPhone === (phone || "")}
                  className="px-4 py-2 bg-[#0F5C7A] text-white rounded-xl font-medium text-sm disabled:opacity-50 hover:bg-[#0C6C8A] transition-colors w-full sm:w-auto whitespace-nowrap"
                >
                  {isSavingPhone ? "..." : "সেভ"}
                </button>
              </div>
            </div>
          </div>
        </CollapsibleSettingsCard>

        {/* Organization Section */}
        <CollapsibleSettingsCard
          id="organization"
          title="প্রতিষ্ঠান"
          subtitle={`${orgName || "প্রতিষ্ঠানের নাম"}${orgCode ? ` • পাবলিক আইডি: ${orgCode}` : ""}`}
          icon={<Building className="w-5 h-5" />}
          isOpen={Boolean(openSections["organization"])}
          onToggle={toggleSection}
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                প্রতিষ্ঠানের নাম
              </label>
              <input
                type="text"
                value={orgName}
                onChange={handleOrgNameChange}
                disabled={role !== "admin"}
                className={`input-premium ${role !== "admin" ? "bg-slate-50/50 dark:bg-slate-900/50 cursor-not-allowed opacity-70" : ""}`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                অর্গানাইজেশন আইডি (সিস্টেম)
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <code className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl text-slate-700 dark:text-cyan-400 font-mono text-sm shadow-inner overflow-x-auto">
                  {orgId}
                </code>
                <button
                  onClick={handleCopyId}
                  className="px-4 h-[48px] text-sm font-bold text-[#0F5C7A] dark:text-[#38BDF8] bg-[#0F5C7A]/10 dark:bg-[#0F5C7A]/30 hover:bg-[#0F5C7A]/20 dark:hover:bg-[#0F5C7A]/40 rounded-xl transition-colors border border-[#0F5C7A]/20 dark:border-[#0F5C7A]/40 w-full sm:w-auto whitespace-nowrap flex items-center justify-center gap-2"
                >
                  কপি
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                অন্যদের আমন্ত্রণ জানাতে এই আইডি শেয়ার করুন।
              </p>
            </div>

            {orgCode && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  পাবলিক প্রতিষ্ঠান আইডি
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <code className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl text-slate-800 dark:text-cyan-400 font-mono text-lg font-bold shadow-inner text-center tracking-widest">
                    {orgCode}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(orgCode);
                      toast.success("পাবলিক প্রতিষ্ঠান আইডি কপি করা হয়েছে!");
                    }}
                    className="px-4 h-[48px] text-sm font-bold text-[#0F5C7A] dark:text-[#38BDF8] bg-[#0F5C7A]/10 dark:bg-[#0F5C7A]/30 hover:bg-[#0F5C7A]/20 dark:hover:bg-[#0F5C7A]/40 rounded-xl transition-colors border border-[#0F5C7A]/20 dark:border-[#0F5C7A]/40 w-full sm:w-auto whitespace-nowrap flex items-center justify-center gap-2"
                  >
                    কপি
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  শিক্ষার্থীরা ফলাফল খোঁজার সময় এই আইডি ব্যবহার করতে পারবে।
                </p>
              </div>
            )}



            {role === "admin" && (
              <div className="pt-6">
                <button
                  onClick={handleSaveOrg}
                  disabled={isSaving || !orgName.trim() || orgName === visitedOrgs[orgId || ""]}
                  className="btn-primary w-full h-[48px] text-base font-bold shadow-sm"
                >
                  {isSaving ? "সংরক্ষণ হচ্ছে..." : "পরিবর্তন সংরক্ষণ করুন"}
                </button>
              </div>
            )}
          </div>
        </CollapsibleSettingsCard>

        {/* Signature & Designation Settings Section */}
        <CollapsibleSettingsCard
          id="signatures"
          title="স্বাক্ষর ও পদবি সেটিংস"
          subtitle={`${headTitlePreview} • ${leftTitlePreview}`}
          icon={<PenTool className="w-5 h-5" />}
          isOpen={Boolean(openSections["signatures"])}
          onToggle={toggleSection}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Right Signature: Institution Head */}
            <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-base">
                  প্রতিষ্ঠান প্রধানের পদবি (ডান পাশ)
                </h4>
                <span className="text-xs font-medium text-[#0F5C7A] dark:text-teal-400">
                  সকল ডকুমেন্টে প্রযোজ্য
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  পদবি নির্বাচন করুন
                </label>
                <select
                  value={headDesignation}
                  onChange={(e) => setHeadDesignation(e.target.value as HeadDesignationPreset)}
                  disabled={role !== "admin"}
                  className={`input-premium ${role !== "admin" ? "cursor-not-allowed opacity-70" : ""}`}
                >
                  {HEAD_DESIGNATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.titleBn} — ({opt.hintBn})
                    </option>
                  ))}
                </select>
              </div>

              {headDesignation === "custom" && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    কাস্টম পদবি লিখুন *
                  </label>
                  <input
                    type="text"
                    value={headDesignationCustom}
                    onChange={(e) => setHeadDesignationCustom(e.target.value)}
                    disabled={role !== "admin"}
                    placeholder="যেমন: মুহতামিম ও শায়খুল হাদিস / পরিচালক"
                    className={`input-premium ${role !== "admin" ? "cursor-not-allowed opacity-70" : ""}`}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  প্রতিষ্ঠান প্রধানের নাম (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={headName}
                  onChange={(e) => setHeadName(e.target.value)}
                  disabled={role !== "admin"}
                  placeholder="যেমন: মাওলানা আহমাদ উল্লাহ / মোঃ রফিকুল ইসলাম"
                  className={`input-premium ${role !== "admin" ? "cursor-not-allowed opacity-70" : ""}`}
                />
              </div>
            </div>

            {/* Left Signature: Class Teacher / Exam Controller / Nazem */}
            <div className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-800 dark:text-slate-100 text-base">
                  প্রস্তুতকারী / বাম পাশের স্বাক্ষর
                </h4>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  মার্কশিট ও টেবুলেশন শীট
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  পদবি নির্বাচন করুন
                </label>
                <select
                  value={leftSignatureDesignation}
                  onChange={(e) => setLeftSignatureDesignation(e.target.value as LeftSignaturePreset)}
                  disabled={role !== "admin"}
                  className={`input-premium ${role !== "admin" ? "cursor-not-allowed opacity-70" : ""}`}
                >
                  {LEFT_SIGNATURE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.titleBn} — ({opt.hintBn})
                    </option>
                  ))}
                </select>
              </div>

              {leftSignatureDesignation === "custom" && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    কাস্টম পদবি লিখুন *
                  </label>
                  <input
                    type="text"
                    value={leftSignatureCustom}
                    onChange={(e) => setLeftSignatureCustom(e.target.value)}
                    disabled={role !== "admin"}
                    placeholder="যেমন: নাযেমুল ইমতিহান / একাডেমিক ইনচার্জ"
                    className={`input-premium ${role !== "admin" ? "cursor-not-allowed opacity-70" : ""}`}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  স্বাক্ষরকারীর নাম (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={leftSignatureName}
                  onChange={(e) => setLeftSignatureName(e.target.value)}
                  disabled={role !== "admin"}
                  placeholder="যেমন: মুফতি সাইফুল ইসলাম"
                  className={`input-premium ${role !== "admin" ? "cursor-not-allowed opacity-70" : ""}`}
                />
              </div>
            </div>
          </div>

          {/* Live Preview Strip */}
          <div className="mt-6 p-5 rounded-2xl bg-white dark:bg-[#0B1320] border border-dashed border-slate-300 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-4 text-center">
              মার্কশিট ও টেবুলেশন শীটে স্বাক্ষরের লাইভ প্রিভিউ
            </p>
            <div className="flex flex-wrap items-start justify-around gap-8 pt-6">
              <div className="text-center min-w-[180px]">
                <div className="w-full border-t border-slate-700 dark:border-slate-400 mb-2"></div>
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                  {resolveLeftSignatureLabel(
                    { leftSignatureDesignation, leftSignatureCustom },
                    "bn",
                    "শ্রেণি শিক্ষকের স্বাক্ষর"
                  )}
                </p>
                {leftSignatureName.trim() && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {leftSignatureName.trim()}
                  </p>
                )}
              </div>

              <div className="text-center min-w-[180px]">
                <div className="w-full border-t border-slate-700 dark:border-slate-400 mb-2"></div>
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                  {resolveHeadSignatureLabel(
                    { headDesignation, headDesignationCustom },
                    "bn",
                    "অধ্যক্ষের স্বাক্ষর"
                  )}
                </p>
                {headName.trim() && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {headName.trim()}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>
                ইংরেজি মার্কশিট:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {resolveHeadSignatureLabel({ headDesignation, headDesignationCustom }, "en", "Principal's Signature")}
                </strong>
              </span>
              <span>
                আরবি মার্কশিট:{" "}
                <strong className="text-slate-700 dark:text-slate-200" dir="rtl">
                  {resolveHeadSignatureLabel({ headDesignation, headDesignationCustom }, "ar", "توقيع المدير")}
                </strong>
              </span>
              <span>
                সনদপত্র পদবি:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {resolveHeadTitleBn({ headDesignation, headDesignationCustom })}
                </strong>
              </span>
            </div>
          </div>

          {role === "admin" && (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={handleSaveSignatures}
                disabled={isSavingSignatures}
                className="btn-primary w-full sm:w-auto px-8 h-[48px] text-sm sm:text-base font-bold shadow-sm cursor-pointer disabled:opacity-60"
              >
                {isSavingSignatures ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{isSavingSignatures ? "সংরক্ষণ হচ্ছে..." : "স্বাক্ষর ও পদবি সংরক্ষণ করুন"}</span>
              </button>
            </div>
          )}
        </CollapsibleSettingsCard>
      </div>

      {/* Group 2: Notifications & App */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          নোটিফিকেশন ও অ্যাপ
        </p>

        {/* Notification Preferences Section */}
        <CollapsibleSettingsCard
          id="notifications"
          title="নোটিফিকেশন ও রিমাইন্ডার"
          subtitle={`${
            attendanceReminderEnabled ? `দৈনিক রিমাইন্ডার: ${attendanceReminderTime}` : "দৈনিক রিমাইন্ডার বন্ধ"
          }${
            pushNotificationsAllowed && isNativePushSupported
              ? isNativePushEnabled
                ? " • APK পুশ চালু"
                : " • APK পুশ বন্ধ"
              : ""
          }`}
          icon={<Bell className="w-5 h-5" />}
          badge={
            pushNotificationsAllowed && isNativePushSupported && isNativePushEnabled && isNativePushRegistered ? (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                পুশ সক্রিয়
              </span>
            ) : undefined
          }
          isOpen={Boolean(openSections["notifications"])}
          onToggle={toggleSection}
        >
          <div className="space-y-4">
            {isSuperAdmin && (
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="font-medium text-slate-800 dark:text-slate-100">নতুন সাইন-আপ রিকোয়েস্ট</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">নতুন ব্যবহারকারী সাইন-আপ করলে নোটিফিকেশন পান</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={notificationPreferences?.signupRequests ?? true}
                    onChange={() => handleToggleNotificationPreference('signupRequests')}
                  />
                  <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0F5C7A]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0F5C7A]"></div>
                </label>
              </div>
            )}

            {role === "admin" && (
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                <div>
                  <h4 className="font-medium text-slate-800 dark:text-slate-100">নতুন জয়েন রিকোয়েস্ট</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">আপনার প্রতিষ্ঠানে কেউ যুক্ত হতে চাইলে নোটিফিকেশন পান</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={notificationPreferences?.joinRequests ?? true}
                    onChange={() => handleToggleNotificationPreference('joinRequests')}
                  />
                  <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0F5C7A]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0F5C7A]"></div>
                </label>
              </div>
            )}

            <div className="flex flex-col p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium text-slate-800 dark:text-slate-100">দৈনিক উপস্থিতি রিমাইন্ডার</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">প্রতিদিন নির্দিষ্ট সময়ে উপস্থিতি নেওয়ার জন্য রিমাইন্ডার পান</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={attendanceReminderEnabled}
                    onChange={handleToggleAttendanceReminder}
                  />
                  <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0F5C7A]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0F5C7A]"></div>
                </label>
              </div>
              
              {attendanceReminderEnabled && (
                <div className="flex items-center gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">রিমাইন্ডারের সময়:</label>
                  <input
                    type="time"
                    value={attendanceReminderTime}
                    onChange={(e) => handleUpdateAttendanceReminderTime(e.target.value)}
                    className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm rounded-lg focus:ring-[#0F5C7A] focus:border-[#0F5C7A] block p-2.5"
                  />
                </div>
              )}
            </div>

            {/* Native Android APK Push Notifications Control (Only for Super-Admin approved orgs) */}
            {pushNotificationsAllowed && (
            <div className="flex flex-col p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 gap-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 w-9 h-9 rounded-lg bg-[#0F5C7A]/10 text-[#0F5C7A] flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-medium text-slate-800 dark:text-slate-100">
                      অ্যাপ পুশ নোটিফিকেশন (Android APK)
                    </h4>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      {isNativePushSupported
                        ? "অ্যাপ বন্ধ থাকলেও নতুন ঘোষণা এবং আপডেট বার্তা ফোনের নোটিফিকেশনে পান"
                        : "Android APK অ্যাপ ইনস্টল করে লগইন করলে ব্যাকগ্রাউন্ড পুশ নোটিফিকেশন স্বয়ংক্রিয়ভাবে চালু হবে"}
                    </p>
                  </div>
                </div>

                {isNativePushSupported && (
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={isNativePushEnabled}
                      disabled={isNativePushRegistering}
                      onChange={(e) => {
                        if (e.target.checked) {
                          void enablePushNotifications();
                        } else {
                          void disablePushNotifications();
                        }
                      }}
                    />
                    <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0F5C7A]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0F5C7A] peer-disabled:opacity-50"></div>
                  </label>
                )}
              </div>

              {isNativePushSupported && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                    {isNativePushRegistering ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#0F5C7A]" />
                        <span className="text-slate-600 dark:text-slate-300">পুশ নোটিফিকেশন চালু করা হচ্ছে...</span>
                      </>
                    ) : isNativePushEnabled && isNativePushRegistered ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          সক্রিয় — এই ডিভাইস পুশ নোটিফিকেশন পাওয়ার জন্য প্রস্তুত
                        </span>
                      </>
                    ) : nativePushError ? (
                      <>
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="text-amber-700 dark:text-amber-400">{nativePushError}</span>
                      </>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        পুশ নোটিফিকেশন বন্ধ আছে। চালু করতে উপরের সুইচটি অন করুন।
                      </span>
                    )}
                  </div>

                  {isNativePushEnabled && (
                    <button
                      type="button"
                      onClick={() => void refreshRegistration()}
                      disabled={isNativePushRegistering}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isNativePushRegistering ? 'animate-spin' : ''}`} />
                      <span>রিফ্রেশ করুন</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            )}

          </div>
        </CollapsibleSettingsCard>

        {/* Self-Hosted OTA Auto-Update Control (Android APK) */}
        {isNativeOtaSupported && (
          <CollapsibleSettingsCard
            id="ota"
            title="অ্যাপ অটো-আপডেট (OTA)"
            subtitle={`বর্তমান ভার্সন: ${otaCurrentVersion}${otaReadyVersion ? ` • ${otaReadyVersion} প্রস্তুত` : ""}`}
            icon={<RefreshCw className={`w-5 h-5 ${isCheckingOta || isDownloadingOta ? "animate-spin" : ""}`} />}
            badge={
              otaReadyVersion ? (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                  আপডেট প্রস্তুত
                </span>
              ) : (
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {otaCurrentVersion}
                </span>
              )
            }
            isOpen={Boolean(openSections["ota"])}
            onToggle={toggleSection}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="font-medium text-slate-800 dark:text-slate-100">
                  অ্যাপ ভার্সন ব্যবস্থাপনা
                </h4>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  বর্তমান ভার্সন: <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{otaCurrentVersion}</span>
                  {otaReadyVersion && ` • নতুন ভার্সন (${otaReadyVersion}) রিস্টার্টের জন্য প্রস্তুত`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {otaReadyVersion ? (
                  <button
                    type="button"
                    onClick={() => void applyOtaUpdate()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#0F5C7A] text-white hover:bg-[#0F5C7A]/90 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>রিস্টার্ট করে আপডেট করুন</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void checkOtaUpdate(true)}
                    disabled={isCheckingOta || isDownloadingOta}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCheckingOta || isDownloadingOta ? 'animate-spin' : ''}`} />
                    <span>{isDownloadingOta ? 'ডাউনলোড হচ্ছে...' : isCheckingOta ? 'যাচাই হচ্ছে...' : 'আপডেট চেক করুন'}</span>
                  </button>
                )}
              </div>
            </div>
          </CollapsibleSettingsCard>
        )}
      </div>

      {/* Group 3: Management & Backup */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          ব্যবস্থাপনা ও ডাটা
        </p>

        {/* Staff Management Section (Admin Only) */}
        {role === "admin" && (
          <CollapsibleSettingsCard
            id="staff"
            title="স্টাফ ম্যানেজমেন্ট"
            subtitle="আপনার প্রতিষ্ঠানের শিক্ষক ও অ্যাডমিন পরিচালনা করুন"
            icon={<Users className="w-5 h-5" />}
            badge={
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {staff.length} জন
              </span>
            }
            isOpen={Boolean(openSections["staff"])}
            onToggle={toggleSection}
          >

            {loadingStaff ? (
              <div className="flex justify-center py-8">
                <div className="w-8 h-8 border-4 border-[#0F5C7A]/20 border-t-[#0F5C7A] rounded-full animate-spin"></div>
              </div>
            ) : staff.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-sm">
                      <th className="pb-3 font-medium">ব্যবহারকারী</th>
                      <th className="pb-3 font-medium">পদবি</th>
                      <th className="pb-3 font-medium text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map((s) => {
                      const currentRole = (s.roles && s.roles[orgId!]) || s.role || "teacher";
                      return (
                      <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors">
                        <td className="py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-800">
                              {s.displayName || s.name || (s.email ? s.email.split('@')[0] : "অজানা ব্যবহারকারী")}
                            </span>
                            <span className="text-xs text-slate-500">{s.email || "ইমেইল নেই"}</span>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span className="text-[10px] text-slate-400 font-mono" title="User ID">ID: {s.id}</span>
                              {s.id === user?.uid && (
                                <span className="text-[10px] bg-[#0F5C7A]/10 text-[#0F5C7A] px-1 rounded border border-[#0F5C7A]/20">আপনি</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            currentRole === "admin" 
                              ? "bg-[#14B8A6]/10 text-[#14B8A6]" 
                              : currentRole === "banned"
                              ? "bg-red-100 text-red-700"
                              : currentRole === "pending"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-[#0F5C7A]/10 text-[#0F5C7A]"
                          }`}>
                            {currentRole === "admin" ? "অ্যাডমিন" : currentRole === "banned" ? "ব্যানড" : currentRole === "pending" ? "অপেক্ষমান" : "শিক্ষক"}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {currentRole === "pending" ? (
                              <button
                                onClick={() => handleUpdateRole(s.id, "teacher")}
                                disabled={s.id === user?.uid}
                                className="p-2 text-slate-400 hover:text-[#0F5C7A] hover:bg-[#0F5C7A]/10 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                title="অনুমোদন করুন"
                              >
                                <ShieldCheck className="w-4 h-4" />
                              </button>
                            ) : (
                              <>
                                {currentRole !== "admin" ? (
                                  <button
                                    onClick={() => handleUpdateRole(s.id, "admin")}
                                    disabled={s.id === user?.uid}
                                    className="p-2 text-slate-400 hover:text-[#14B8A6] hover:bg-[#14B8A6]/10 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title="অ্যাডমিন/মডারেটর বানান"
                                  >
                                    <ShieldCheck className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleUpdateRole(s.id, "teacher")}
                                    disabled={s.id === user?.uid}
                                    className="p-2 text-slate-400 hover:text-[#0F5C7A] hover:bg-[#0F5C7A]/10 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title="শিক্ষক বানান"
                                  >
                                    <UserCog className="w-4 h-4" />
                                  </button>
                                )}
                                
                                {currentRole !== "banned" ? (
                                  <button
                                    onClick={() => handleUpdateRole(s.id, "banned")}
                                    disabled={s.id === user?.uid || currentRole === "admin"}
                                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title="ব্যান করুন"
                                  >
                                    <Ban className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleUpdateRole(s.id, "teacher")}
                                    disabled={s.id === user?.uid}
                                    className="p-2 text-slate-400 hover:text-[#0F5C7A] hover:bg-[#0F5C7A]/10 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                    title="ব্যান তুলে নিন"
                                  >
                                    <UserCog className="w-4 h-4" />
                                  </button>
                                )}
                              </>
                            )}

                            <button
                              onClick={() => handleRemoveUser(s.id)}
                              disabled={s.id === user?.uid}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              title="প্রতিষ্ঠান থেকে সরিয়ে দিন"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )})}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center text-slate-500 py-8">কোনো স্টাফ পাওয়া যায়নি।</p>
            )}
          </CollapsibleSettingsCard>
        )}

        {/* Data Backup & Export Section */}
        <CollapsibleSettingsCard
          id="backup"
          title="ডাটা ব্যাকআপ ও এক্সপোর্ট (JSON)"
          subtitle="হাজিরা খাতা, ফলাফল ও শিক্ষার্থীদের সম্পূর্ণ ম্যানুয়াল ব্যাকআপ"
          icon={<Database className="w-5 h-5" />}
          iconClassName="bg-gradient-to-tr from-emerald-600/15 to-teal-500/15 text-emerald-700 dark:text-emerald-400"
          badge={
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
              অফলাইন সেফ
            </span>
          }
          isOpen={Boolean(openSections["backup"])}
          onToggle={toggleSection}
        >
          <DataBackupCard embedded />
        </CollapsibleSettingsCard>
      </div>

      {/* Group 4: Super Admin Controls */}
      {isSuperAdmin && (
        <div className="space-y-3">
          <p className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            সুপার অ্যাডমিন কন্ট্রোল
          </p>

          {/* Pending Users Section (Super Admin Only) */}
          <CollapsibleSettingsCard
            id="pending-users"
            title="অপেক্ষমান ব্যবহারকারী"
            subtitle={`অনুমোদন সিস্টেম: ${isApprovalEnabled ? "চালু" : "বন্ধ"} • যেসব ব্যবহারকারী অনুমোদনের অপেক্ষায় আছেন`}
            icon={<Users className="w-5 h-5" />}
            iconClassName="bg-gradient-to-tr from-amber-100 to-orange-100 dark:from-amber-950/60 dark:to-orange-950/60 text-amber-600 dark:text-amber-400"
            badge={
              pendingUsers.length > 0 ? (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                  {pendingUsers.length} জন অপেক্ষমান
                </span>
              ) : (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  ০ জন
                </span>
              )
            }
            isOpen={Boolean(openSections["pending-users"])}
            onToggle={toggleSection}
          >
            <div className="flex items-center justify-between gap-4 mb-5 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                নতুন অ্যাকাউন্ট অনুমোদন সিস্টেম
              </span>
              <button
                onClick={toggleApproval}
                disabled={isTogglingApproval}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${isApprovalEnabled ? "bg-[#0F5C7A]/10 text-[#0F5C7A] dark:text-[#38BDF8] hover:bg-[#0F5C7A]/20" : "bg-rose-100 text-rose-700 hover:bg-rose-200"}`}
              >
                {isTogglingApproval ? "অপেক্ষা করুন..." : isApprovalEnabled ? "চালু আছে" : "বন্ধ আছে"}
              </button>
            </div>

            {loadingPendingUsers ? (
              <div className="flex justify-center py-8">
                <div className="w-8 h-8 border-4 border-[#0F5C7A]/20 border-t-[#0F5C7A] rounded-full animate-spin"></div>
              </div>
            ) : pendingUsers.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-sm">
                      <th className="pb-3 font-medium">নাম ও ইমেইল</th>
                      <th className="pb-3 font-medium">ফোন নম্বর</th>
                      <th className="pb-3 font-medium text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingUsers.map((pUser) => (
                      <tr key={pUser.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors">
                        <td className="py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-800">{pUser.displayName || "অজানা"}</span>
                            <span className="text-xs text-slate-500">{pUser.email || "ইমেইল নেই"}</span>
                          </div>
                        </td>
                        <td className="py-4">
                          <span className="text-sm text-slate-700">{pUser.phone || "দেওয়া হয়নি"}</span>
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={async () => {
                                try {
                                  await updateDoc(doc(db, "users", pUser.id), { status: "active" });
                                  toast.success("ব্যবহারকারীকে অনুমোদন দেওয়া হয়েছে।");
                                } catch (e) {
                                  console.error("Error approving user:", e);
                                  toast.error("অনুমোদন দিতে ব্যর্থ হয়েছে।");
                                }
                              }}
                              className="px-4 py-2 bg-[#0F5C7A]/10 text-[#0F5C7A] hover:bg-[#0F5C7A]/20 rounded-lg font-medium transition-colors text-sm"
                            >
                              অনুমোদন দিন
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  await updateDoc(doc(db, "users", pUser.id), { status: "rejected" });
                                  toast.success("ব্যবহারকারীকে বাতিল করা হয়েছে।");
                                } catch (e) {
                                  console.error("Error rejecting user:", e);
                                  toast.error("বাতিল করতে ব্যর্থ হয়েছে।");
                                }
                              }}
                              className="px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg font-medium transition-colors text-sm"
                            >
                              বাতিল করুন
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center text-slate-500 py-8">কোনো অপেক্ষমান ব্যবহারকারী নেই।</p>
            )}
          </CollapsibleSettingsCard>

          {/* Support WhatsApp Configuration */}
          <CollapsibleSettingsCard
            id="whatsapp"
            title="সাপোর্ট হোয়াটসঅ্যাপ নম্বর"
            subtitle={`বর্তমান নম্বর: ${whatsappNum || "সেট করা নেই"}`}
            icon={<MessageCircle className="w-5 h-5" />}
            iconClassName="bg-emerald-100 dark:bg-emerald-950/60 text-[#25D366]"
            isOpen={Boolean(openSections["whatsapp"])}
            onToggle={toggleSection}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                অ্যাপের যেকোনো স্থান থেকে ব্যবহারকারীরা এই হোয়াটসঅ্যাপ নম্বরে সরাসরি যোগাযোগ করতে পারবেন
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto shrink-0">
                <input
                  type="text"
                  value={whatsappNum}
                  onChange={(e) => setWhatsappNum(toEnglishNumber(e.target.value))}
                  placeholder="8801911963117"
                  className="input-premium px-4 py-2.5 text-base font-mono w-full sm:w-48"
                />
                <button
                  onClick={handleSaveWhatsApp}
                  disabled={isSavingWhatsApp}
                  className="btn-primary py-2.5 px-5 text-sm font-bold flex items-center justify-center gap-2 w-full sm:w-auto shrink-0"
                >
                  {isSavingWhatsApp ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">লাইভ প্রিভিউ (যেভাবে ব্যবহারকারীরা দেখতে পাবেন)</p>
              <WhatsAppSupportButton variant="card" />
            </div>
          </CollapsibleSettingsCard>

          {/* System Overview Section (Super Admin Only) */}
          <CollapsibleSettingsCard
            id="system-overview"
            title="সিস্টেম ওভারভিউ"
            subtitle="সিস্টেমের সকল নিবন্ধিত প্রতিষ্ঠানের তালিকা"
            icon={<List className="w-5 h-5" />}
            iconClassName="bg-gradient-to-tr from-orange-50 to-amber-50 dark:from-orange-950/60 dark:to-amber-950/60 text-orange-600 dark:text-orange-400"
            badge={
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
                {allOrgs.length}টি প্রতিষ্ঠান
              </span>
            }
            isOpen={Boolean(openSections["system-overview"])}
            onToggle={toggleSection}
          >

            {loadingAllOrgs ? (
              <div className="flex justify-center py-8">
                <div className="w-8 h-8 border-4 border-[#0F5C7A]/20 border-t-[#0F5C7A] rounded-full animate-spin"></div>
              </div>
            ) : allOrgs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-sm">
                      <th className="pb-3 font-medium">প্রতিষ্ঠানের নাম ও আইডি</th>
                      <th className="pb-3 font-medium">তৈরি করেছেন</th>
                      <th className="pb-3 font-medium">তৈরির সময়</th>
                      <th className="pb-3 font-medium text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allOrgs.map((org) => (
                      <tr key={org.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors">
                        <td className="py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-800">{org.name}</span>
                            <span className="text-xs text-slate-400 font-mono">ID: {org.id}</span>
                          </div>
                        </td>
                        <td className="py-4">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-slate-700">{org.creatorName || "অজানা"}</span>
                            <span className="text-xs text-slate-500">{org.creatorEmail || "ইমেইল নেই"}</span>
                          </div>
                        </td>
                        <td className="py-4">
                          <span className="text-xs text-slate-500">
                            {org.createdAt?.toDate ? org.createdAt.toDate().toLocaleDateString('bn-BD') : "N/A"}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <button
                            onClick={async () => {
                              const isBanned = !!org.banned;
                              try {
                                await updateDoc(doc(db, "organizations", org.id), { banned: !isBanned });
                                setAllOrgs(allOrgs.map(o => o.id === org.id ? { ...o, banned: !isBanned } : o));
                                toast.success(isBanned ? "প্রতিষ্ঠানটি আনব্যান করা হয়েছে।" : "প্রতিষ্ঠানটি ব্যান করা হয়েছে।");
                              } catch (e) {
                                console.error("Error toggling ban:", e);
                                toast.error("ব্যর্থ হয়েছে।");
                              }
                            }}
                            className={`p-2 rounded-lg transition-colors inline-flex items-center justify-center ${org.banned ? "text-[#0F5C7A] bg-[#0F5C7A]/10 hover:bg-[#0F5C7A]/20" : "text-rose-600 bg-rose-50 hover:bg-rose-100"}`}
                            title={org.banned ? "আনব্যান করুন" : "ব্যান করুন"}
                          >
                            {org.banned ? <ShieldCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-4 p-4 bg-[#0F5C7A]/10 rounded-xl border border-[#0F5C7A]/20">
                  <p className="text-[#0F5C7A] font-bold">মোট প্রতিষ্ঠান: {allOrgs.length}টি</p>
                </div>
              </div>
            ) : (
              <p className="text-center text-slate-500 py-8">কোনো প্রতিষ্ঠান পাওয়া যায়নি।</p>
            )}
          </CollapsibleSettingsCard>
        </div>
      )}

      {/* Group 5: App About & Support */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          অ্যাপ তথ্য ও সহায়তা
        </p>

        <CollapsibleSettingsCard
          id="about"
          title="অ্যাপ সম্পর্কে (About)"
          subtitle={`হাজিরা খাতা • ভার্সন ${otaCurrentVersion} (${isNativeOtaSupported ? "Android অ্যাপ" : "ওয়েব অ্যাপ"})`}
          icon={<Info className="w-5 h-5" />}
          iconClassName="bg-gradient-to-tr from-[#0F5C7A]/15 to-sky-500/15 text-[#0F5C7A] dark:text-sky-400"
          badge={
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              v{otaCurrentVersion}
            </span>
          }
          isOpen={Boolean(openSections["about"])}
          onToggle={toggleSection}
        >
          <div className="space-y-5">
            {/* Brand Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-br from-[#0F5C7A]/5 via-teal-500/5 to-transparent dark:from-[#0F5C7A]/20 dark:via-teal-950/20 border border-[#0F5C7A]/15 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                <img
                  src="/icon.png"
                  alt="হাজিরা খাতা"
                  className="w-14 h-14 rounded-2xl object-cover shadow-sm border border-white dark:border-slate-700 shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                      হাজিরা খাতা
                    </h4>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0F5C7A]/10 dark:bg-teal-500/20 text-[#0F5C7A] dark:text-teal-300">
                      {isNativeOtaSupported ? "Android APK" : "Web / PWA"}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    শিক্ষা প্রতিষ্ঠান পরিচালনা সহজ করুন
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
                  বর্তমান বিল্ড
                </p>
                <p className="text-sm font-mono font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                  {otaCurrentVersion}
                </p>
              </div>
            </div>

            {/* Key Capabilities */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 mt-0.5 shrink-0" />
                <span className="text-slate-700 dark:text-slate-300">দৈনিক হাজিরা খাতা, অনুপস্থিতি ও ছুটি ব্যবস্থাপনা</span>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 mt-0.5 shrink-0" />
                <span className="text-slate-700 dark:text-slate-300">পরীক্ষা, ফলাফল, মার্কশিট ও সনদপত্র তৈরি</span>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 mt-0.5 shrink-0" />
                <span className="text-slate-700 dark:text-slate-300">ফি সেটআপ, আদায়, রিসিট ও আর্থিক রিপোর্ট</span>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 mt-0.5 shrink-0" />
                <span className="text-slate-700 dark:text-slate-300">নিরাপদ JSON ব্যাকআপ এবং Android OTA আপডেট</span>
              </div>
            </div>

            {/* Support & Links */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <WhatsAppSupportButton variant="badge" label="হোয়াটসঅ্যাপ সাপোর্ট" />
                <a
                  href="mailto:shibbir.ahma.2025@gmail.com?subject=হাজিরা খাতা সাপোর্ট"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>ইমেইল</span>
                </a>
                <Link
                  to="/help"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>ব্যবহার নির্দেশিকা</span>
                </Link>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                &copy; {new Date().getFullYear()} হাজিরা খাতা • সর্বস্বত্ব সংরক্ষিত
              </p>
            </div>
          </div>
        </CollapsibleSettingsCard>
      </div>

      {/* Group 6: Security & Danger Zone */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wider text-rose-500/80 dark:text-rose-400/80">
          নিরাপত্তা ও ঝুঁকিপূর্ণ এলাকা
        </p>

        <CollapsibleSettingsCard
          id="danger"
          title="ঝুঁকিপূর্ণ এলাকা"
          subtitle="সাইন আউট, স্টুডেন্ট আইডি কাউন্টার রিসেট এবং অ্যাকাউন্ট মুছে ফেলা"
          icon={<Trash2 className="w-5 h-5" />}
          iconClassName="bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
          isOpen={Boolean(openSections["danger"])}
          onToggle={toggleSection}
          danger
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-100 dark:border-rose-900/40 gap-4">
            <div>
              <h4 className="font-semibold text-rose-900 dark:text-rose-200 text-base sm:text-lg">সাইন আউট</h4>
              <p className="text-sm text-rose-700/80 dark:text-rose-300/70 mt-1">
                এই ডিভাইস থেকে আপনার অ্যাকাউন্ট থেকে সাইন আউট করুন
              </p>
            </div>
            <button
              onClick={logout}
              className="flex items-center px-6 py-3 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 transition-all shadow-sm hover:shadow-md font-medium w-full sm:w-auto justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4 mr-2" />
              সাইন আউট
            </button>
          </div>
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-100 dark:border-rose-900/40 gap-4 mt-4">
            <div>
              <h4 className="font-semibold text-rose-900 dark:text-rose-200 text-base sm:text-lg">স্টুডেন্ট আইডি রিসেট</h4>
              <p className="text-sm text-rose-700/80 dark:text-rose-300/70 mt-1">
                সাবধান! এটি স্টুডেন্ট আইডি কাউন্টার ০ থেকে শুরু করবে। শুধুমাত্র সমস্ত ছাত্র মুছে ফেলার পর এটি ব্যবহার করুন।
              </p>
            </div>
            <button
              onClick={handleResetIdCounter}
              disabled={isResettingId || role !== "admin"}
              className="flex items-center px-6 py-3 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 transition-all shadow-sm hover:shadow-md font-medium w-full sm:w-auto justify-center disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {isResettingId ? "রিসেট হচ্ছে..." : "আইডি রিসেট করুন"}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl border border-rose-100 dark:border-rose-900/40 gap-4 mt-4">
            <div>
              <h4 className="font-semibold text-rose-900 dark:text-rose-200 text-base sm:text-lg">অ্যাকাউন্ট মুছে ফেলুন</h4>
              <p className="text-sm text-rose-700/80 dark:text-rose-300/70 mt-1">
                সাবধান! আপনার অ্যাকাউন্ট এবং সমস্ত তথ্য চিরতরে মুছে ফেলা হবে।
              </p>
            </div>
            {showDeleteConfirm ? (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                  className="bg-rose-500 hover:bg-rose-600 text-white shadow-md hover:shadow-lg transition-all duration-300 flex items-center px-4 py-3 rounded-xl font-bold text-sm w-full sm:w-auto justify-center"
                >
                  <X className="w-4 h-4 mr-2" />
                  বাতিল
                </button>
                <button
                  onClick={executeDeleteAccount}
                  disabled={isDeleting}
                  className="px-4 py-3 text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors text-sm font-medium flex items-center justify-center w-full sm:w-auto disabled:opacity-70"
                >
                  {isDeleting ? "মুছে ফেলা হচ্ছে..." : "হ্যাঁ, মুছে ফেলুন"}
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center px-6 py-3 bg-rose-600 border border-rose-700 text-white rounded-xl hover:bg-rose-700 transition-all shadow-sm hover:shadow-md font-medium w-full sm:w-auto justify-center"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                অ্যাকাউন্ট মুছে ফেলুন
              </button>
            )}
          </div>
        </CollapsibleSettingsCard>
      </div>
    </div>
  );
};

export default Settings;

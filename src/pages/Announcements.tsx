import React, { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "../hooks/useAuth";
import { useAnnouncements } from "../hooks/useAnnouncements";
import { Plus, Trash2, Edit2, Save, X, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import ConfirmationDialog from "../components/ConfirmationDialog";

const ANNOUNCEMENT_API_URL = `${
  import.meta.env.VITE_API_BASE_URL ||
  (Capacitor.isNativePlatform() ? "https://hajirakhata.vercel.app" : "")
}/api/send-announcement`;

const Announcements: React.FC = () => {
  const { orgId, user, pushNotificationsAllowed } = useAuth();
  const { announcements, addAnnouncement, updateAnnouncement, deleteAnnouncement } = useAnnouncements(orgId);
  const [newMessage, setNewMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMessage, setEditMessage] = useState("");
  const [announcementToDelete, setAnnouncementToDelete] = useState<string | null>(null);

  const handleAdd = async () => {
    const trimmedMessage = newMessage.trim();
    if (!trimmedMessage) return;
    try {
      const senderName = user?.displayName || "Admin";
      await addAnnouncement(trimmedMessage, senderName);

      if (orgId && user && pushNotificationsAllowed) {
        void (async () => {
          try {
            const idToken = await user.getIdToken();
            await fetch(ANNOUNCEMENT_API_URL, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                orgId,
                title: "নতুন ঘোষণা",
                body: trimmedMessage,
                senderName,
              }),
            });
          } catch (pushErr) {
            console.warn("Could not trigger announcement push notification:", pushErr);
          }
        })();
      }

      setNewMessage("");
      toast.success("বার্তা যোগ করা হয়েছে");
    } catch (error) {
      toast.error("বার্তা যোগ করতে ব্যর্থ হয়েছে");
    }
  };

  const handleUpdate = async (id: string) => {
    if (!editMessage.trim()) return;
    try {
      await updateAnnouncement(id, { message: editMessage });
      setEditingId(null);
      setEditMessage("");
      toast.success("বার্তা আপডেট করা হয়েছে");
    } catch (error) {
      toast.error("বার্তা আপডেট করতে ব্যর্থ হয়েছে");
    }
  };

  const handleToggleVisibility = async (id: string, currentIsHidden: boolean | undefined) => {
    try {
      await updateAnnouncement(id, { isHidden: !currentIsHidden });
      toast.success(currentIsHidden ? "বার্তা গ্লোবালি দেখানো হয়েছে" : "বার্তা গ্লোবালি আড়াল করা হয়েছে");
    } catch (error) {
      toast.error("অবস্থা পরিবর্তন করতে ব্যর্থ হয়েছে");
    }
  };

  const handleDelete = async (id: string) => {
    setAnnouncementToDelete(id);
  };

  const confirmDelete = async () => {
    if (!announcementToDelete) return;
    try {
      await deleteAnnouncement(announcementToDelete);
      toast.success("বার্তা মুছে ফেলা হয়েছে");
    } catch (error) {
      console.error("Error deleting announcement:", error);
      toast.error("বার্তা মুছতে ব্যর্থ হয়েছে");
    } finally {
      setAnnouncementToDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      

      <div className="card-premium p-5 sm:p-6 rounded-[20px]">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4">নতুন বার্তা যোগ করুন</h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="বার্তা লিখুন..."
            className="flex-grow min-w-0 p-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
          />
          <button
            onClick={handleAdd}
            className="bg-[#0F5C7A] hover:bg-[#0C4B65] text-white px-6 py-3 rounded-xl flex items-center justify-center gap-2 shrink-0 transition-colors"
          >
            <Plus className="w-5 h-5" /> যোগ করুন
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {announcements.map((ann) => (
          <div key={ann.id} className={`card-premium p-5 sm:p-6 rounded-[20px] flex justify-between items-center gap-4 ${ann.isHidden ? "opacity-60" : ""}`}>
            {editingId === ann.id ? (
              <div className="flex-grow flex items-center gap-2 min-w-0">
                <input
                  type="text"
                  value={editMessage}
                  onChange={(e) => setEditMessage(e.target.value)}
                  className="flex-grow min-w-0 p-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                />
                <button onClick={() => handleUpdate(ann.id)} className="text-green-600 dark:text-emerald-400 shrink-0"><Save /></button>
                <button onClick={() => setEditingId(null)} className="text-red-600 dark:text-rose-400 shrink-0"><X /></button>
              </div>
            ) : (
              <>
                <p className="text-slate-800 dark:text-slate-100 flex-grow min-w-0 break-words">
                  {ann.message}
                  {ann.isHidden && <span className="ml-2 text-xs bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded-full">লুকানো</span>}
                </p>
                <div className="flex gap-3 sm:gap-4 shrink-0">
                  <button onClick={() => handleToggleVisibility(ann.id, ann.isHidden)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" title={ann.isHidden ? "দেখানো করুন" : "লুকান"}>
                    {ann.isHidden ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                  <button onClick={() => { setEditingId(ann.id); setEditMessage(ann.message); }} className="text-blue-600 dark:text-sky-400"><Edit2 className="w-5 h-5" /></button>
                  <button onClick={() => handleDelete(ann.id)} className="text-red-600 dark:text-rose-400"><Trash2 className="w-5 h-5" /></button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <ConfirmationDialog
        isOpen={!!announcementToDelete}
        onClose={() => setAnnouncementToDelete(null)}
        onConfirm={confirmDelete}
        title="বার্তা মুছে ফেলুন"
        message="আপনি কি নিশ্চিত যে আপনি এই বার্তাটি মুছে ফেলতে চান? এই কাজটি অপরিবর্তনীয়।"
      />
    </div>
  );
};

export default Announcements;

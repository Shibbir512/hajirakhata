import React from "react";
import { useAnnouncements } from "../hooks/useAnnouncements";
import { Megaphone } from "lucide-react";

interface AnnouncementBannerProps {
  orgId: string | null;
}

export const AnnouncementBanner: React.FC<AnnouncementBannerProps> = ({ orgId }) => {
  const { announcements, loading } = useAnnouncements(orgId);

  const visibleAnnouncements = announcements.filter(a => {
    if (a.isHidden) return false;
    
    if (a.createdAt) {
      const createdDate = typeof a.createdAt === 'object' && 'toDate' in (a.createdAt as any) && typeof (a.createdAt as any).toDate === 'function'
        ? (a.createdAt as any).toDate() 
        : new Date(a.createdAt as any);
        
      const now = new Date();
      const diffInMs = now.getTime() - createdDate.getTime();
      const diffInHours = diffInMs / (1000 * 60 * 60);
      
      if (diffInHours > 24) return false;
    }
    
    return true;
  });

  if (loading || visibleAnnouncements.length === 0) return null;

  const latestAnnouncement = visibleAnnouncements[0];

  return (
    <div className="mb-6 rounded-[16px] overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)] bg-gradient-to-b from-[#E6F4F1] to-[#FFFFFF] dark:from-[#0F2A33] dark:to-[#111C2E] border border-[#E6F4F1] dark:border-teal-800/60">
      <div className="p-[18px] flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-[#0F766E] dark:!text-teal-300 text-xl flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-[#D1FAE5] dark:bg-teal-500/20 border border-transparent dark:border-teal-500/30 flex items-center justify-center flex-shrink-0">
              <Megaphone className="w-5 h-5 text-[#0F766E] dark:text-teal-300" strokeWidth={2} />
            </div>
            ঘোষণা
          </h1>
          <p className="text-[#1F2937] dark:text-slate-100 text-base font-bold leading-relaxed mb-3 break-words">
            {latestAnnouncement.message}
          </p>
          <p className="text-[#6B7280] dark:text-slate-400 text-sm">
            {latestAnnouncement.creatorName} - {latestAnnouncement.createdAt ? (typeof latestAnnouncement.createdAt === 'object' && 'toDate' in (latestAnnouncement.createdAt as any) && typeof (latestAnnouncement.createdAt as any).toDate === 'function' ? (latestAnnouncement.createdAt as any).toDate().toLocaleDateString('bn-BD') : new Date(latestAnnouncement.createdAt as any).toLocaleDateString('bn-BD')) : ''}
          </p>
        </div>
      </div>
    </div>
  );
};

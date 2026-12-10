import React, { useEffect } from "react";
import { ArrowLeft, Bell, Sun, Moon } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useLocation, useNavigate } from "react-router-dom";
import { PWAInstallButton } from "./PWAInstallButton";
import { useTheme } from "../context/ThemeContext";
import { getRouteMeta, performSmartBack, runTopBackHandler } from "../utils/navigation";

const MosqueIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 4.5a2.5 2.5 0 0 0-1.5-2.3 2.5 2.5 0 0 1 2.5 2.3h-1Zm0 1.5A5.5 5.5 0 0 0 6.5 11.5v4.5H5v-2a1 1 0 1 0-2 0v6a1 1 0 1 0 2 0v-2h3v4h2v-3a2 2 0 1 1 4 0v3h2v-4h3v2a1 1 0 1 0 2 0v-6a1 1 0 1 0-2 0v2h-1.5v-4.5A5.5 5.5 0 0 0 12 6Z" />
  </svg>
);

interface HeaderProps {
  onMenuClick: () => void;
  onTogglePresentationMode?: () => void;
  onBack?: () => void;
}

const Header: React.FC<HeaderProps> = ({ onBack }) => {
  const { orgName } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const routeMeta = getRouteMeta(location.pathname);
  const showBackButton = !routeMeta.isRoot;
  const displayOrgName =
    orgName || (location.pathname === "/super-admin" ? "সুপার অ্যাডমিন" : "দারুল উলুম দত্তপাড়া");

  const handleBackClick = () => {
    if (runTopBackHandler()) {
      return;
    }
    if (onBack) {
      onBack();
      return;
    }
    performSmartBack(navigate, location.pathname);
  };

  // Support Alt + LeftArrow keyboard shortcut on desktop web
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key === "ArrowLeft") {
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable);
        if (isTyping) return;

        e.preventDefault();
        if (runTopBackHandler()) return;
        if (!routeMeta.isRoot) {
          performSmartBack(navigate, location.pathname);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [location.pathname, navigate, routeMeta.isRoot]);

  const showParentBreadcrumb =
    showBackButton && routeMeta.parentPath !== "/" && Boolean(routeMeta.parentLabel);

  return (
    <header
      className="sticky top-0 left-0 right-0 flex items-center justify-between px-4 z-[90] shrink-0 bg-[#0F5C7A] dark:bg-[#0A3D52] shadow-sm transition-colors duration-200 print:hidden"
      style={{
        paddingTop: "max(env(safe-area-inset-top), 12px)",
        paddingBottom: "12px",
      }}
    >
      <div className="flex items-center gap-2.5 sm:gap-3 relative z-10 w-full min-w-0">
        {/* Left Affordance: Smart Back Button on subpages, Mosque Icon on Home */}
        {showBackButton ? (
          <button
            type="button"
            onClick={handleBackClick}
            aria-label="পিছনে যান"
            title="পিছনে যান (Alt + ←)"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:h-10 sm:px-3 -ml-1.5 sm:ml-0 rounded-xl bg-white/12 hover:bg-white/22 active:scale-95 transition-all flex items-center justify-center gap-1.5 text-white shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <ArrowLeft className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
            <span className="hidden sm:inline text-[13.5px] font-semibold whitespace-nowrap">
              পিছনে
            </span>
          </button>
        ) : (
          <div className="flex items-center justify-center shrink-0 w-9 h-9 rounded-xl bg-white/10">
            <MosqueIcon className="w-6 h-6 text-white" />
          </div>
        )}

        {/* Title & Context Subtitle */}
        <div className="flex flex-col justify-center flex-1 min-w-0">
          {showBackButton ? (
            <>
              <h1 className="text-[17px] sm:text-[18px] font-bold text-white leading-tight truncate">
                {routeMeta.title}
              </h1>
              <div className="flex items-center gap-1.5 text-[12px] sm:text-[12.5px] font-medium text-white/75 mt-0.5 min-w-0">
                {showParentBreadcrumb && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(routeMeta.parentPath)}
                      className="hover:text-white hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {routeMeta.parentLabel}
                    </button>
                    <span aria-hidden="true" className="text-white/45 shrink-0">
                      /
                    </span>
                  </>
                )}
                <span className="truncate">{displayOrgName}</span>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-[17px] sm:text-[18px] font-bold text-white leading-tight truncate">
                {displayOrgName}
              </h1>
              <p className="text-[12.5px] font-medium text-white/80 mt-0.5 truncate">
                {routeMeta.title}
              </p>
            </>
          )}
        </div>

        {/* Header Actions: Theme Toggle, Install & Notification */}
        <div className="shrink-0 ml-2 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === "dark" ? "লাইট মোডে পরিবর্তন করুন" : "ডার্ক মোডে পরিবর্তন করুন"}
            title={resolvedTheme === "dark" ? "লাইট মোড" : "ডার্ক মোড"}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-white cursor-pointer"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="w-[18px] h-[18px] text-amber-300 transition-transform duration-200 rotate-0" />
            ) : (
              <Moon className="w-[18px] h-[18px] text-teal-100 transition-transform duration-200" />
            )}
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => navigate("/announcements")}
            aria-label="ঘোষণা ও বিজ্ঞপ্তি"
            title="ঘোষণা ও নোটিশ"
            className="relative w-9 h-9 rounded-full hover:bg-white/10 active:scale-95 transition-colors flex items-center justify-center cursor-pointer"
          >
            <Bell className="w-[18px] h-[18px] text-white" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;


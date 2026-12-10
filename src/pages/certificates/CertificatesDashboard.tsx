import React, { useState, useMemo, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Award,
  FileCheck2,
  FileOutput,
  ScrollText,
  Trophy,
  History,
  Settings2,
  ArrowRight,
  Eye,
  FilePlus2,
  Search,
  Globe,
  Plus,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useCertificates } from "../../hooks/useCertificates";
import { CertificateRecord, CertificateType } from "../../types";
import {
  CERTIFICATE_LANGUAGE_OPTIONS,
  CERTIFICATE_TYPE_META,
  getCertificateLanguageLabel,
} from "../../utils/certificateTemplates";
import { toBengaliDate, toBengaliNumber } from "../../utils/dateFormatter";
import { CertificatePreviewModal } from "../../components/certificates/CertificatePreviewModal";
import { PadSettingsModal } from "../../components/certificates/PadSettingsModal";
import { registerBackHandler } from "../../utils/navigation";
import clsx from "clsx";

const TYPE_ICONS: Record<CertificateType, React.ElementType> = {
  testimonial: Award,
  bonafide: FileCheck2,
  transfer: FileOutput,
  merit: Trophy,
};

const CARD_THEMES: Record<
  CertificateType,
  {
    topBar: string;
    iconBox: string;
    kpiIcon: string;
    hoverBorder: string;
    primaryBtn: string;
    secondaryBtnHover: string;
    countActive: string;
  }
> = {
  testimonial: {
    topBar: "from-emerald-400 via-emerald-500 to-teal-500",
    iconBox:
      "bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-500/15 dark:to-teal-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-500/25",
    kpiIcon:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    hoverBorder:
      "hover:border-emerald-400/70 dark:hover:border-emerald-500/50",
    primaryBtn:
      "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm shadow-emerald-600/20",
    secondaryBtnHover:
      "hover:border-emerald-500/60 hover:bg-emerald-50/80 hover:text-emerald-700 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300",
    countActive: "text-emerald-600 dark:text-emerald-400",
  },
  bonafide: {
    topBar: "from-sky-400 via-sky-500 to-cyan-500",
    iconBox:
      "bg-gradient-to-br from-sky-50 to-cyan-50 dark:from-sky-500/15 dark:to-cyan-500/10 text-sky-600 dark:text-sky-400 border-sky-200/80 dark:border-sky-500/25",
    kpiIcon: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    hoverBorder: "hover:border-sky-400/70 dark:hover:border-sky-500/50",
    primaryBtn:
      "bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white shadow-sm shadow-sky-600/20",
    secondaryBtnHover:
      "hover:border-sky-500/60 hover:bg-sky-50/80 hover:text-sky-700 dark:hover:bg-sky-500/15 dark:hover:text-sky-300",
    countActive: "text-sky-600 dark:text-sky-400",
  },
  transfer: {
    topBar: "from-amber-400 via-amber-500 to-orange-500",
    iconBox:
      "bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/15 dark:to-orange-500/10 text-amber-600 dark:text-amber-400 border-amber-200/80 dark:border-amber-500/25",
    kpiIcon: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    hoverBorder: "hover:border-amber-400/70 dark:hover:border-amber-500/50",
    primaryBtn:
      "bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-sm shadow-amber-600/20",
    secondaryBtnHover:
      "hover:border-amber-500/60 hover:bg-amber-50/80 hover:text-amber-700 dark:hover:bg-amber-500/15 dark:hover:text-amber-300",
    countActive: "text-amber-600 dark:text-amber-400",
  },
  merit: {
    topBar: "from-violet-400 via-purple-500 to-indigo-500",
    iconBox:
      "bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-500/15 dark:to-indigo-500/10 text-violet-600 dark:text-violet-400 border-violet-200/80 dark:border-violet-500/25",
    kpiIcon: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    hoverBorder: "hover:border-violet-400/70 dark:hover:border-violet-500/50",
    primaryBtn:
      "bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white shadow-sm shadow-violet-600/20",
    secondaryBtnHover:
      "hover:border-violet-500/60 hover:bg-violet-50/80 hover:text-violet-700 dark:hover:bg-violet-500/15 dark:hover:text-violet-300",
    countActive: "text-violet-600 dark:text-violet-400",
  },
};

const CertificatesDashboard: React.FC = () => {
  const { user, orgId, orgName, role } = useAuth();
  const navigate = useNavigate();
  const {
    certificates,
    padSettings,
    loading,
    savePadSettings,
  } = useCertificates(orgId, user);

  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [isPadModalOpen, setIsPadModalOpen] = useState(false);

  // Close open modals first on hardware/header back
  useEffect(() => {
    if (!previewCert && !isPadModalOpen) return;
    return registerBackHandler(() => {
      if (previewCert) {
        setPreviewCert(null);
        return true;
      }
      if (isPadModalOpen) {
        setIsPadModalOpen(false);
        return true;
      }
      return false;
    });
  }, [previewCert, isPadModalOpen]);

  const stats = useMemo(() => {
    const counts: Record<CertificateType, number> = {
      testimonial: 0,
      bonafide: 0,
      transfer: 0,
      merit: 0,
    };
    certificates.forEach((c) => {
      if (counts[c.certificateType] !== undefined) {
        counts[c.certificateType]++;
      }
    });
    return counts;
  }, [certificates]);

  const recentCertificates = useMemo(() => certificates.slice(0, 6), [certificates]);

  const certificateTypes: CertificateType[] = [
    "testimonial",
    "bonafide",
    "transfer",
    "merit",
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-7">
      {/* Header & Single-Row Action Controls */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200/80 dark:border-slate-800"
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0F5C7A] to-[#14B8A6] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#0F5C7A]/20">
            <ScrollText className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
              সনদপত্র ব্যবস্থাপনা
            </h1>
            <p className="text-[13.5px] sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              প্রশংসা পত্র, প্রত্যয়ন পত্র, ছাড়পত্র ও কৃতিত্ব পত্র — বাংলা, ইংরেজি ও আরবি ভাষায়
            </p>
          </div>
        </div>

        {/* Clean Action Bar (No awkward 2-row wrap on desktop) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => setIsPadModalOpen(true)}
              className="h-11 px-4 rounded-xl text-[13.5px] font-semibold bg-white dark:bg-[#111C2E] border border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0F5C7A]/50 hover:text-[#0F5C7A] dark:hover:border-teal-500/50 dark:hover:text-teal-300 hover:bg-slate-50/80 dark:hover:bg-slate-800/70 flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings2 className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 shrink-0" />
              <span>প্যাড সেটিংস</span>
            </button>
          )}
          <Link
            to="/certificates/history"
            className="h-11 px-4 rounded-xl text-[13.5px] font-semibold bg-white dark:bg-[#111C2E] border border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0F5C7A]/50 hover:text-[#0F5C7A] dark:hover:border-teal-500/50 dark:hover:text-teal-300 hover:bg-slate-50/80 dark:hover:bg-slate-800/70 flex items-center justify-center gap-2 transition-all shadow-2xs active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <History className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 shrink-0" />
            <span>ইস্যু ইতিহাস</span>
            <span className="text-slate-400 dark:text-slate-500 font-bold tabular-nums">
              · {toBengaliNumber(certificates.length)}
            </span>
          </Link>
          <Link
            to="/certificates/create/testimonial"
            className="h-11 px-5 rounded-xl text-[13.5px] font-bold bg-gradient-to-r from-[#0F5C7A] via-[#0E6B84] to-[#14B8A6] hover:brightness-105 text-white flex items-center justify-center gap-2 transition-all shadow-md shadow-[#0F5C7A]/25 active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4 shrink-0" />
            <span>নতুন সনদ তৈরি</span>
          </Link>
        </div>
      </motion.div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Anchor Total KPI Card */}
        <motion.button
          type="button"
          onClick={() => navigate("/certificates/history")}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="col-span-2 lg:col-span-1 text-left relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#0F5C7A] via-[#0D526E] to-[#0A3D52] text-white shadow-md shadow-[#0F5C7A]/20 hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer group"
        >
          <div className="absolute -right-5 -bottom-5 w-24 h-24 rounded-full bg-teal-400/15 blur-xl pointer-events-none" />
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[12.5px] font-semibold text-teal-100/90">
              মোট ইস্যুকৃত সনদ
            </span>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ScrollText className="w-4 h-4 text-teal-200" />
            </div>
          </div>
          <p className="text-3xl font-extrabold tracking-tight tabular-nums leading-none">
            {toBengaliNumber(certificates.length)}
            <span className="text-sm font-semibold text-teal-100/80 ml-1.5">টি</span>
          </p>
          <p className="text-[11.5px] text-teal-100/75 mt-2 flex items-center gap-1 group-hover:text-white transition-colors">
            <span>সব ইতিহাস দেখুন</span>
            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </p>
        </motion.button>

        {/* Per-Type KPI Cards */}
        {certificateTypes.map((type, index) => {
          const meta = CERTIFICATE_TYPE_META[type];
          const Icon = TYPE_ICONS[type];
          const theme = CARD_THEMES[type];
          const count = stats[type];

          return (
            <motion.button
              key={type}
              type="button"
              onClick={() => navigate(`/certificates/history?type=${type}`)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.35,
                delay: 0.04 * (index + 1),
                ease: [0.16, 1, 0.3, 1],
              }}
              className={clsx(
                "text-left bg-white dark:bg-[#111C2E] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:shadow-[0_8px_22px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_8px_24px_rgba(0,0,0,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer group",
                theme.hoverBorder
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {meta.titleBn}
                </span>
                <div
                  className={clsx(
                    "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105",
                    theme.kpiIcon
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p
                className={clsx(
                  "text-2xl sm:text-[26px] font-extrabold tabular-nums leading-none",
                  count > 0
                    ? theme.countActive
                    : "text-slate-800 dark:text-slate-100"
                )}
              >
                {toBengaliNumber(count)}
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">
                  টি
                </span>
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 truncate">
                {meta.titleEn}
              </p>
            </motion.button>
          );
        })}
      </div>

      {/* 4 Certificate Type Action Cards */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-4">
          <h2 className="text-lg sm:text-[19px] font-extrabold text-slate-900 dark:text-white tracking-tight">
            সনদপত্রের ধরন নির্বাচন করুন
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#0F5C7A] dark:text-teal-400 shrink-0" />
            <span>যেকোনো ভাষায় ক্লিক করে সরাসরি নতুন সনদ তৈরি করুন</span>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {certificateTypes.map((type, idx) => {
            const meta = CERTIFICATE_TYPE_META[type];
            const Icon = TYPE_ICONS[type];
            const theme = CARD_THEMES[type];
            const count = stats[type];

            return (
              <motion.div
                key={type}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.36,
                  delay: 0.05 * idx,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={clsx(
                  "relative overflow-hidden bg-white dark:bg-[#111C2E] border border-slate-200/85 dark:border-slate-800 rounded-[22px] shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.25)] hover:shadow-[0_12px_30px_rgba(15,23,42,0.09)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 flex flex-col justify-between transition-all duration-200 group",
                  theme.hoverBorder
                )}
              >
                {/* Minimal Top Signature Hairline */}
                <div
                  className={clsx("h-[3px] w-full bg-gradient-to-r", theme.topBar)}
                />

                {/* Card Body */}
                <div className="p-5 sm:p-6 flex-1">
                  <div className="flex items-start justify-between gap-4 mb-3.5">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={clsx(
                          "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-2xs transition-transform duration-200 group-hover:scale-105",
                          theme.iconBox
                        )}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[18px] sm:text-[19px] font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                          {meta.titleBn}
                        </h3>
                        <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {meta.titleEn}
                          <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                            ·
                          </span>
                          <span dir="rtl">{meta.titleAr}</span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={clsx(
                          "text-sm font-extrabold tabular-nums block leading-tight",
                          count > 0
                            ? theme.countActive
                            : "text-slate-400 dark:text-slate-500"
                        )}
                      >
                        {toBengaliNumber(count)} টি
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        ইস্যুকৃত
                      </span>
                    </div>
                  </div>

                  <p className="text-[13.5px] sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {meta.shortDesc}
                  </p>
                </div>

                {/* High-Visibility Action Footer */}
                <div className="px-5 sm:px-6 py-3.5 bg-slate-50/75 dark:bg-slate-900/45 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    to={`/certificates/history?type=${type}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 hover:border-[#0F5C7A]/50 hover:text-[#0F5C7A] dark:hover:text-teal-300 transition-all shadow-2xs whitespace-nowrap shrink-0"
                  >
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span>পূর্বের তালিকা</span>
                  </Link>

                  <div className="flex items-center gap-2 flex-wrap">
                    {CERTIFICATE_LANGUAGE_OPTIONS.map((langOpt) => {
                      const isPrimary = langOpt.id === "bn";
                      return (
                        <button
                          key={langOpt.id}
                          type="button"
                          onClick={() =>
                            navigate(
                              `/certificates/create/${type}${
                                langOpt.id !== "bn" ? `?lang=${langOpt.id}` : ""
                              }`
                            )
                          }
                          title={`${meta.titleBn} (${langOpt.nativeLabel}) তৈরি করুন`}
                          className={clsx(
                            "min-h-[38px] px-3.5 py-2 rounded-xl text-[12.5px] font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0",
                            isPrimary
                              ? theme.primaryBtn
                              : clsx(
                                  "bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 shadow-2xs",
                                  theme.secondaryBtnHover
                                )
                          )}
                        >
                          {isPrimary && <Plus className="w-3.5 h-3.5 shrink-0" />}
                          <span>{langOpt.nativeLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Recent Issued Certificates */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white dark:bg-[#111C2E] border border-slate-200/85 dark:border-slate-800 rounded-[22px] shadow-[0_4px_18px_rgba(15,23,42,0.04)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.25)] overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/35">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
              সাম্প্রতিক ইস্যুকৃত সনদপত্র
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              সর্বশেষ তৈরি ও সংরক্ষিত সনদসমূহ
            </p>
          </div>
          {certificates.length > 0 && (
            <Link
              to="/certificates/history"
              className="px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold text-[#0F5C7A] dark:text-teal-300 bg-[#0F5C7A]/8 dark:bg-teal-500/15 hover:bg-[#0F5C7A] hover:text-white dark:hover:bg-teal-600 dark:hover:text-white inline-flex items-center gap-1.5 transition-all shrink-0 whitespace-nowrap"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : recentCertificates.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
              এখনও কোনো সনদপত্র ইস্যু করা হয়নি
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-5 max-w-md mx-auto leading-relaxed">
              উপরের যেকোনো সনদের ধরন ও ভাষা নির্বাচন করে শিক্ষার্থীর তথ্যসহ সরাসরি প্রিন্ট ও PDF ডাউনলোড করুন।
            </p>
            <button
              type="button"
              onClick={() => navigate("/certificates/create/testimonial")}
              className="h-11 px-5 rounded-xl text-sm font-bold bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] hover:brightness-105 text-white inline-flex items-center gap-2 transition-all shadow-md shadow-[#0F5C7A]/20 active:scale-[0.98] cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>প্রথম সনদ তৈরি করুন</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentCertificates.map((cert) => {
              const meta = CERTIFICATE_TYPE_META[cert.certificateType];
              const Icon = TYPE_ICONS[cert.certificateType];
              const theme = CARD_THEMES[cert.certificateType];
              return (
                <div
                  key={cert.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={clsx(
                        "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border",
                        theme.iconBox
                      )}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white text-[14.5px] sm:text-[15.5px] truncate">
                        {cert.studentName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {meta.titleBn}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span>{getCertificateLanguageLabel(cert.language)}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span>
                          {cert.className} (রোল: {toBengaliNumber(cert.roll)})
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span>স্মারক: {cert.memoNumber}</span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span>{toBengaliDate(cert.issueDate)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(cert)}
                      className="h-9 px-4 rounded-xl text-xs font-bold bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 border border-[#0F5C7A]/20 dark:border-teal-500/25 hover:bg-[#0F5C7A] hover:text-white dark:hover:bg-teal-600 dark:hover:text-white hover:border-transparent transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>দেখুন ও প্রিন্ট</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* Modals */}
      <CertificatePreviewModal
        certificate={previewCert}
        orgName={orgName || ""}
        onClose={() => setPreviewCert(null)}
        onEdit={(cert) => {
          setPreviewCert(null);
          navigate(`/certificates/create/${cert.certificateType}?editId=${cert.id}`);
        }}
      />

      <PadSettingsModal
        isOpen={isPadModalOpen}
        initialSettings={padSettings}
        orgName={orgName || ""}
        onClose={() => setIsPadModalOpen(false)}
        onSave={savePadSettings}
      />
    </div>
  );
};

export default CertificatesDashboard;


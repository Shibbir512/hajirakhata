import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Save, Building2, Loader2, Languages } from "lucide-react";
import clsx from "clsx";
import { CertificateLanguage, CertificatePadSettings } from "../../types";
import { HEAD_DESIGNATION_OPTIONS } from "../../utils/signatureDesignations";
import { CERTIFICATE_LANGUAGE_OPTIONS } from "../../utils/certificateTemplates";

interface PadSettingsModalProps {
  isOpen: boolean;
  initialSettings: CertificatePadSettings;
  orgName: string;
  onClose: () => void;
  onSave: (settings: CertificatePadSettings) => Promise<boolean>;
}

const PRINCIPAL_PRESETS_EN = [
  "Muhtamim",
  "Principal",
  "Head Teacher",
  "Superintendent",
];

const PRINCIPAL_PRESETS_AR = [
  "المهتمم",
  "المدير",
  "ناظم التعليمات",
  "شيخ الحديث",
];

export const PadSettingsModal: React.FC<PadSettingsModalProps> = ({
  isOpen,
  initialSettings,
  orgName,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<CertificatePadSettings>({});
  const [activeLang, setActiveLang] = useState<CertificateLanguage>("bn");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveLang("bn");
      setForm({
        orgNameBn: initialSettings.orgNameBn || orgName || "",
        orgNameEn: initialSettings.orgNameEn || "",
        orgNameAr: initialSettings.orgNameAr || "",
        address: initialSettings.address || "",
        addressEn: initialSettings.addressEn || "",
        addressAr: initialSettings.addressAr || "",
        phone: initialSettings.phone || "",
        email: initialSettings.email || "",
        established: initialSettings.established || "",
        eiinOrCode: initialSettings.eiinOrCode || "",
        logoUrl: initialSettings.logoUrl || "/icon.png",
        principalTitle: initialSettings.principalTitle || "মুহতামিম / অধ্যক্ষ",
        principalTitleEn: initialSettings.principalTitleEn || "",
        principalTitleAr: initialSettings.principalTitleAr || "",
        principalName: initialSettings.principalName || "",
        principalNameEn: initialSettings.principalNameEn || "",
        principalNameAr: initialSettings.principalNameAr || "",
        showBismillah: initialSettings.showBismillah ?? true,
        showWatermark: initialSettings.showWatermark ?? true,
        showQrCode: initialSettings.showQrCode ?? true,
      });
    }
  }, [isOpen, initialSettings, orgName]);

  if (!isOpen || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await onSave(form);
    setSaving(false);
    if (ok) onClose();
  };

  const isAr = activeLang === "ar";
  const isEn = activeLang === "en";

  const orgNameValue = isEn
    ? form.orgNameEn || ""
    : isAr
    ? form.orgNameAr || ""
    : form.orgNameBn || "";

  const addressValue = isEn
    ? form.addressEn || ""
    : isAr
    ? form.addressAr || ""
    : form.address || "";

  const principalTitleValue = isEn
    ? form.principalTitleEn || ""
    : isAr
    ? form.principalTitleAr || ""
    : form.principalTitle || "";

  const principalNameValue = isEn
    ? form.principalNameEn || ""
    : isAr
    ? form.principalNameAr || ""
    : form.principalName || "";

  const updateLocalizedField = (
    field: "orgName" | "address" | "principalTitle" | "principalName",
    value: string
  ) => {
    if (field === "orgName") {
      setForm((prev) => ({
        ...prev,
        ...(isEn
          ? { orgNameEn: value }
          : isAr
          ? { orgNameAr: value }
          : { orgNameBn: value }),
      }));
    } else if (field === "address") {
      setForm((prev) => ({
        ...prev,
        ...(isEn
          ? { addressEn: value }
          : isAr
          ? { addressAr: value }
          : { address: value }),
      }));
    } else if (field === "principalTitle") {
      setForm((prev) => ({
        ...prev,
        ...(isEn
          ? { principalTitleEn: value }
          : isAr
          ? { principalTitleAr: value }
          : { principalTitle: value }),
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        ...(isEn
          ? { principalNameEn: value }
          : isAr
          ? { principalNameAr: value }
          : { principalName: value }),
      }));
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg">প্রতিষ্ঠানের প্যাড ও স্বাক্ষর সেটিংস</h3>
              <p className="text-xs text-white/80">
                বাংলা, ইংরেজি ও আরবি সনদপত্রে স্বয়ংক্রিয়ভাবে ব্যবহৃত হেডার ও স্বাক্ষর তথ্য
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {/* Language Tabs for Localized Header & Principal Fields */}
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Languages className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400" />
                <span>ভাষাভিত্তিক হেডার ও স্বাক্ষর তথ্য</span>
              </span>
              <div className="inline-flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl gap-1">
                {CERTIFICATE_LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActiveLang(opt.id)}
                    className={clsx(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                      activeLang === opt.id
                        ? "bg-white dark:bg-[#111C2E] text-[#0F5C7A] dark:text-teal-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    )}
                  >
                    {opt.nativeLabel}
                  </button>
                ))}
              </div>
            </div>
            {activeLang !== "bn" && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeLang === "en"
                  ? "ইংরেজি সনদপত্রে এই নাম, ঠিকানা ও পদবি স্বয়ংক্রিয়ভাবে বসবে (খালি রাখলে বাংলা তথ্য দেখাবে)।"
                  : "আরবি সনদপত্রে এই নাম, ঠিকানা ও পদবি স্বয়ংক্রিয়ভাবে বসবে (খালি রাখলে বাংলা তথ্য দেখাবে)।"}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                প্রতিষ্ঠানের পূর্ণ নাম (
                {isEn ? "English" : isAr ? "العربية" : "বাংলা"})
              </label>
              <input
                type="text"
                dir={isAr ? "rtl" : "ltr"}
                value={orgNameValue}
                onChange={(e) => updateLocalizedField("orgName", e.target.value)}
                placeholder={
                  isEn
                    ? "e.g., Jamia Arabia Darul Uloom..."
                    : isAr
                    ? "مثال: الجامعة العربية دار العلوم..."
                    : "যেমন: জামিয়া আরাবিয়া দারুল উলূম..."
                }
                className="input-premium"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                প্রতিষ্ঠানের ঠিকানা (
                {isEn ? "English" : isAr ? "العربية" : "বাংলা"})
              </label>
              <input
                type="text"
                dir={isAr ? "rtl" : "ltr"}
                value={addressValue}
                onChange={(e) => updateLocalizedField("address", e.target.value)}
                placeholder={
                  isEn
                    ? "Village/Area, Post Office, Upazila, District"
                    : isAr
                    ? "القرية / المنطقة، مكتب البريد، المديرية، المحافظة"
                    : "গ্রাম/মহল্লা, ডাকঘর, উপজেলা, জেলা"
                }
                className="input-premium"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                প্রধানের পদবি ({isEn ? "English" : isAr ? "العربية" : "বাংলা"})
              </label>
              <input
                type="text"
                dir={isAr ? "rtl" : "ltr"}
                value={principalTitleValue}
                onChange={(e) =>
                  updateLocalizedField("principalTitle", e.target.value)
                }
                placeholder={
                  isEn
                    ? "Principal / Muhtamim"
                    : isAr
                    ? "المدير / المهتمم"
                    : "মুহতামিম / অধ্যক্ষ / প্রধান শিক্ষক"
                }
                className="input-premium"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {activeLang === "bn" &&
                  HEAD_DESIGNATION_OPTIONS.filter((o) => o.value !== "custom").map(
                    (opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateLocalizedField("principalTitle", opt.titleBn)
                        }
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          form.principalTitle?.trim() === opt.titleBn
                            ? "bg-[#0F5C7A] text-white border-[#0F5C7A]"
                            : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0F5C7A]/50"
                        }`}
                      >
                        {opt.titleBn}
                      </button>
                    )
                  )}
                {activeLang === "en" &&
                  PRINCIPAL_PRESETS_EN.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        updateLocalizedField("principalTitle", preset)
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        form.principalTitleEn?.trim() === preset
                          ? "bg-[#0F5C7A] text-white border-[#0F5C7A]"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0F5C7A]/50"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                {activeLang === "ar" &&
                  PRINCIPAL_PRESETS_AR.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      dir="rtl"
                      onClick={() =>
                        updateLocalizedField("principalTitle", preset)
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        form.principalTitleAr?.trim() === preset
                          ? "bg-[#0F5C7A] text-white border-[#0F5C7A]"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0F5C7A]/50"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                প্রধানের নাম ({isEn ? "English" : isAr ? "العربية" : "বাংলা"})
              </label>
              <input
                type="text"
                dir={isAr ? "rtl" : "ltr"}
                value={principalNameValue}
                onChange={(e) =>
                  updateLocalizedField("principalName", e.target.value)
                }
                placeholder={
                  isEn
                    ? "Mawlana / Principal's Name"
                    : isAr
                    ? "اسم المدير / المهتمم"
                    : "মাওলানা / অধ্যক্ষের নাম"
                }
                className="input-premium"
              />
            </div>

            {/* Shared Metadata across all languages */}
            <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                সাধারণ তথ্য (সকল ভাষায় ব্যবহৃত)
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                স্থাপিত সন
              </label>
              <input
                type="text"
                value={form.established || ""}
                onChange={(e) => setForm({ ...form, established: e.target.value })}
                placeholder="যেমন: 1995 / ১৯৯৫"
                className="input-premium"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                প্রতিষ্ঠান কোড / ইআইআইএন
              </label>
              <input
                type="text"
                value={form.eiinOrCode || ""}
                onChange={(e) => setForm({ ...form, eiinOrCode: e.target.value })}
                placeholder="প্রতিষ্ঠান কোড"
                className="input-premium"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                মোবাইল নম্বর
              </label>
              <input
                type="text"
                value={form.phone || ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="০১XXXXXXXXX"
                className="input-premium"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                ইমেইল (ঐচ্ছিক)
              </label>
              <input
                type="email"
                value={form.email || ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="info@madrasa.org"
                className="input-premium"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showBismillah ?? true}
                onChange={(e) => setForm({ ...form, showBismillah: e.target.checked })}
                className="w-4 h-4 accent-[#0F5C7A]"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                বিসমিল্লাহ শিরোনাম
              </span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showWatermark ?? true}
                onChange={(e) => setForm({ ...form, showWatermark: e.target.checked })}
                className="w-4 h-4 accent-[#0F5C7A]"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                জলছাপ (Watermark)
              </span>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showQrCode ?? true}
                onChange={(e) => setForm({ ...form, showQrCode: e.target.checked })}
                className="w-4 h-4 accent-[#0F5C7A]"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                QR কোড যাচাইকরণ
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl font-semibold text-sm bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl font-bold text-sm bg-[#0F5C7A] hover:bg-[#0D4D66] text-white flex items-center gap-2 transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

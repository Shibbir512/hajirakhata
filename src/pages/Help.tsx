import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  HelpCircle,
  BookOpen,
  Phone,
  MessageSquare,
  AlertTriangle,
  ChevronDown,
  Download,
  Mail,
  Search,
  LayoutDashboard,
  CalendarCheck,
  CalendarDays,
  Users,
  Wallet,
  GraduationCap,
  Award,
  BarChart3,
  Megaphone,
  Settings,
  WifiOff,
  Building2,
  ClipboardList,
  ArrowUpRight,
  CheckCircle2,
  Lightbulb,
  Sliders,
  ChevronsDownUp,
  ChevronsUpDown,
  Layers,
} from "lucide-react";
import clsx from "clsx";
import CsvImportInstructionsModal from "../components/CsvImportInstructionsModal";
import WhatsAppSupportButton from "../components/WhatsAppSupportButton";
import { toBengaliNumber } from "../utils/dateFormatter";

type GuideCategory =
  | "all"
  | "setup"
  | "attendance_students"
  | "results_certificates"
  | "fees_reports"
  | "system";

interface GuideItem {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  category: Exclude<GuideCategory, "all">;
  audience: string;
  icon: React.ElementType;
  routePath?: string;
  routeLabel?: string;
  steps: { label: string; detail: string }[];
  tip?: string;
}

const CATEGORY_TABS: {
  id: GuideCategory;
  label: string;
  icon: React.ElementType;
}[] = [
  { id: "all", label: "সবগুলো", icon: Layers },
  { id: "setup", label: "শুরু ও সেটআপ", icon: Sliders },
  { id: "attendance_students", label: "হাজিরা ও শিক্ষার্থী", icon: CalendarCheck },
  { id: "results_certificates", label: "ফলাফল ও সনদপত্র", icon: Award },
  { id: "fees_reports", label: "ফি ও রিপোর্ট", icon: Wallet },
  { id: "system", label: "অ্যাপ ও সিস্টেম", icon: Settings },
];

const QUICK_START_STEPS = [
  {
    step: "১",
    title: "শিক্ষাবর্ষ তৈরি করুন",
    desc: "প্রথমে বর্তমান হিজরি/ইংরেজি শিক্ষাবর্ষ তৈরি ও সক্রিয় করুন।",
    path: "/academic-years",
  },
  {
    step: "২",
    title: "শ্রেণি / জামাত যুক্ত করুন",
    desc: "প্রতিষ্ঠানের সকল শ্রেণি/জামাত তৈরি করুন।",
    path: "/classes",
  },
  {
    step: "৩",
    title: "শিক্ষার্থী ভর্তি বা CSV আপলোড",
    desc: "একে একে অথবা এক্সেল (CSV) ফাইলে পুরো ক্লাস একবারে যুক্ত করুন।",
    path: "/students",
  },
  {
    step: "৪",
    title: "শিক্ষক অনুমোদন ও দায়িত্ব বণ্টন",
    desc: "সেটিংস থেকে শিক্ষকদের অনুমোদন দিন এবং শ্রেণি বরাদ্দ করুন।",
    path: "/settings",
  },
  {
    step: "৫",
    title: "হাজিরা, ফি, ফলাফল ও সনদ শুরু করুন",
    desc: "দৈনিক হাজিরা, ফি আদায়, মার্কশিট ও ৩ ভাষায় সনদপত্র ইস্যু করুন।",
    path: "/attendance",
  },
];

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: "getting-started",
    number: "১",
    title: "অ্যাকাউন্ট, প্রতিষ্ঠান ও শিক্ষক অনুমোদন",
    subtitle: "নতুন প্রতিষ্ঠান খোলা, কোড দিয়ে যোগদান ও রোল ব্যবস্থাপনা",
    category: "setup",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: Building2,
    routePath: "/org-management",
    routeLabel: "প্রতিষ্ঠান ব্যবস্থাপনা",
    steps: [
      {
        label: "নতুন প্রতিষ্ঠান তৈরি",
        detail:
          "প্রথমবার লগইন করে 'প্রতিষ্ঠান পরিবর্তন' পাতা থেকে আপনার মাদরাসা বা স্কুলের নাম দিয়ে নতুন প্রতিষ্ঠান তৈরি করলে আপনি স্বয়ংক্রিয়ভাবে সেই প্রতিষ্ঠানের অ্যাডমিন হবেন।",
      },
      {
        label: "বিদ্যমান প্রতিষ্ঠানে যোগদান",
        detail:
          "শিক্ষকরা প্রতিষ্ঠানের অ্যাডমিনের কাছ থেকে 'প্রতিষ্ঠান কোড' নিয়ে যোগদানের অনুরোধ পাঠাতে পারবেন। অ্যাডমিন 'সেটিংস' থেকে অনুমোদন দিলে তারা কাজ শুরু করতে পারবেন।",
      },
      {
        label: "রোল ও দায়িত্ব (অ্যাডমিন / শিক্ষক)",
        detail:
          "অ্যাডমিন সকল সেটিংস, শ্রেণি, ফি সেটআপ, শিক্ষক অনুমোদন ও সনদ প্যাড নিয়ন্ত্রণ করতে পারেন। শিক্ষকরা নির্ধারিত শ্রেণির হাজিরা, ফলাফল এন্ট্রি ও সনদপত্র তৈরি করতে পারেন।",
      },
      {
        label: "একাধিক প্রতিষ্ঠান পরিচালনা",
        detail:
          "একই অ্যাকাউন্ট দিয়ে একাধিক প্রতিষ্ঠানে যুক্ত থাকলে যেকোনো সময় 'প্রতিষ্ঠান পরিবর্তন' মেনু থেকে সহজেই প্রতিষ্ঠান বদলাতে পারবেন।",
      },
    ],
    tip: "একজন শিক্ষককে শুধু নির্দিষ্ট শ্রেণির হাজিরা ও শিক্ষার্থীদের অ্যাক্সেস দিতে 'শ্রেণি' মেনু থেকে ওই শ্রেণিতে শিক্ষককে নির্ধারণ করে দিন।",
  },
  {
    id: "dashboard",
    number: "২",
    title: "ড্যাশবোর্ড (Dashboard)",
    subtitle: "দৈনিক উপস্থিতির সারসংক্ষেপ ও দ্রুত কার্যক্রম",
    category: "setup",
    audience: "সকল ব্যবহারকারী",
    icon: LayoutDashboard,
    routePath: "/",
    routeLabel: "ড্যাশবোর্ড",
    steps: [
      {
        label: "একনজরে পরিসংখ্যান",
        detail:
          "ড্যাশবোর্ডে আজকের মোট উপস্থিত, অনুপস্থিত ও ছুটির সংখ্যা, উপস্থিতির শতকরা হার এবং মোট সক্রিয় শিক্ষার্থীর হিসাব তাৎক্ষণিকভাবে দেখা যায়।",
      },
      {
        label: "হাজিরা বাকি তালিকা",
        detail:
          "'হাজিরা বাকি' কার্ডে ক্লিক করলে আজ কোন কোন শ্রেণির হাজিরা এখনো নেওয়া হয়নি তার তালিকা আসবে এবং সেখান থেকে ১ ক্লিকে সরাসরি হাজিরা পাতায় যাওয়া যাবে।",
      },
      {
        label: "প্রতিষ্ঠানের ঘোষণা ব্যানার",
        detail:
          "অ্যাডমিন কোনো জরুরি নোটিশ বা ঘোষণা প্রকাশ করলে তা ড্যাশবোর্ডের একদম উপরে ব্যানার আকারে সকল শিক্ষকের সামনে ভেসে উঠবে।",
      },
    ],
  },
  {
    id: "classes-years",
    number: "৩",
    title: "শিক্ষাবর্ষ ও শ্রেণি/জামাত ব্যবস্থাপনা",
    subtitle: "নতুন শিক্ষাবর্ষ চালু, শ্রেণি তৈরি ও শিক্ষক নির্ধারণ",
    category: "setup",
    audience: "অ্যাডমিন",
    icon: CalendarDays,
    routePath: "/classes",
    routeLabel: "শ্রেণি তালিকা",
    steps: [
      {
        label: "শিক্ষাবর্ষ (Academic Years)",
        detail:
          "'সেটিংস > শিক্ষাবর্ষ' থেকে হিজরি ও ইংরেজি সন উল্লেখ করে নতুন শিক্ষাবর্ষ তৈরি করুন এবং যেটিকে 'সক্রিয় (Active)' করবেন, পরীক্ষা ও ফলাফল সেই শিক্ষাবর্ষের অধীনে সংরক্ষিত হবে।",
      },
      {
        label: "শ্রেণি / জামাত তৈরি",
        detail:
          "'শিক্ষার্থী > শ্রেণি' পাতায় গিয়ে প্রতিষ্ঠানের সব জামাত বা শ্রেণি (যেমন: নাজেরা, হিফজ, মিজান, ৫ম শ্রেণি) যোগ করুন।",
      },
      {
        label: "শ্রেণিভিত্তিক শিক্ষক বরাদ্দ",
        detail:
          "প্রতিটি শ্রেণির ভেতরে বা সম্পাদনা অপশন থেকে এক বা একাধিক দায়িত্বপ্রাপ্ত শিক্ষক নির্বাচন করে দেওয়া যায়।",
      },
    ],
    tip: "বছর শেষে শিক্ষার্থীদের নতুন শ্রেণিতে প্রমোশন দেওয়ার আগে অবশ্যই নতুন শিক্ষাবর্ষ তৈরি ও সক্রিয় করে নিন।",
  },
  {
    id: "students-alumni",
    number: "৪",
    title: "শিক্ষার্থী ভর্তি, CSV আপলোড, প্রমোশন ও প্রাক্তন শিক্ষার্থী",
    subtitle: "সম্পূর্ণ শিক্ষার্থী ডেটাবেজ, প্রোফাইল ও আর্কাইভ ব্যবস্থাপনা",
    category: "attendance_students",
    audience: "অ্যাডমিন ও দায়িত্বপ্রাপ্ত শিক্ষক",
    icon: Users,
    routePath: "/students",
    routeLabel: "শিক্ষার্থী তালিকা",
    steps: [
      {
        label: "নতুন শিক্ষার্থী ভর্তি",
        detail:
          "'শিক্ষার্থী' পাতায় গিয়ে 'শিক্ষার্থী যোগ' বাটনে চাপ দিন। নাম, রোল, পিতার নাম, অভিভাবকের মোবাইল নম্বর, স্থায়ী ঠিকানা ও ছবি যুক্ত করলে তা মার্কশিট ও সনদপত্রে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।",
      },
      {
        label: "এক্সেল / CSV দিয়ে একসাথে যোগ",
        detail:
          "একটি পুরো শ্রেণির ৫০-১০০ জন শিক্ষার্থী একসাথে যোগ করতে CSV ইমপোর্ট সুবিধা ব্যবহার করুন। উপরের 'নিয়মাবলী দেখুন' বাটনে ফরম্যাট ও নমুনা ফাইল পাওয়া যাবে।",
      },
      {
        label: "শিক্ষার্থীর পূর্ণাঙ্গ প্রোফাইল",
        detail:
          "যেকোনো শিক্ষার্থীর নামের ওপর ক্লিক করলে তার সম্পূর্ণ প্রোফাইল খুলবে—যেখানে তার উপস্থিতির ইতিহাস, পরীক্ষার ফলাফল, ফি-এর হিসাব ও সরাসরি সনদপত্র তৈরির বাটন পাওয়া যাবে।",
      },
      {
        label: "প্রমোশন ও প্রাক্তন শিক্ষার্থী (Alumni)",
        detail:
          "শিক্ষাবর্ষ শেষে 'প্রমোশন' বাটন ব্যবহার করে একসাথে শিক্ষার্থীদের পরবর্তী শ্রেণিতে উন্নীত করুন অথবা চূড়ান্ত শ্রেণির শিক্ষার্থীদের 'প্রাক্তন শিক্ষার্থী' আর্কাইভে স্থানান্তর করুন।",
      },
    ],
  },
  {
    id: "daily-attendance",
    number: "৫",
    title: "দৈনিক হাজিরা খাতা ও WhatsApp বার্তা",
    subtitle: "দ্রুত হাজিরা গ্রহণ ও অভিভাবকদের তাৎক্ষণিক অবহিতকরণ",
    category: "attendance_students",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: CalendarCheck,
    routePath: "/attendance",
    routeLabel: "হাজিরা নিন",
    steps: [
      {
        label: "শ্রেণি ও তারিখ নির্বাচন",
        detail:
          "'হাজিরা খাতা > হাজিরা নিন' পাতায় গিয়ে শ্রেণি ও তারিখ (ডিফল্ট আজকের তারিখ) নির্বাচন করুন।",
      },
      {
        label: "উপস্থিত / অনুপস্থিত / ছুটি মার্ক করা",
        detail:
          "প্রতিটি শিক্ষার্থীর নামের পাশে উপস্থিত, অনুপস্থিত অথবা ছুটি সিলেক্ট করুন। অগ্রিম ছুটি অনুমোদিত থাকলে তা স্বয়ংক্রিয়ভাবে 'ছুটি' হিসেবে দেখায়।",
      },
      {
        label: "হাজিরা সংরক্ষণ",
        detail:
          "সব শিক্ষার্থীর মার্কিং শেষে নিচের 'সেভ করুন' বাটনে চাপ দিন। প্রয়োজনে একই দিনে পুনরায় গিয়ে হাজিরা সংশোধনও করা যাবে।",
      },
      {
        label: "অনুপস্থিতদের অভিভাবককে WhatsApp বার্তা",
        detail:
          "হাজিরা সেভ করার পর 'অনুপস্থিতদের জানান' অপশন থেকে ১ ক্লিকেই অনুপস্থিত শিক্ষার্থীর অভিভাবকের নম্বরে তৈরি করা বাংলা বার্তা WhatsApp-এ পাঠানো যাবে।",
      },
    ],
  },
  {
    id: "history-leave-struckoff",
    number: "৬",
    title: "হাজিরা ইতিহাস, ছুটি ও নাম কাটা (খারিজ)",
    subtitle: "পূর্বের হাজিরা সংশোধন, ছুটির আবেদন ও দীর্ঘ অনুপস্থিতি নিয়ন্ত্রণ",
    category: "attendance_students",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: ClipboardList,
    routePath: "/attendance/history",
    routeLabel: "হাজিরা ইতিহাস",
    steps: [
      {
        label: "হাজিরা ইতিহাস",
        detail:
          "'হাজিরা ইতিহাস' থেকে যেকোনো পূর্বের তারিখের হাজিরা দেখা, সম্পাদনা করা এবং শ্রেণিভিত্তিক হাজিরা শিট PDF আকারে ডাউনলোড বা প্রিন্ট করা যায়।",
      },
      {
        label: "ছুটি ব্যবস্থাপনা (Leave)",
        detail:
          "কোনো শিক্ষার্থী আগে থেকে ছুটি নিলে 'ছুটি' মেনুতে শুরুর তারিখ, শেষ তারিখ ও কারণ লিখে এন্ট্রি করুন। এতে ওই দিনগুলোতে তাকে অনুপস্থিত না দেখিয়ে 'ছুটি' দেখাবে।",
      },
      {
        label: "নাম কাটা / খারিজ তালিকা",
        detail:
          "টানা বেশি দিন অনুপস্থিত থাকা বা প্রতিষ্ঠান ছেড়ে যাওয়া শিক্ষার্থীদের 'নাম কাটা' পাতায় আলাদাভাবে নজরে রাখা যায়, ক্লিয়ারেন্স দেওয়া যায় বা প্রয়োজনে নাম কাটা/পুনঃভর্তি করা যায়।",
      },
    ],
  },
  {
    id: "results-setup",
    number: "৭",
    title: "বিষয়, পরীক্ষা ও ফলাফল সেটিংস",
    subtitle: "পরীক্ষা কাঠামো, পাস মার্ক, গ্রেডিং ও স্বাক্ষরের পদবি নির্ধারণ",
    category: "results_certificates",
    audience: "অ্যাডমিন",
    icon: Sliders,
    routePath: "/exams",
    routeLabel: "পরীক্ষা তালিকা",
    steps: [
      {
        label: "বিষয় (Subjects) যোগ",
        detail:
          "'সেটিংস > বিষয়' থেকে প্রতিটি শ্রেণির বিষয়গুলো যোগ করুন। বিষয়ের বাংলা ও আরবি নাম, পূর্ণমান, পাস মার্ক, ক্রম এবং ধরন (লিখিত/মৌখিক/ব্যবহারিক) নির্ধারণ করা যায়।",
      },
      {
        label: "পরীক্ষা (Exams) তৈরি",
        detail:
          "'সেটিংস > পরীক্ষা' পাতায় গিয়ে সক্রিয় শিক্ষাবর্ষের অধীনে ১ম সাময়িক, ২য় সাময়িক বা বার্ষিক পরীক্ষা তৈরি করুন।",
      },
      {
        label: "ফলাফল ও স্বাক্ষর সেটিংস",
        detail:
          "'ফলাফল > ফলাফল সেটিংস' থেকে গ্রেডিং সিস্টেম (মুমতাজ/জায়্যিদ জিদ্দান বা A+/A), পাস মার্কের নিয়ম এবং মার্কশিটের নিচে কার পদবি ও নাম থাকবে (মুহতামিম, অধ্যক্ষ, নাযিমে তালিমাত, শ্রেণি শিক্ষক) তা সেট করুন।",
      },
    ],
  },
  {
    id: "results-marksheet-public",
    number: "৮",
    title: "ফলাফল এন্ট্রি, মার্কশিট ও অনলাইন ফলাফল অনুসন্ধান",
    subtitle: "নম্বর ইনপুট, মেধাতালিকা, PDF মার্কশিট এবং অভিভাবকদের জন্য পাবলিক লিংক",
    category: "results_certificates",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: GraduationCap,
    routePath: "/result-entry",
    routeLabel: "ফলাফল এন্ট্রি",
    steps: [
      {
        label: "ফলাফল এন্ট্রি ও পাবলিশ",
        detail:
          "'ফলাফল > ফলাফল এন্ট্রি' পাতায় শ্রেণি ও পরীক্ষা বেছে বিষয়ভিত্তিক নম্বর বসান। চাইলে প্রথমে 'ড্রাফট' রেখে যাচাই করে পরে 'পাবলিশ (Published)' করতে পারেন—শুধু পাবলিশড ফলাফলই অনলাইনে দেখা যাবে।",
      },
      {
        label: "শ্রেণিভিত্তিক ফলাফল ও মেধাতালিকা",
        detail:
          "'ফলাফল > ফলাফল' পাতায় পুরো শ্রেণির ট্যাবুলেশন শিট, মোট নম্বর, গড়, গ্রেড ও মেধাক্রম দেখা যাবে এবং একসাথে PDF/প্রিন্ট করা যাবে।",
      },
      {
        label: "ব্যক্তিগত ও বাল্ক মার্কশিট",
        detail:
          "'ফলাফল > মার্কশিট' থেকে নির্দিষ্ট শিক্ষার্থীর অথবা পুরো ক্লাসের সব শিক্ষার্থীর সুন্দর ফরম্যাটের মার্কশিট PDF ডাউনলোড ও প্রিন্ট করা যাবে।",
      },
      {
        label: "অনলাইনে ফলাফল অনুসন্ধান (লগইন ছাড়াই)",
        detail:
          "অ্যাডমিন বা শিক্ষক ফলাফলের পাবলিক লিংক শেয়ার করলে অথবা লগইন পাতার 'ফলাফল অনুসন্ধান' ট্যাবে গিয়ে শিক্ষার্থী ও অভিভাবকরা প্রতিষ্ঠানের কোড ও রোল নম্বর দিয়ে নিজেদের ফলাফল দেখতে ও ডাউনলোড করতে পারবে।",
      },
    ],
    tip: "পাবলিক ফলাফল প্রকাশের আগে 'ফলাফল এন্ট্রি' থেকে স্ট্যাটাস অবশ্যই Published নিশ্চিত করুন।",
  },
  {
    id: "certificates",
    number: "৯",
    title: "সনদপত্র কেন্দ্র (বাংলা, ইংরেজি ও আরবি)",
    subtitle: "প্রশংসা পত্র, প্রত্যয়ন পত্র, ছাড়পত্র ও কৃতিত্ব পত্র ৩ ভাষায় তৈরি ও আর্কাইভ",
    category: "results_certificates",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: Award,
    routePath: "/certificates",
    routeLabel: "সনদপত্র কেন্দ্র",
    steps: [
      {
        label: "৪ ধরনের অফিসিয়াল সনদপত্র",
        detail:
          "প্রতিষ্ঠান থেকে প্রয়োজনীয় ৪টি সনদ—প্রশংসা পত্র (Testimonial), প্রত্যয়ন পত্র (Bonafide), ছাড়পত্র (Transfer Certificate) এবং কৃতিত্ব পত্র (Certificate of Merit)—একই জায়গা থেকে তৈরি করা যায়।",
      },
      {
        label: "৩ ভাষায় সনদ তৈরি (বাংলা · English · العربية)",
        detail:
          "প্রতিটি সনদ বাংলা, ইংরেজি অথবা আরবি (ডান-থেকে-বাম RTL লেআউট ও আরবি ফন্টসহ) ভাষায় ১ ক্লিকে তৈরি করা যায়। প্রয়োজনে বয়ান, শিরোনাম ও শিক্ষার্থীর নাম সম্পাদনা করা যায়।",
      },
      {
        label: "প্যাড সেটিংস ও ৩টি ফ্রেম ডিজাইন",
        detail:
          "অ্যাডমিন 'প্যাড সেটিংস' থেকে একবারেই প্রতিষ্ঠানের নাম, ঠিকানা ও প্রধানের পদবি ৩ ভাষায় সেভ করে রাখলে প্রতিটি সনদে স্বয়ংক্রিয়ভাবে বসবে। ক্লাসিক ইসলামিক, রাজকীয় ও আধুনিক—৩টি A4 ফ্রেম বেছে নেওয়া যায়।",
      },
      {
        label: "QR কোড, PDF ডাউনলোড ও ইস্যু ইতিহাস",
        detail:
          "প্রতিটি সনদে স্বয়ংক্রিয় স্মারক নম্বর ও যাচাইকরণ QR কোড যুক্ত থাকে। সংরক্ষিত সব সনদ 'ইস্যু ইতিহাস' পাতায় ভাষা ও ধরন অনুযায়ী খুঁজে পুনরায় প্রিন্ট বা সম্পাদনা করা যাবে।",
      },
    ],
    tip: "আরবি বা ইংরেজি সনদ তৈরি করার আগে অ্যাডমিন একবার 'প্যাড সেটিংস'-এ প্রতিষ্ঠানের ইংরেজি ও আরবি নাম সেভ করে নিলে প্রতিবার আলাদা করে লিখতে হবে না।",
  },
  {
    id: "fees-management",
    number: "১০",
    title: "ফি ব্যবস্থাপনা (খাত, সেটআপ, আদায় ও রিপোর্ট)",
    subtitle: "বেতন ও অন্যান্য ফি নির্ধারণ, মানি রিসিট ও বকেয়া হিসাব",
    category: "fees_reports",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: Wallet,
    routePath: "/fees/collection",
    routeLabel: "ফি আদায়",
    steps: [
      {
        label: "ধাপ ১: ফি খাত তৈরি (Fee Categories)",
        detail:
          "প্রথমে 'ফি > ফি খাত' পাতায় গিয়ে খাতগুলো তৈরি করুন—যেমন: মাসিক বেতন, ভর্তি ফি, পরীক্ষার ফি, বোর্ডিং ফি ইত্যাদি।",
      },
      {
        label: "ধাপ ২: ফি সেটআপ (Fee Setup)",
        detail:
          "এরপর 'ফি > ফি সেটআপ' থেকে কোন শ্রেণির জন্য কোন খাতে কত টাকা নির্ধারিত হবে তা সেট করে দিন।",
      },
      {
        label: "ধাপ ৩: ফি আদায় ও মানি রিসিট",
        detail:
          "'ফি > ফি আদায়' পাতায় শ্রেণি ও শিক্ষার্থীর নাম/রোল খুঁজে ফি গ্রহণ করুন। ফি জমা নেওয়ার সাথে সাথেই প্রিন্টযোগ্য মানি রিসিট তৈরি হবে।",
      },
      {
        label: "ধাপ ৪: ফি রিপোর্ট ও বকেয়া তালিকা",
        detail:
          "'ফি > ফি রিপোর্ট' থেকে দৈনিক, মাসিক বা শ্রেণিভিত্তিক মোট আদায় ও কোন শিক্ষার্থীর কত টাকা বকেয়া আছে তার হিসাব দেখা ও PDF ডাউনলোড করা যাবে।",
      },
    ],
  },
  {
    id: "reports",
    number: "১১",
    title: "উপস্থিতি ও একাডেমিক রিপোর্ট",
    subtitle: "দৈনিক, মাসিক ও কাস্টম তারিখের উপস্থিতি বিশ্লেষণ এবং PDF এক্সপোর্ট",
    category: "fees_reports",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: BarChart3,
    routePath: "/reports",
    routeLabel: "হাজিরা রিপোর্ট",
    steps: [
      {
        label: "তারিখ ও শ্রেণিভিত্তিক রিপোর্ট",
        detail:
          "'হাজিরা খাতা > হাজিরা রিপোর্ট' থেকে নির্দিষ্ট মাস বা তারিখসীমা নির্বাচন করে পুরো শ্রেণির প্রতিটি শিক্ষার্থীর মোট উপস্থিত, অনুপস্থিত, ছুটি এবং শতকরা হার দেখা যায়।",
      },
      {
        label: "প্রিন্ট ও PDF সংরক্ষণ",
        detail:
          "যেকোনো রিপোর্ট পরিচ্ছন্ন টেবিল আকারে প্রিন্ট বা PDF ডাউনলোড করে অভিভাবক সভা বা অফিসিয়াল ফাইলে সংরক্ষণ করা যাবে।",
      },
    ],
  },
  {
    id: "calendar-announcements",
    number: "১২",
    title: "ক্যালেন্ডার ও ঘোষণা (Calendar & Announcements)",
    subtitle: "ছুটির তালিকা এবং শিক্ষকদের কাছে তাৎক্ষণিক পুশ নোটিফিকেশন",
    category: "system",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: Megaphone,
    routePath: "/announcements",
    routeLabel: "ঘোষণা পাতা",
    steps: [
      {
        label: "একাডেমিক ক্যালেন্ডার ও ছুটি",
        detail:
          "'সেটিংস > ক্যালেন্ডার' থেকে সরকারি ছুটি, মাদরাসা/স্কুলের নিজস্ব ছুটি বা গুরুত্বপূর্ণ ইভেন্ট যোগ করে রাখুন। ছুটির দিনগুলোতে ড্যাশবোর্ডে হাজিরা বাকি দেখাবে না।",
      },
      {
        label: "প্রতিষ্ঠানব্যাপী ঘোষণা",
        detail:
          "অ্যাডমিন 'সেটিংস > ঘোষণা' থেকে যেকোনো জরুরি নোটিশ প্রকাশ করলে তা সব শিক্ষকের ড্যাশবোর্ডে দেখাবে এবং যাদের নোটিফিকেশন চালু আছে তাদের ফোনে পুশ নোটিফিকেশন পৌঁছে যাবে।",
      },
    ],
  },
  {
    id: "settings-backup",
    number: "১৩",
    title: "সেটিংস, কাস্টম ফিল্ড, নোটিফিকেশন ও ডেটা ব্যাকআপ",
    subtitle: "প্রতিষ্ঠান কোড, রিমাইন্ডার, থিম এবং নিরাপদ ব্যাকআপ",
    category: "system",
    audience: "অ্যাডমিন ও শিক্ষক",
    icon: Settings,
    routePath: "/settings",
    routeLabel: "সেটিংস",
    steps: [
      {
        label: "শিক্ষার্থীর অতিরিক্ত ফিল্ড",
        detail:
          "প্রতিষ্ঠানের চাহিদা অনুযায়ী শিক্ষার্থীর ফর্মে নতুন ঘর (যেমন: রক্তের গ্রুপ, জন্ম নিবন্ধন নম্বর, পূর্বের প্রতিষ্ঠান) যোগ করতে 'সেটিংস'-এর অতিরিক্ত ফিল্ড অপশন ব্যবহার করুন।",
      },
      {
        label: "দৈনিক হাজিরা রিমাইন্ডার",
        detail:
          "সেটিংস থেকে পুশ নোটিফিকেশন চালু করে নিজের সুবিধামতো সময় নির্ধারণ করলে, ওই সময়ের মধ্যে হাজিরা না নেওয়া হলে অ্যাপ স্বয়ংক্রিয়ভাবে রিমাইন্ডার পাঠাবে।",
      },
      {
        label: "লাইট ও ডার্ক মোড",
        detail:
          "চোখের আরামের জন্য সেটিংস বা টপ বার থেকে যেকোনো সময় লাইট ও ডার্ক থিম পরিবর্তন করা যাবে।",
      },
      {
        label: "ডেটা ব্যাকআপ ও এক্সপোর্ট",
        detail:
          "অ্যাডমিন 'সেটিংস'-এর ডেটা ব্যাকআপ কার্ড থেকে নিয়মিত প্রতিষ্ঠানের শিক্ষার্থী, শ্রেণি ও অন্যান্য তথ্যের ব্যাকআপ ফাইল ডাউনলোড করে নিরাপদে সংরক্ষণ করতে পারবেন।",
      },
    ],
  },
  {
    id: "offline-app-updates",
    number: "১৪",
    title: "অফলাইন মোড, মোবাইল অ্যাপ ও স্বয়ংক্রিয় আপডেট",
    subtitle: "ইন্টারনেট ছাড়াই হাজিরা গ্রহণ এবং অ্যাপ আপডেট রাখার নিয়ম",
    category: "system",
    audience: "সকল ব্যবহারকারী",
    icon: WifiOff,
    steps: [
      {
        label: "অফলাইনে কাজ ও অটো-সিঙ্ক",
        detail:
          "হঠাৎ ইন্টারনেট সংযোগ বিচ্ছিন্ন হলেও চিন্তার কারণ নেই—অফলাইন মোডে নেওয়া হাজিরা ও তথ্য ফোনে লোকালি সেভ হয়ে থাকবে এবং নেট ফিরলেই স্বয়ংক্রিয়ভাবে সার্ভারে সিঙ্ক হয়ে যাবে।",
      },
      {
        label: "মোবাইল অ্যাপ (Android / PWA)",
        detail:
          "ব্রাউজার থেকে 'অ্যাপ ইনস্টল করুন' বাটনে চাপ দিয়ে হোম স্ক্রিনে যুক্ত করা যায় অথবা অ্যান্ড্রয়েড APK ইনস্টল করে সরাসরি নেটিভ অ্যাপের মতো ব্যবহার করা যায়।",
      },
      {
        label: "স্বয়ংক্রিয় অ্যাপ আপডেট (OTA)",
        detail:
          "নতুন কোনো ফিচার বা উন্নতি যুক্ত হলে অ্যাপের ভেতরেই আপডেট বার্তা দেখাবে—বারবার নতুন APK ডাউনলোড না করেই আপডেট করে নেওয়া যাবে।",
      },
    ],
  },
];

const Help: React.FC = () => {
  const [openMainSection, setOpenMainSection] = useState<string | null>("guide");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<GuideCategory>("all");
  const [expandedGuides, setExpandedGuides] = useState<Record<string, boolean>>({
    "getting-started": true,
    "daily-attendance": true,
    certificates: true,
  });
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);

  const toggleMainSection = (section: string) => {
    setOpenMainSection((prev) => (prev === section ? null : section));
  };

  const toggleGuideItem = (id: string) => {
    setExpandedGuides((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<GuideCategory, number> = {
      all: GUIDE_ITEMS.length,
      setup: 0,
      attendance_students: 0,
      results_certificates: 0,
      fees_reports: 0,
      system: 0,
    };
    GUIDE_ITEMS.forEach((item) => {
      counts[item.category]++;
    });
    return counts;
  }, []);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GUIDE_ITEMS.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const inTitle = item.title.toLowerCase().includes(q);
      const inSub = item.subtitle.toLowerCase().includes(q);
      const inTip = item.tip?.toLowerCase().includes(q);
      const inSteps = item.steps.some(
        (s) =>
          s.label.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q)
      );
      return inTitle || inSub || inTip || inSteps;
    });
  }, [searchQuery, selectedCategory]);

  const allFilteredExpanded =
    filteredGuides.length > 0 &&
    filteredGuides.every((item) => expandedGuides[item.id]);

  const handleToggleExpandAll = () => {
    const nextState: Record<string, boolean> = { ...expandedGuides };
    const targetVal = !allFilteredExpanded;
    filteredGuides.forEach((item) => {
      nextState[item.id] = targetVal;
    });
    setExpandedGuides(nextState);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-[#0F5C7A] via-[#0C6C8A] to-[#14B8A6] rounded-3xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center backdrop-blur-sm border border-white/20 shrink-0">
                <HelpCircle className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  হেল্প ও ব্যবহার নির্দেশিকা
                </h1>
                <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
                  হাজিরা খাতা অ্যাপের প্রতিটি মডিউলের ধাপে ধাপে নির্দেশিকা ও সাপোর্ট কেন্দ্র
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCsvModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>CSV ইমপোর্ট নিয়ম</span>
            </button>
            <a
              href="https://wa.me/8801911963117"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-white text-[#0F5C7A] hover:bg-teal-50 text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp সাপোর্ট</span>
            </a>
          </div>
        </div>

        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="absolute bottom-0 right-36 w-40 h-40 bg-teal-300/20 rounded-full blur-2xl translate-y-1/2 pointer-events-none" />
      </div>

      {/* Main Accordions */}
      <div className="space-y-4">
        {/* Detailed User Guide Section */}
        <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => toggleMainSection("guide")}
            className="w-full flex items-center justify-between p-5 sm:p-6 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 rounded-2xl flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="text-left min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">
                  বিস্তারিত ব্যবহার নির্দেশিকা
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  ১৪টি মডিউল · ধাপে ধাপে নিয়মাবলী · সরাসরি মেনু লিংকসহ
                </p>
              </div>
            </div>
            <div
              className={clsx(
                "w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 transition-transform duration-300 shrink-0",
                openMainSection === "guide" && "rotate-180"
              )}
            >
              <ChevronDown className="w-5 h-5" />
            </div>
          </button>

          <div
            className={clsx(
              "grid transition-all duration-300 ease-in-out",
              openMainSection === "guide"
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            )}
          >
            <div className="overflow-hidden">
              <div className="p-5 sm:p-6 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-6">
                {/* Quick Start Checklist */}
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                  <div className="flex items-center gap-2 mb-3.5">
                    <CheckCircle2 className="w-5 h-5 text-[#0F5C7A] dark:text-teal-400 shrink-0" />
                    <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                      নতুন প্রতিষ্ঠান শুরু করার ৫টি সহজ ধাপ
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {QUICK_START_STEPS.map((s) => (
                      <Link
                        key={s.step}
                        to={s.path}
                        className="group p-3.5 rounded-xl bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 hover:border-[#0F5C7A] dark:hover:border-teal-500/60 transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-[#0F5C7A] dark:text-teal-300">
                              ধাপ {s.step}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0F5C7A] dark:group-hover:text-teal-300 transition-colors" />
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 leading-snug">
                            {s.title}
                          </p>
                          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {s.desc}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* CSV Import Quick Banner */}
                <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-base text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <Download className="w-4 h-4 text-[#0F5C7A] dark:text-teal-400 shrink-0" />
                      <span>একসাথে অনেক শিক্ষার্থী যোগ (Excel / CSV Import)</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                      এক্সেল বা CSV ফাইলের মাধ্যমে পুরো ক্লাসের সব শিক্ষার্থী একবারে আপলোড করার ফরম্যাট ও নমুনা ফাইল দেখুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCsvModalOpen(true)}
                    className="px-4 py-2.5 bg-[#0F5C7A] hover:bg-[#0D4D66] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    নিয়মাবলী দেখুন
                  </button>
                </div>

                {/* Search & Category Filter Controls */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="যেকোনো বিষয় খুঁজুন (যেমন: সনদ, আরবি, ফি, মার্কশিট, নাম কাটা, ব্যাকআপ)..."
                        className="input-premium !h-[44px] pl-10 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleExpandAll}
                      className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 hover:border-[#0F5C7A]/60 dark:hover:border-teal-500/60 hover:bg-[#0F5C7A]/[0.04] dark:hover:bg-teal-500/10 text-slate-700 dark:text-slate-200 hover:text-[#0F5C7A] dark:hover:text-teal-300 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {allFilteredExpanded ? (
                        <>
                          <ChevronsDownUp className="w-4 h-4" />
                          <span>সব সংকুচিত করুন</span>
                        </>
                      ) : (
                        <>
                          <ChevronsUpDown className="w-4 h-4" />
                          <span>সব বিস্তারিত খুলুন</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Category Filter Buttons */}
                  <div
                    role="tablist"
                    aria-label="নির্দেশিকা ক্যাটাগরি"
                    className="flex flex-wrap gap-2.5 pt-1"
                  >
                    {CATEGORY_TABS.map((tab) => {
                      const TabIcon = tab.icon;
                      const isActive = selectedCategory === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setSelectedCategory(tab.id)}
                          className={clsx(
                            "flex-1 min-w-[140px] sm:min-w-fit min-h-[44px] px-4 py-2.5 rounded-xl border text-xs sm:text-[13px] font-bold flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C7A]/40",
                            isActive
                              ? "bg-gradient-to-r from-[#0F5C7A] to-[#0E7490] text-white border-[#0F5C7A] shadow-md shadow-[#0F5C7A]/20"
                              : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-700/80 shadow-xs hover:border-[#0F5C7A]/50 dark:hover:border-teal-500/50 hover:bg-[#0F5C7A]/[0.04] dark:hover:bg-teal-500/10 hover:text-[#0F5C7A] dark:hover:text-teal-300"
                          )}
                        >
                          <TabIcon
                            className={clsx(
                              "w-4 h-4 shrink-0 transition-colors",
                              isActive
                                ? "text-teal-100"
                                : "text-[#0F5C7A] dark:text-teal-400"
                            )}
                          />
                          <span>{tab.label}</span>
                          <span
                            className={clsx(
                              "text-[11px] font-semibold tabular-nums",
                              isActive
                                ? "text-teal-100/90"
                                : "text-slate-400 dark:text-slate-500"
                            )}
                          >
                            ({toBengaliNumber(categoryCounts[tab.id])})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Guide Items List */}
                {filteredGuides.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      "{searchQuery}" অনুযায়ী কোনো নির্দেশিকা পাওয়া যায়নি
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedCategory("all");
                      }}
                      className="mt-2 text-xs font-bold text-[#0F5C7A] dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      সব নির্দেশিকা দেখুন
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredGuides.map((item) => {
                      const Icon = item.icon;
                      const isExpanded =
                        Boolean(searchQuery.trim()) || Boolean(expandedGuides[item.id]);

                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]/60 overflow-hidden transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => toggleGuideItem(item.id)}
                            className="w-full flex items-center justify-between gap-3 p-4 sm:p-5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                          >
                            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-[#0F5C7A]/10 dark:bg-teal-500/15 text-[#0F5C7A] dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                                <Icon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 leading-snug">
                                  {item.number}. {item.title}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  {item.subtitle} · {item.audience}
                                </p>
                              </div>
                            </div>

                            <ChevronDown
                              className={clsx(
                                "w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200",
                                isExpanded && "rotate-180 text-[#0F5C7A] dark:text-teal-400"
                              )}
                            />
                          </button>

                          {isExpanded && (
                            <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-4">
                              <ol className="space-y-2.5 mt-3">
                                {item.steps.map((step, idx) => (
                                  <li
                                    key={idx}
                                    className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-2.5"
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#0F5C7A] dark:bg-teal-400 mt-2 shrink-0" />
                                    <div>
                                      <strong className="text-slate-800 dark:text-slate-100 font-semibold">
                                        {step.label}:
                                      </strong>{" "}
                                      {step.detail}
                                    </div>
                                  </li>
                                ))}
                              </ol>

                              {item.tip && (
                                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                                  <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                  <p>
                                    <strong>টিপস:</strong> {item.tip}
                                  </p>
                                </div>
                              )}

                              {item.routePath && (
                                <div className="pt-1 flex justify-end">
                                  <Link
                                    to={item.routePath}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F5C7A] dark:text-teal-300 hover:underline"
                                  >
                                    <span>{item.routeLabel || "পৃষ্ঠা খুলুন"}</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </Link>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Report Issue Section */}
        <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => toggleMainSection("issue")}
            className="w-full flex items-center justify-between p-5 sm:p-6 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="text-left">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">
                  সমস্যা জানান
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  সিস্টেমে কোনো সমস্যা বা ত্রুটি পেলে স্ক্রিনশটসহ আমাদের জানান
                </p>
              </div>
            </div>
            <div
              className={clsx(
                "w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 transition-transform duration-300 shrink-0",
                openMainSection === "issue" && "rotate-180"
              )}
            >
              <ChevronDown className="w-5 h-5" />
            </div>
          </button>

          <div
            className={clsx(
              "grid transition-all duration-300 ease-in-out",
              openMainSection === "issue"
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            )}
          >
            <div className="overflow-hidden">
              <div className="p-5 sm:p-6 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                  যেকোনো টেকনিক্যাল সমস্যা দ্রুত সমাধানের জন্য আমাদের WhatsApp বা ইমেইলে সরাসরি স্ক্রিনশট সহ জানান।
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href="https://wa.me/8801911963117"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#25D366] text-white text-sm font-bold rounded-xl hover:bg-[#128C7E] transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>WhatsApp এ জানান</span>
                  </a>
                  <a
                    href="mailto:shibbir.ahma.2025@gmail.com"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F5C7A] text-white text-sm font-bold rounded-xl hover:bg-[#0D4D66] transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    <span>ইমেইলে জানান</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feedback Section */}
        <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => toggleMainSection("feedback")}
            className="w-full flex items-center justify-between p-5 sm:p-6 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shrink-0">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="text-left">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">
                  মতামত ও ফিডব্যাক
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  সিস্টেমের উন্নয়নে আপনার মূল্যবান পরামর্শ দিন
                </p>
              </div>
            </div>
            <div
              className={clsx(
                "w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 transition-transform duration-300 shrink-0",
                openMainSection === "feedback" && "rotate-180"
              )}
            >
              <ChevronDown className="w-5 h-5" />
            </div>
          </button>

          <div
            className={clsx(
              "grid transition-all duration-300 ease-in-out",
              openMainSection === "feedback"
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            )}
          >
            <div className="overflow-hidden">
              <div className="p-5 sm:p-6 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                  আমরা সবসময় সিস্টেমকে আরও উন্নত করার চেষ্টা করছি। নতুন কোনো ফিচার প্রয়োজন হলে বা কোনো পরামর্শ থাকলে আমাদের ইমেইল করে জানাতে পারেন।
                </p>
                <a
                  href="mailto:shibbir.ahma.2025@gmail.com?subject=মতামত ও ফিডব্যাক"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F5C7A] text-white text-sm font-bold rounded-xl hover:bg-[#0D4D66] transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  <span>মতামত পাঠান (Email)</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Section */}
        <div className="bg-white dark:bg-[#111C2E] rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => toggleMainSection("contact")}
            className="w-full flex items-center justify-between p-5 sm:p-6 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center shrink-0">
                <Phone className="w-6 h-6" />
              </div>
              <div className="text-left">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100">
                  যোগাযোগ
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  সাপোর্ট টিমের সাথে সরাসরি যোগাযোগ করুন
                </p>
              </div>
            </div>
            <div
              className={clsx(
                "w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 transition-transform duration-300 shrink-0",
                openMainSection === "contact" && "rotate-180"
              )}
            >
              <ChevronDown className="w-5 h-5" />
            </div>
          </button>

          <div
            className={clsx(
              "grid transition-all duration-300 ease-in-out",
              openMainSection === "contact"
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            )}
          >
            <div className="overflow-hidden">
              <div className="p-5 sm:p-6 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                    <div className="w-10 h-10 bg-white dark:bg-[#111C2E] rounded-full flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-700 text-[#0F5C7A] dark:text-teal-400 shrink-0">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1.5">
                        হটলাইন / WhatsApp
                      </p>
                      <WhatsAppSupportButton
                        variant="badge"
                        label="মেসেজ দিন"
                        className="mb-1.5"
                      />
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        সকাল ৯টা থেকে রাত ৮টা
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                    <div className="w-10 h-10 bg-white dark:bg-[#111C2E] rounded-full flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-700 text-[#0F5C7A] dark:text-teal-400 shrink-0">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        ইমেইল
                      </p>
                      <p className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base mt-0.5 break-all">
                        shibbir.ahma.2025@gmail.com
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                        যেকোনো সময়
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <CsvImportInstructionsModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
      />
    </div>
  );
};

export default Help;

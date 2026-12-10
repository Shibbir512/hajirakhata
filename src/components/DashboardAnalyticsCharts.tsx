import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart3, TrendingUp, PieChart as PieChartIcon } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import clsx from "clsx";
import { toBengaliNumber } from "../utils/dateFormatter";

export interface WeeklyChartDatum {
  name: string;
  fullDateLabel: string;
  Present: number;
  Absent: number;
  Leave: number;
}

interface DashboardAnalyticsChartsProps {
  chartData: WeeklyChartDatum[];
  totalStudents: number;
  presentToday: number;
  absentToday: number;
  leavesOnToday: number;
  isDark: boolean;
}

type ChartMode = "bar" | "area";
type SeriesKey = "Present" | "Absent" | "Leave";

interface CustomTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  payload?: WeeklyChartDatum;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  isDark: boolean;
}

const SERIES_META: Record<
  SeriesKey,
  {
    label: string;
    swatchGradient: string;
    stroke: string;
    textTone: string;
  }
> = {
  Present: {
    label: "উপস্থিত",
    swatchGradient: "from-emerald-400 via-emerald-500 to-teal-600",
    stroke: "#10B981",
    textTone: "text-emerald-600 dark:text-emerald-400",
  },
  Absent: {
    label: "অনুপস্থিত",
    swatchGradient: "from-rose-400 via-rose-500 to-red-600",
    stroke: "#F43F5E",
    textTone: "text-rose-600 dark:text-rose-400",
  },
  Leave: {
    label: "ছুটি",
    swatchGradient: "from-sky-400 via-indigo-500 to-indigo-600",
    stroke: "#6366F1",
    textTone: "text-indigo-600 dark:text-indigo-400",
  },
};

const WeeklyTooltip: React.FC<CustomTooltipProps> = ({ active, payload, isDark }) => {
  if (!active || !payload || payload.length === 0) return null;

  const row = payload[0]?.payload;
  const totalMarked = (row?.Present || 0) + (row?.Absent || 0) + (row?.Leave || 0);
  const attendancePct =
    totalMarked > 0 ? Math.round(((row?.Present || 0) / totalMarked) * 100) : 0;

  return (
    <div
      className={clsx(
        "min-w-[190px] rounded-2xl p-3.5 shadow-xl backdrop-blur-md border transition-all duration-150",
        isDark
          ? "bg-slate-900/95 border-slate-700/80 text-slate-100 shadow-black/40"
          : "bg-white/95 border-slate-200/90 text-slate-800 shadow-slate-900/10"
      )}
    >
      <div className="flex items-center justify-between gap-3 pb-2 mb-2 border-b border-slate-200/70 dark:border-slate-700/70">
        <span className="text-[13px] font-bold tracking-tight">
          {row?.fullDateLabel || row?.name}
        </span>
        {totalMarked > 0 && (
          <span className="text-[11.5px] font-bold tabular-nums text-teal-600 dark:text-teal-400">
            {toBengaliNumber(attendancePct)}%
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {payload.map((entry) => {
          const key = entry.dataKey as SeriesKey;
          const meta = SERIES_META[key];
          if (!meta) return null;
          return (
            <div key={key} className="flex items-center justify-between gap-4 text-[12.5px]">
              <div className="flex items-center gap-2">
                <span
                  className={clsx(
                    "w-2.5 h-2.5 rounded-full bg-gradient-to-br shrink-0",
                    meta.swatchGradient
                  )}
                />
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  {meta.label}
                </span>
              </div>
              <span className="font-bold tabular-nums">
                {toBengaliNumber(entry.value ?? 0)} জন
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface DonutTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: {
      key: string;
      name: string;
      value: number;
      pct: number;
      swatch: string;
    };
  }>;
  isDark: boolean;
}

const DonutTooltip: React.FC<DonutTooltipProps> = ({ active, payload, isDark }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div
      className={clsx(
        "rounded-xl px-3.5 py-2.5 shadow-xl backdrop-blur-md border text-[12.5px]",
        isDark
          ? "bg-slate-900/95 border-slate-700/80 text-slate-100"
          : "bg-white/95 border-slate-200/90 text-slate-800"
      )}
    >
      <div className="flex items-center gap-2 mb-0.5">
        <span className={clsx("w-2.5 h-2.5 rounded-full bg-gradient-to-br", item.swatch)} />
        <span className="font-bold">{item.name}</span>
      </div>
      <div className="text-slate-500 dark:text-slate-400 tabular-nums">
        {toBengaliNumber(item.value)} জন · {toBengaliNumber(item.pct)}%
      </div>
    </div>
  );
};

const DashboardAnalyticsCharts: React.FC<DashboardAnalyticsChartsProps> = ({
  chartData,
  totalStudents,
  presentToday,
  absentToday,
  leavesOnToday,
  isDark,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>("bar");
  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    Present: true,
    Absent: true,
    Leave: true,
  });
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null);

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount === 1) {
        return prev; // Keep at least one series visible
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const weeklySummary = useMemo(() => {
    let totalPresent = 0;
    let totalMarked = 0;
    chartData.forEach((d) => {
      totalPresent += d.Present;
      totalMarked += d.Present + d.Absent + d.Leave;
    });
    const avgRate = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : 0;
    return { totalPresent, totalMarked, avgRate };
  }, [chartData]);

  const unmarkedToday = Math.max(0, totalStudents - (presentToday + absentToday + leavesOnToday));
  const todayMarkedTotal = presentToday + absentToday + leavesOnToday;
  const todayRate =
    todayMarkedTotal > 0 ? Math.round((presentToday / todayMarkedTotal) * 100) : 0;

  const donutBreakdown = useMemo(() => {
    const denom = totalStudents > 0 ? totalStudents : Math.max(todayMarkedTotal, 1);
    return [
      {
        key: "present",
        name: "উপস্থিত",
        value: presentToday,
        pct: Math.round((presentToday / denom) * 100),
        fillUrl: "url(#donutPresentGrad)",
        swatch: "from-emerald-400 to-teal-600",
        barGradient: "bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500",
      },
      {
        key: "absent",
        name: "অনুপস্থিত",
        value: absentToday,
        pct: Math.round((absentToday / denom) * 100),
        fillUrl: "url(#donutAbsentGrad)",
        swatch: "from-rose-400 to-red-600",
        barGradient: "bg-gradient-to-r from-rose-400 via-rose-500 to-red-500",
      },
      {
        key: "leave",
        name: "ছুটি",
        value: leavesOnToday,
        pct: Math.round((leavesOnToday / denom) * 100),
        fillUrl: "url(#donutLeaveGrad)",
        swatch: "from-sky-400 to-indigo-600",
        barGradient: "bg-gradient-to-r from-sky-400 via-indigo-500 to-indigo-600",
      },
      {
        key: "unmarked",
        name: "হাজিরা বাকি",
        value: unmarkedToday,
        pct: Math.round((unmarkedToday / denom) * 100),
        fillUrl: "url(#donutPendingGrad)",
        swatch: isDark ? "from-slate-500 to-slate-700" : "from-slate-300 to-slate-400",
        barGradient: isDark
          ? "bg-gradient-to-r from-slate-600 to-slate-500"
          : "bg-gradient-to-r from-slate-300 to-slate-400",
      },
    ];
  }, [presentToday, absentToday, leavesOnToday, unmarkedToday, totalStudents, todayMarkedTotal, isDark]);

  const activeDonutData = useMemo(
    () => donutBreakdown.filter((item) => item.value > 0),
    [donutBreakdown]
  );

  const axisTickColor = isDark ? "#94A3B8" : "#64748B";
  const gridStroke = isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(148, 163, 184, 0.22)";

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* 1. Weekly Attendance Trend (Bar / Area Switcher) */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="xl:col-span-8 bg-white dark:bg-[#111C2E] rounded-[22px] p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.3)] border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between transition-colors"
      >
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h3 className="text-[17px] sm:text-[18px] font-bold text-slate-900 dark:text-white tracking-tight">
              সাপ্তাহিক হাজিরার প্রবণতা
            </h3>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              গত ৭ দিনের পরিসংখ্যান
              {weeklySummary.totalMarked > 0 && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <span className="font-semibold text-teal-600 dark:text-teal-400">
                    গড় উপস্থিতি {toBengaliNumber(weeklySummary.avgRate)}%
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Interactive Chart Mode Switcher */}
          <div
            role="tablist"
            aria-label="গ্রাফের ধরন পরিবর্তন"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 self-start sm:self-auto shrink-0"
          >
            {(
              [
                { id: "bar", label: "বার চার্ট", icon: BarChart3 },
                { id: "area", label: "এরিয়া ট্রেন্ড", icon: TrendingUp },
              ] as const
            ).map((tab) => {
              const isActive = chartMode === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setChartMode(tab.id)}
                  className={clsx(
                    "relative px-3 py-1.5 rounded-lg text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                    isActive
                      ? "text-white"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="dashboardChartModePill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#0F5C7A] to-[#14B8A6] shadow-sm"
                    />
                  )}
                  <TabIcon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Legend Series Toggles */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          {(["Present", "Absent", "Leave"] as SeriesKey[]).map((key) => {
            const meta = SERIES_META[key];
            const enabled = visibleSeries[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleSeries(key)}
                aria-pressed={enabled}
                className={clsx(
                  "flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0",
                  enabled
                    ? "bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    : "opacity-45 hover:opacity-75 text-slate-500 dark:text-slate-400"
                )}
              >
                <span
                  className={clsx(
                    "w-3 h-3 rounded-full bg-gradient-to-br transition-transform duration-200",
                    meta.swatchGradient,
                    enabled ? "scale-100 shadow-sm" : "scale-75"
                  )}
                />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        {/* Animated Chart Container */}
        <div className="h-[290px] sm:h-[310px] w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={chartMode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full"
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                {chartMode === "bar" ? (
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 8, left: -12, bottom: 2 }}
                    barGap={6}
                    barCategoryGap="22%"
                  >
                    <defs>
                      <linearGradient id="presentBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34D399" stopOpacity={1} />
                        <stop offset="55%" stopColor="#10B981" stopOpacity={0.96} />
                        <stop offset="100%" stopColor="#0F766E" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id="absentBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FDA4AF" stopOpacity={1} />
                        <stop offset="50%" stopColor="#F43F5E" stopOpacity={0.96} />
                        <stop offset="100%" stopColor="#BE123C" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id="leaveBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7DD3FC" stopOpacity={1} />
                        <stop offset="55%" stopColor="#6366F1" stopOpacity={0.96} />
                        <stop offset="100%" stopColor="#4338CA" stopOpacity={0.9} />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      strokeDasharray="4 4"
                      vertical={false}
                      stroke={gridStroke}
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisTickColor, fontSize: 12, fontWeight: 600 }}
                      dy={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      tickFormatter={(val) => toBengaliNumber(val)}
                      tick={{ fill: axisTickColor, fontSize: 12, fontWeight: 500 }}
                    />
                    <Tooltip
                      content={<WeeklyTooltip isDark={isDark} />}
                      cursor={{
                        fill: isDark ? "rgba(20, 184, 166, 0.08)" : "rgba(15, 92, 122, 0.05)",
                        radius: 10,
                      }}
                    />

                    {visibleSeries.Present && (
                      <Bar
                        dataKey="Present"
                        name="উপস্থিত"
                        fill="url(#presentBarGrad)"
                        radius={[9, 9, 3, 3]}
                        maxBarSize={28}
                        isAnimationActive={true}
                        animationBegin={0}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Absent && (
                      <Bar
                        dataKey="Absent"
                        name="অনুপস্থিত"
                        fill="url(#absentBarGrad)"
                        radius={[9, 9, 3, 3]}
                        maxBarSize={28}
                        isAnimationActive={true}
                        animationBegin={110}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Leave && (
                      <Bar
                        dataKey="Leave"
                        name="ছুটি"
                        fill="url(#leaveBarGrad)"
                        radius={[9, 9, 3, 3]}
                        maxBarSize={28}
                        isAnimationActive={true}
                        animationBegin={220}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    )}
                  </BarChart>
                ) : (
                  <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 12, left: -12, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="presentAreaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity={0.38} />
                        <stop offset="60%" stopColor="#14B8A6" stopOpacity={0.14} />
                        <stop offset="100%" stopColor="#0F766E" stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="absentAreaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F43F5E" stopOpacity={0.32} />
                        <stop offset="60%" stopColor="#FB7185" stopOpacity={0.1} />
                        <stop offset="100%" stopColor="#BE123C" stopOpacity={0.01} />
                      </linearGradient>
                      <linearGradient id="leaveAreaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366F1" stopOpacity={0.32} />
                        <stop offset="60%" stopColor="#818CF8" stopOpacity={0.1} />
                        <stop offset="100%" stopColor="#4338CA" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      strokeDasharray="4 4"
                      vertical={false}
                      stroke={gridStroke}
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisTickColor, fontSize: 12, fontWeight: 600 }}
                      dy={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      tickFormatter={(val) => toBengaliNumber(val)}
                      tick={{ fill: axisTickColor, fontSize: 12, fontWeight: 500 }}
                    />
                    <Tooltip
                      content={<WeeklyTooltip isDark={isDark} />}
                      cursor={{
                        stroke: isDark ? "#2DD4BF" : "#0F5C7A",
                        strokeWidth: 1.5,
                        strokeDasharray: "4 4",
                      }}
                    />

                    {visibleSeries.Present && (
                      <Area
                        type="monotone"
                        dataKey="Present"
                        name="উপস্থিত"
                        stroke="#10B981"
                        strokeWidth={3}
                        fill="url(#presentAreaFill)"
                        dot={{ r: 3.5, fill: "#10B981", strokeWidth: 2, stroke: isDark ? "#111C2E" : "#FFFFFF" }}
                        activeDot={{ r: 6, fill: "#14B8A6", strokeWidth: 2.5, stroke: isDark ? "#111C2E" : "#FFFFFF" }}
                        isAnimationActive={true}
                        animationBegin={0}
                        animationDuration={900}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Absent && (
                      <Area
                        type="monotone"
                        dataKey="Absent"
                        name="অনুপস্থিত"
                        stroke="#F43F5E"
                        strokeWidth={2.75}
                        fill="url(#absentAreaFill)"
                        dot={{ r: 3.5, fill: "#F43F5E", strokeWidth: 2, stroke: isDark ? "#111C2E" : "#FFFFFF" }}
                        activeDot={{ r: 6, fill: "#FB7185", strokeWidth: 2.5, stroke: isDark ? "#111C2E" : "#FFFFFF" }}
                        isAnimationActive={true}
                        animationBegin={120}
                        animationDuration={900}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Leave && (
                      <Area
                        type="monotone"
                        dataKey="Leave"
                        name="ছুটি"
                        stroke="#6366F1"
                        strokeWidth={2.5}
                        fill="url(#leaveAreaFill)"
                        dot={{ r: 3.5, fill: "#6366F1", strokeWidth: 2, stroke: isDark ? "#111C2E" : "#FFFFFF" }}
                        activeDot={{ r: 6, fill: "#818CF8", strokeWidth: 2.5, stroke: isDark ? "#111C2E" : "#FFFFFF" }}
                        isAnimationActive={true}
                        animationBegin={240}
                        animationDuration={900}
                        animationEasing="ease-out"
                      />
                    )}
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.section>

      {/* 2. Today's Distribution Donut Card */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        className="xl:col-span-4 bg-white dark:bg-[#111C2E] rounded-[22px] p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.3)] border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between transition-colors"
      >
        <div className="mb-2">
          <h3 className="text-[17px] sm:text-[18px] font-bold text-slate-900 dark:text-white tracking-tight">
            আজকের উপস্থিতির অনুপাত
          </h3>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            মোট সক্রিয় শিক্ষার্থী {toBengaliNumber(totalStudents)} জন
          </p>
        </div>

        {/* Donut Ring with Center Metric */}
        {activeDonutData.length > 0 ? (
          <div className="relative h-[205px] w-full my-1">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <PieChart>
                <defs>
                  <linearGradient id="donutPresentGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#0D9488" />
                  </linearGradient>
                  <linearGradient id="donutAbsentGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FB7185" />
                    <stop offset="100%" stopColor="#E11D48" />
                  </linearGradient>
                  <linearGradient id="donutLeaveGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#60A5FA" />
                    <stop offset="100%" stopColor="#4F46E5" />
                  </linearGradient>
                  <linearGradient id="donutPendingGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={isDark ? "#475569" : "#CBD5E1"} />
                    <stop offset="100%" stopColor={isDark ? "#334155" : "#94A3B8"} />
                  </linearGradient>
                </defs>
                <Tooltip content={<DonutTooltip isDark={isDark} />} />
                <Pie
                  data={activeDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="64%"
                  outerRadius="88%"
                  paddingAngle={activeDonutData.length > 1 ? 4 : 0}
                  cornerRadius={8}
                  stroke="none"
                  isAnimationActive={true}
                  animationBegin={100}
                  animationDuration={950}
                  animationEasing="ease-out"
                  onMouseEnter={(_, index) => {
                    setHoveredSliceKey(activeDonutData[index]?.key ?? null);
                  }}
                  onMouseLeave={() => setHoveredSliceKey(null)}
                >
                  {activeDonutData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.fillUrl}
                      opacity={
                        hoveredSliceKey && hoveredSliceKey !== entry.key ? 0.42 : 1
                      }
                      style={{
                        transition: "opacity 200ms ease, transform 200ms ease",
                        cursor: "pointer",
                      }}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Center KPI Callout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
              <motion.span
                key={todayRate}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35 }}
                className="text-[28px] font-extrabold leading-none tabular-nums bg-gradient-to-r from-[#0F5C7A] via-teal-600 to-emerald-500 dark:from-teal-300 dark:via-emerald-300 dark:to-cyan-300 bg-clip-text text-transparent"
              >
                {toBengaliNumber(todayRate)}%
              </motion.span>
              <span className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                আজকের উপস্থিতি
              </span>
            </div>
          </div>
        ) : (
          <div className="h-[205px] flex flex-col items-center justify-center text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2.5">
              <PieChartIcon className="w-6 h-6" />
            </div>
            <p className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
              এখনও কোনো শিক্ষার্থীর ডেটা নেই
            </p>
          </div>
        )}

        {/* Animated Gradient Breakdown Rows */}
        <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          {donutBreakdown.map((item) => {
            const isDimmed = hoveredSliceKey !== null && hoveredSliceKey !== item.key;
            return (
              <div
                key={item.key}
                onMouseEnter={() => setHoveredSliceKey(item.key)}
                onMouseLeave={() => setHoveredSliceKey(null)}
                className={clsx(
                  "transition-opacity duration-200 cursor-default",
                  isDimmed ? "opacity-45" : "opacity-100"
                )}
              >
                <div className="flex items-center justify-between text-[12.5px] mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={clsx(
                        "w-2.5 h-2.5 rounded-full bg-gradient-to-br shrink-0",
                        item.swatch
                      )}
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {toBengaliNumber(item.value)}
                    </span>
                    <span className="text-[11.5px] text-slate-400 dark:text-slate-500 w-9 text-right">
                      {toBengaliNumber(item.pct)}%
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(0, item.pct))}%` }}
                    transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                    className={clsx("h-full rounded-full", item.barGradient)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
};

export default DashboardAnalyticsCharts;

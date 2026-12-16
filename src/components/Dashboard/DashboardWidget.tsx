import React, { useId } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Language } from '../../i18n/translations';

export interface SparklineDataPoint {
  timestamp: string;
  value: number;
  secondaryValue?: number;
  secondaryLabel?: string;
  label?: string;
  isLive?: boolean;
}

export type WidgetColorTheme = 'emerald' | 'blue' | 'amber' | 'rose';

export interface DashboardWidgetProps {
  id: string;
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  trendDelta: number;
  trendUnit?: string;
  trendLabel: string;
  invertTrendColor?: boolean;
  theme: WidgetColorTheme;
  icon: React.ReactNode;
  badgeText?: string;
  badgeVariant?: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
  pulsingBadge?: boolean;
  sparklineData: SparklineDataPoint[];
  valueFormatter?: (val: number) => string;
  footerContent?: React.ReactNode;
  actionLabel?: string;
  onActionClick?: () => void;
  lang: Language;
}

const THEME_CONFIG: Record<
  WidgetColorTheme,
  {
    stroke: string;
    gradientTop: string;
    gradientBottom: string;
    valueText: string;
    iconBg: string;
    iconText: string;
    actionHover: string;
    actionText: string;
    dotColor: string;
  }
> = {
  emerald: {
    stroke: '#10b981',
    gradientTop: '#10b981',
    gradientBottom: '#10b981',
    valueText: 'text-slate-900 dark:text-white',
    iconBg: 'bg-emerald-500/10 border-emerald-500/20',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    actionHover: 'hover:bg-emerald-50/70 dark:hover:bg-slate-800/90 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-500/40',
    actionText: 'text-emerald-600 dark:text-emerald-400',
    dotColor: 'bg-emerald-500',
  },
  blue: {
    stroke: '#3b82f6',
    gradientTop: '#3b82f6',
    gradientBottom: '#06b6d4',
    valueText: 'text-slate-900 dark:text-white',
    iconBg: 'bg-blue-500/10 border-blue-500/20',
    iconText: 'text-blue-600 dark:text-blue-400',
    actionHover: 'hover:bg-blue-50/70 dark:hover:bg-slate-800/90 border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-500/40',
    actionText: 'text-blue-600 dark:text-blue-400',
    dotColor: 'bg-blue-500',
  },
  amber: {
    stroke: '#f59e0b',
    gradientTop: '#f59e0b',
    gradientBottom: '#fbbf24',
    valueText: 'text-slate-900 dark:text-white',
    iconBg: 'bg-amber-500/10 border-amber-500/20',
    iconText: 'text-amber-600 dark:text-amber-400',
    actionHover: 'hover:bg-amber-50/70 dark:hover:bg-slate-800/90 border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-500/40',
    actionText: 'text-amber-600 dark:text-amber-400',
    dotColor: 'bg-amber-500',
  },
  rose: {
    stroke: '#f43f5e',
    gradientTop: '#f43f5e',
    gradientBottom: '#e11d48',
    valueText: 'text-rose-600 dark:text-rose-400',
    iconBg: 'bg-rose-500/10 border-rose-500/20',
    iconText: 'text-rose-600 dark:text-rose-400',
    actionHover: 'hover:bg-rose-50/70 dark:hover:bg-slate-800/90 border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-500/40',
    actionText: 'text-rose-600 dark:text-rose-400',
    dotColor: 'bg-rose-500',
  },
};

const BADGE_STYLES: Record<NonNullable<DashboardWidgetProps['badgeVariant']>, string> = {
  emerald:
    'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  blue:
    'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30',
  amber:
    'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  rose:
    'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/35',
  slate:
    'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export const DashboardWidget: React.FC<DashboardWidgetProps> = ({
  id,
  title,
  value,
  unit,
  subtitle,
  trendDelta,
  trendUnit = '%',
  trendLabel,
  invertTrendColor = false,
  theme,
  icon,
  badgeText,
  badgeVariant,
  pulsingBadge = false,
  sparklineData,
  valueFormatter,
  footerContent,
  actionLabel,
  onActionClick,
  lang,
}) => {
  const rawGradientId = useId();
  const gradientId = `sparkline-grad-${id}-${rawGradientId.replace(/:/g, '')}`;
  const themeStyles = THEME_CONFIG[theme];
  const resolvedBadgeVariant = badgeVariant || theme;

  // Determine semantic trend color
  const isPositiveDelta = trendDelta > 0;
  const isZeroDelta = trendDelta === 0;
  const isGoodTrend = invertTrendColor ? trendDelta <= 0 : trendDelta >= 0;

  const trendColorClass = isZeroDelta
    ? 'text-slate-500 dark:text-slate-400'
    : isGoodTrend
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400';

  // Calculate min/max for domain padding so flat or subtle curves still render cleanly
  const values = sparklineData.map((d) => d.value);
  const minVal = values.length > 0 ? Math.min(...values) : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 100;
  const domainMin = Math.max(0, Math.floor(minVal * 0.85));
  const domainMax = maxVal === 0 ? 5 : Math.ceil(maxVal * 1.1 + 1);

  return (
    <div
      data-testid={`dashboard-widget-${id}`}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-xs dark:shadow-xl flex flex-col justify-between transition-all group relative overflow-hidden"
    >
      {/* Top Section: Header + Readout */}
      <div>
        {/* Row 1: Title & Live Status Badge */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${themeStyles.iconBg} ${themeStyles.iconText}`}
            >
              {icon}
            </div>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              {title}
            </span>
          </div>

          {badgeText && (
            <span
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border flex items-center gap-1.5 shrink-0 ${BADGE_STYLES[resolvedBadgeVariant]}`}
            >
              {pulsingBadge && (
                <span className={`w-1.5 h-1.5 rounded-full ${themeStyles.dotColor} animate-pulse`} />
              )}
              <span>{badgeText}</span>
            </span>
          )}
        </div>

        {/* Row 2: Primary Tabular Metric & Delta */}
        <div className="mt-3 flex items-baseline justify-between gap-2 flex-wrap">
          <div className="flex items-baseline gap-2">
            <span
              className={`text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight ${themeStyles.valueText}`}
            >
              {value}
            </span>
            {unit && (
              <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                {unit}
              </span>
            )}
          </div>

          {/* Trend Delta Indicator */}
          <div className="flex items-center gap-1 text-[11px] font-mono tabular-nums">
            <span className={`inline-flex items-center gap-0.5 font-bold ${trendColorClass}`}>
              {isZeroDelta ? (
                <Minus className="w-3 h-3" />
              ) : isPositiveDelta ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {isPositiveDelta ? `+${trendDelta}` : `${trendDelta}`}
              {trendUnit}
            </span>
            <span className="text-slate-400 dark:text-slate-500 text-[10px]">{trendLabel}</span>
          </div>
        </div>

        {subtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
            {subtitle}
          </p>
        )}

        {/* Row 3: Smooth Recharts Gradient Area Sparkline */}
        <div className="w-full h-20 mt-2.5 -mx-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={sparklineData}
              margin={{ top: 6, right: 6, left: 6, bottom: 2 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={themeStyles.gradientTop} stopOpacity={0.32} />
                  <stop offset="95%" stopColor={themeStyles.gradientBottom} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="timestamp" hide />
              <YAxis domain={[domainMin, domainMax]} hide />
              <Tooltip
                cursor={{
                  stroke: themeStyles.stroke,
                  strokeWidth: 1,
                  strokeDasharray: '3 3',
                }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const point = payload[0].payload as SparklineDataPoint;
                  const formattedValue = valueFormatter
                    ? valueFormatter(point.value)
                    : `${point.value}${unit ? ` ${unit}` : ''}`;

                  return (
                    <div className="bg-slate-900/95 dark:bg-slate-950/95 border border-slate-700/80 rounded-xl px-2.5 py-2 shadow-xl text-white text-[11px] font-mono backdrop-blur-md z-50 min-w-[130px]">
                      <div className="flex items-center justify-between gap-3 text-slate-400 text-[10px] pb-1 mb-1 border-b border-slate-800">
                        <span className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${themeStyles.dotColor} ${
                              point.isLive ? 'animate-ping' : ''
                            }`}
                          />
                          <span>{point.timestamp}</span>
                        </span>
                        {point.isLive && (
                          <span className="text-[9px] font-bold text-emerald-400 uppercase">
                            LIVE
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-slate-300 font-sans text-[10px]">
                          {point.label || title}:
                        </span>
                        <span className="font-bold text-white tabular-nums">
                          {formattedValue}
                        </span>
                      </div>
                      {point.secondaryValue !== undefined && point.secondaryLabel && (
                        <div className="flex items-baseline justify-between gap-2 mt-0.5 text-[10px] text-slate-400">
                          <span className="font-sans">{point.secondaryLabel}:</span>
                          <span className="tabular-nums font-semibold text-slate-200">
                            {point.secondaryValue}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={themeStyles.stroke}
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
                activeDot={{
                  r: 4,
                  strokeWidth: 2,
                  stroke: '#ffffff',
                  fill: themeStyles.stroke,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Section: Custom Breakdown + Action Button */}
      <div className="mt-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
        {footerContent && <div>{footerContent}</div>}

        {actionLabel && onActionClick && (
          <button
            type="button"
            onClick={onActionClick}
            className={`w-full py-1.5 px-3 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${themeStyles.actionHover} ${themeStyles.actionText}`}
          >
            <span className="truncate">{actionLabel}</span>
            <ArrowUpRight
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                lang === 'ar'
                  ? 'group-hover:-translate-x-0.5 group-hover:-translate-y-0.5'
                  : 'group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
              }`}
            />
          </button>
        )}
      </div>
    </div>
  );
};

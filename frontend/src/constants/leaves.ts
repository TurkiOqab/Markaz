import type { LeaveType } from "../types/models";

export const LEAVE_TYPES: LeaveType[] = [
  "اعتيادية",
  "مرضية",
  "عرضية",
  "أبوة",
  "وفاة",
];

export const ANNUAL_QUOTA = 30;

interface BadgeStyle {
  pill: string;
  bar: string;
}

export const LEAVE_TYPE_BADGE: Record<LeaveType, BadgeStyle> = {
  اعتيادية: {
    pill: "bg-brand-50 text-brand-700 ring-brand-200",
    bar: "bg-brand-500",
  },
  مرضية: {
    pill: "bg-rose-50 text-rose-700 ring-rose-200",
    bar: "bg-rose-500",
  },
  عرضية: {
    pill: "bg-sky-50 text-sky-700 ring-sky-200",
    bar: "bg-sky-500",
  },
  أبوة: {
    pill: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    bar: "bg-indigo-500",
  },
  وفاة: {
    pill: "bg-slate-100 text-slate-700 ring-slate-300",
    bar: "bg-slate-500",
  },
};

export function leaveBadgeClasses(type: LeaveType): string {
  return LEAVE_TYPE_BADGE[type].pill;
}

export function leaveBarColor(type: LeaveType): string {
  return LEAVE_TYPE_BADGE[type].bar;
}

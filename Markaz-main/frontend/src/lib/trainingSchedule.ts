// Shared training topics + schedule helpers (used by the Training page and the
// dashboard "training this week" card so they stay in sync). Design-only/mock.

export interface TopicInfo {
  title: string;
  details: string;
  equipment: string[];
}

export const TOPICS: TopicInfo[] = [
  {
    title: "الإنقاذ من المرتفعات",
    details: "تدريب على تقنيات الإنزال بالحبال وتأمين الضحية والإخلاء من الأماكن المرتفعة.",
    equipment: ["حبال إنقاذ", "خوذ", "أحزمة أمان", "بكرات وكلابات"],
  },
  {
    title: "إطفاء حرائق المباني",
    details: "محاكاة إخماد حريق داخل مبنى متعدد الطوابق مع التهوية والبحث والإنقاذ.",
    equipment: ["خراطيم وقاذفات", "أجهزة تنفس مستقل", "بدلات إطفاء", "كاشف حراري"],
  },
  {
    title: "الإسعافات الأولية والإنعاش",
    details: "تدريب على الإنعاش القلبي الرئوي والتعامل مع الإصابات والنزيف.",
    equipment: ["حقيبة إسعاف", "جهاز صدمات AED", "نقالة", "جبائر"],
  },
  {
    title: "التعامل مع المواد الخطرة",
    details: "التعرف على المواد الكيميائية وطرق الاحتواء والتطهير وحماية الفريق.",
    equipment: ["بدلات واقية", "أجهزة كشف الغازات", "حاويات احتواء"],
  },
  {
    title: "الإنقاذ من المركبات",
    details: "فتح المركبات المحطّمة وإخراج المصابين بأمان باستخدام أدوات القطع.",
    equipment: ["مقصات هيدروليكية", "موسعات", "وسائد رفع", "أسافين تثبيت"],
  },
];

export const FITNESS_INFO: TopicInfo = {
  title: "لياقة بدنية",
  details: "تمارين قدرة تحمّل ولياقة بدنية للحفاظ على الجاهزية العملياتية.",
  equipment: ["مضمار جري", "أثقال", "حواجز تدريب"],
};

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export interface WeekSlot {
  day: string;
  dateLabel: string;
  type: "التدريب على رأس العمل" | "لياقة";
}
export interface CurrentWeekTraining {
  rangeLabel: string;
  topic: TopicInfo; // the week's shared on-the-job topic
  slots: WeekSlot[];
}

// The on-the-job topic is one per week (Sunday-start row), matching TrainingPage.
export function currentWeekTraining(base: Date = new Date()): CurrentWeekTraining {
  const sunday = new Date(base);
  sunday.setDate(base.getDate() - base.getDay());

  const firstDow = new Date(sunday.getFullYear(), sunday.getMonth(), 1).getDay();
  const weekIndex = Math.floor((sunday.getDate() - 1 + firstDow) / 7);
  const topic = TOPICS[weekIndex % TOPICS.length];

  const slot = (offset: number, type: WeekSlot["type"]): WeekSlot => {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + offset);
    return { day: DAYS[d.getDay()], dateLabel: `${d.getDate()} ${MONTHS[d.getMonth()]}`, type };
  };
  const slots: WeekSlot[] = [
    slot(0, "التدريب على رأس العمل"),
    slot(1, "التدريب على رأس العمل"),
    slot(2, "التدريب على رأس العمل"),
    slot(5, "لياقة"),
  ];

  const sat = new Date(sunday);
  sat.setDate(sunday.getDate() + 6);
  const rangeLabel = `${sunday.getDate()} - ${sat.getDate()} ${MONTHS[sat.getMonth()]}`;

  return { rangeLabel, topic, slots };
}

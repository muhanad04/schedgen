import { createSignal } from 'solid-js';
import { store, stored } from './storage.ts';

export type Lang = 'en' | 'ar';

const en = {
  // Search
  forSqu: 'for SQU',
  add: 'Add a course', none: 'No matching course', clear: 'Clear search', cancel: 'Cancel',
  alternativeTo: 'Or, instead of', requirements: 'University requirements', electives: 'University electives',
  // Courses
  remove: 'Remove', sections: 'Sections', orAdd: 'Or', or: 'or', all: 'All', noneOf: 'None', only: 'Only',
  never: 'Never fits with the others',
  // Degree plans
  plan: 'My plan', noPlan: 'None', from2024: '2024 and after', viewPlan: 'Open the official plan',
  yourRequirements: 'Requirements of your plan',
  role: {
    universityRequirement: 'University requirement', universityElective: 'University elective',
    collegeRequirement: 'College requirement', collegeElective: 'College elective', maybe: 'Possibly a college elective',
    departmentRequirement: 'Department requirement', departmentElective: 'Department elective',
    majorRequirement: 'Major requirement', specializationRequirement: 'Specialization requirement',
  },
  departmentElectives: 'Department electives', collegeElectives: 'College electives',
  maybeElectives: 'Possible college electives, from the 2023 plan',
  // Preferences
  preferences: 'Preferences', daysOff: 'Days off', earliest: 'Earliest class', any: 'Any',
  exams: 'Avoid exam clashes',
  // Timetables
  sort: 'Sort', best: 'Best', fewest: 'Fewest days', late: 'Latest start', gaps: 'Shortest gaps',
  of: 'of', yours: 'Your pick', prev: 'Previous timetable', next: 'Next timetable', timetables: 'All timetables',
  from: 'from', gap: 'gaps', hours: 'h', break: 'free', online: 'Online',
  // Registration
  register: 'Register these', copy: 'Copy sections', copied: 'Copied', noTeacher: 'Instructor not announced',
  exportPdf: 'Export PDF', thisOne: 'This timetable', first: (n: string) => `First ${n} timetables`, every: (n: string) => `All ${n} timetables`, exam: 'Exam', noExam: 'No exam listed',
  examsSameTime: 'Exams at the same time', examsSameDay: 'Exams on the same day',
  // The printed page
  timetable: 'Timetable', course: 'Course', section: 'Section',
  instructor: 'Instructor', classes: 'Classes', finalExam: 'Final exam',
  ifFull: 'If a section is full', madeWith: 'Made with schedgen from the SIS timetable as of',
  notOfficial: 'Not an official SQU document: check SIS before you register.',
  // One class
  back: 'Back', others: 'Sections that fit here',
  keep: 'Keep only this section', hide: 'Rule out this section', allow: 'Allow all sections',
  // States
  start: 'Add a course to start', startSub: 'Every clash-free timetable will appear here.',
  noFit: 'No timetable fits', filtered: 'Your choices leave no section of: ',
  clash: 'These always clash: ',
  combination: 'Each pair fits, but not all of them together. Remove a course.',
  truncated: 'Too many combinations to search them all. Narrow it down with a preference.',
  asOf: 'Data from', loading: 'Loading timetable', retry: 'Reload',
  failed: 'The timetable did not load. Check your connection and reload.',
  light: 'Use light theme', dark: 'Use dark theme',
  day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const ar: typeof en = {
  forSqu: 'لطلبة SQU', add: 'أضف مقرراً', none: 'لا توجد نتائج', clear: 'مسح البحث', cancel: 'إلغاء',
  alternativeTo: 'أو، بدلاً من', requirements: 'متطلبات الجامعة', electives: 'اختياري الجامعة',
  plan: 'خطتي', noPlan: 'بدون', from2024: '2024 وما بعدها', viewPlan: 'فتح الخطة الرسمية',
  yourRequirements: 'متطلبات خطتك',
  role: {
    universityRequirement: 'متطلب جامعة', universityElective: 'اختياري جامعة',
    collegeRequirement: 'متطلب كلية', collegeElective: 'اختياري كلية', maybe: 'ربما اختياري كلية',
    departmentRequirement: 'متطلب قسم', departmentElective: 'اختياري قسم',
    majorRequirement: 'متطلب تخصص', specializationRequirement: 'متطلب تخصص دقيق',
  },
  departmentElectives: 'اختياري القسم', collegeElectives: 'اختياري الكلية',
  maybeElectives: 'اختياري كلية محتمل، من خطة 2023',
  remove: 'إزالة', sections: 'الشعب', orAdd: 'أو', or: 'أو', all: 'الكل', noneOf: 'لا شيء', only: 'فقط',
  never: 'لا يناسب بقية المقررات',
  preferences: 'التفضيلات', daysOff: 'أيام بدون محاضرات', earliest: 'أول محاضرة', any: 'الكل',
  exams: 'تجنب تعارض الاختبارات',
  sort: 'الترتيب', best: 'الأفضل', fewest: 'أقل أيام', late: 'بداية متأخرة', gaps: 'فراغات أقل',
  of: 'من', yours: 'اختيارك', prev: 'الجدول السابق', next: 'الجدول التالي', timetables: 'كل الجداول',
  from: 'يبدأ', gap: 'فراغ', hours: 'س', break: 'فراغ', online: 'عن بعد',
  register: 'سجّل هذه الشعب', copy: 'نسخ الشعب', copied: 'تم النسخ', noTeacher: 'لم يُعلن المحاضر',
  exportPdf: 'تصدير PDF', thisOne: 'هذا الجدول', first: (n: string) => `أول ${n} من الجداول`, every: (n: string) => `كل الجداول (${n})`, exam: 'الاختبار', noExam: 'لا يوجد اختبار مدرج',
  examsSameTime: 'اختبارات في الوقت نفسه', examsSameDay: 'اختبارات في اليوم نفسه',
  timetable: 'الجدول', course: 'المقرر', section: 'الشعبة',
  instructor: 'المحاضر', classes: 'المحاضرات', finalExam: 'الاختبار النهائي',
  ifFull: 'إن امتلأت شعبة', madeWith: 'أُعد بواسطة schedgen من جدول SIS بتاريخ',
  notOfficial: 'ليست وثيقة رسمية من الجامعة: راجع SIS قبل التسجيل.',
  back: 'رجوع', others: 'شعب تناسب هذا الجدول',
  keep: 'الإبقاء على هذه الشعبة فقط', hide: 'استبعاد هذه الشعبة', allow: 'السماح بكل الشعب',
  start: 'أضف مقرراً للبدء', startSub: 'ستظهر هنا كل الجداول الخالية من التعارض.',
  noFit: 'لا يوجد جدول ممكن', filtered: 'اختياراتك لا تُبقي أي شعبة من: ',
  clash: 'هذه المقررات تتعارض دائماً: ',
  combination: 'كل مقررين متوافقان، لكن لا يمكن جمعها كلها. أزل مقرراً.',
  truncated: 'الاحتمالات أكثر من أن تُفحص كلها. ضيّقها بأحد التفضيلات.',
  asOf: 'بيانات', loading: 'جارٍ تحميل الجدول', retry: 'إعادة التحميل',
  failed: 'تعذر تحميل الجدول. تحقق من اتصالك وأعد تحميل الصفحة.',
  light: 'المظهر الفاتح', dark: 'المظهر الداكن',
  day: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
};

export const [lang, setLang] = createSignal<Lang>(
  stored<Lang>('lang', navigator.language.startsWith('ar') ? 'ar' : 'en'),
);
export const t = () => (lang() === 'ar' ? ar : en);
export const switchLang = () => store('lang', setLang(lang() === 'ar' ? 'en' : 'ar'));

/** A day count with the right plural in either language. */
export function dayCount(n: number): string {
  if (lang() !== 'ar') return `${n} ${n === 1 ? 'day' : 'days'}`;
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  return `${n} ${n ? 'أيام' : 'يوم'}`;
}

/** A credit total with the right plural in either language. */
export function creditCount(n: number): string {
  if (lang() !== 'ar') return `${n} ${n === 1 ? 'credit' : 'credits'}`;
  if (n === 1) return 'ساعة معتمدة';
  if (n === 2) return 'ساعتان معتمدتان';
  return `${n} ${n <= 10 ? 'ساعات' : 'ساعة'} معتمدة`;
}

// Making a formatter is slow, and an export asks for thousands of dates.
const formatters = new Map<string, Intl.DateTimeFormat>();

/** A yyyymmdd date in the reader's language, with Western digits like the rest of the page. */
export function formatDate(date: number, options: Intl.DateTimeFormatOptions): string {
  const time = Date.UTC(Math.floor(date / 10000), (Math.floor(date / 100) % 100) - 1, date % 100);
  const key = lang() + JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { ...options, timeZone: 'UTC' });
    formatters.set(key, formatter);
  }
  return formatter.format(time);
}

/** "Fall 2026/2027" as published, or with the Arabic season name. */
export function termName(term: string): string {
  if (lang() !== 'ar') return term;
  return term.replace('Fall', 'خريف').replace('Spring', 'ربيع').replace('Summer', 'صيف');
}

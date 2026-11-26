import type { DocMeta } from '#shared/types';

export const MONTH_LETTERS = 'JFMAMJJASOND';

/** `2026-02.md` → `2026-02`, the path of its page. */
export const slug = (filename: string) => filename.replace(/\.md$/, '');

export function formatPeriod(period: string, opts: Intl.DateTimeFormatOptions) {
    const parts = String(period).split('-');
    if (parts.length < 2) return period;
    const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1);

    return date.toLocaleDateString('en-US', opts);
}

export const formatLong = (period: string) =>
    formatPeriod(period, { month: 'long', year: 'numeric' });
export const formatShort = (period: string) =>
    formatPeriod(period, { month: 'short', year: 'numeric' });
export const formatMonth = (period: string) =>
    formatPeriod(period, { month: 'short' });

export const monthIndex = (period: string) =>
    Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7));

export const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? '' : 's'}`;

/** "Jan to Jul 2026", collapsing the year when both ends share it. Docs come newest first. */
export function periodRange(docs: DocMeta[]) {
    if (docs.length === 0) return '';
    const newest = docs[0].period;
    const oldest = docs[docs.length - 1].period;
    if (newest === oldest) return formatShort(newest);

    const sameYear = newest.slice(0, 4) === oldest.slice(0, 4);
    const from = sameYear
        ? formatPeriod(oldest, { month: 'short' })
        : formatShort(oldest);

    return `${from} to ${formatShort(newest)}`;
}

export type YearGroup = {
    year: string;
    months: DocMeta[];
    total: number;
    peak: DocMeta;
    /** Jan to Dec, undefined where there is no doc. */
    cells: (DocMeta | undefined)[];
};

/** Docs come newest first, so years and the months inside them do too. */
export function groupByYear(docs: DocMeta[]): YearGroup[] {
    const groups = new Map<string, DocMeta[]>();
    for (const d of docs) {
        const year = d.period.slice(0, 4);
        if (!groups.has(year)) groups.set(year, []);
        groups.get(year)!.push(d);
    }
    return [...groups].map(([year, months]) => ({
        year,
        months,
        total: months.reduce((sum, m) => sum + m.itemCount, 0),
        peak: months.reduce((a, b) => (b.itemCount > a.itemCount ? b : a)),
        cells: Array.from({ length: 12 }, (_, i) =>
            months.find((m) => Number(m.period.slice(5, 7)) === i + 1),
        ),
    }));
}

import fs from 'fs';
import path from 'path';

import type { BragDoc, DocMeta, Section } from '#shared/types';

import { env } from './config';
import { BRAG_FILENAME_REGEX, SECTION_NUMBER_REGEX } from './const';
import { parseTokens, renderSection } from './markdown';

type Heading = {
    title: string;
    number: number | null;
    bodyStart: number;
    bodyEnd: number;
};

/**
 * Splits the document at every level-2 heading. Section bodies are sliced from
 * the source by line so each one is rendered as markdown in its own right.
 */
function findSections(raw: string): Heading[] {
    const tokens = parseTokens(raw);
    const lineCount = raw.split('\n').length;
    const headings: Heading[] = [];

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.type !== 'heading_open' || token.tag !== 'h2' || !token.map) {
            continue;
        }

        const heading = tokens[i + 1]?.content?.trim() ?? '';
        const numbered = heading.match(SECTION_NUMBER_REGEX);

        const previous = headings[headings.length - 1];
        if (previous) {
            previous.bodyEnd = token.map[0];
        }

        headings.push({
            title: numbered ? numbered[2].trim() : heading,
            number: numbered ? parseInt(numbered[1], 10) : null,
            bodyStart: token.map[1],
            bodyEnd: lineCount,
        });
    }

    return headings;
}

const ENTITIES: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
};

/** The month's headline: the first sentence of its first entry (skipping empty sections), from the rendered HTML, without markup. */
export function leadOf(sections: Section[]): string {
    const html =
        sections.find((s) => s.type === 'items' && s.content.includes('<li'))
            ?.content ?? '';
    const item = html.match(/<li[^>]*>([\s\S]*?)(?:<ul|<ol|<\/li>)/)?.[1] ?? '';
    const text = item
        .replace(/<[^>]+>/g, '')
        .replace(/&(amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e])
        .replace(/\s+/g, ' ')
        .trim();
    return text.match(/^.+?[.!?](?=\s+[A-Z(]|$)/)?.[0] ?? text;
}

/** Parsed docs by path; an entry is reused until the file's mtime changes. */
const cache = new Map<string, { mtimeMs: number; doc: BragDoc }>();

export function parseBragDoc(filepath: string): BragDoc | null {
    const stat = fs.statSync(filepath, { throwIfNoEntry: false });
    if (!stat) {
        cache.delete(filepath);
        return null;
    }

    const cached = cache.get(filepath);
    if (cached?.mtimeMs === stat.mtimeMs) {
        return cached.doc;
    }

    const raw = fs.readFileSync(filepath, 'utf-8');
    const lines = raw.split('\n');

    const name = env.AUTHOR_NAME;
    const roleMatch = raw.match(/\*\*Role:\*\*\s*(.+?)(?:\n|$)/);
    const periodMatch = raw.match(/\*\*Period:\*\*\s*(.+?)(?:\n|$)/);

    const sections: Section[] = findSections(raw).map((heading, index) => {
        const body = lines
            .slice(heading.bodyStart, heading.bodyEnd)
            .join('\n')
            .trim();

        return {
            number: heading.number ?? index + 1,
            title: heading.title,
            ...renderSection(body),
        };
    });

    const doc = {
        filename: path.basename(filepath),
        title: `Brag Doc — ${name}`,
        name,
        role: roleMatch?.[1].trim() ?? '',
        period: periodMatch?.[1].trim() ?? '',
        sections,
    };
    cache.set(filepath, { mtimeMs: stat.mtimeMs, doc });

    return doc;
}

export function loadAllBrags(bragsDir: string): DocMeta[] {
    if (!fs.existsSync(bragsDir)) {
        fs.mkdirSync(bragsDir, { recursive: true });
        return [];
    }

    const files = fs.readdirSync(bragsDir).filter((f) => f.endsWith('.md'));
    const docs: DocMeta[] = [];

    for (const file of files) {
        const doc = parseBragDoc(path.join(bragsDir, file));
        if (doc) {
            docs.push({
                filename: doc.filename,
                name: doc.name,
                role: doc.role,
                period: doc.period,
                sectionCount: doc.sections.length,
                itemCount: doc.sections.reduce(
                    (sum, section) =>
                        sum + (section.content.match(/<li[ >]/g)?.length ?? 0),
                    0,
                ),
                lead: leadOf(doc.sections),
            });
        }
    }

    return docs.sort((a, b) => b.period.localeCompare(a.period));
}

export function loadBragByFilename(
    bragsDir: string,
    filename: string,
): BragDoc | null {
    if (!BRAG_FILENAME_REGEX.test(filename)) {
        return null;
    }

    const filepath = path.join(bragsDir, filename);
    if (!filepath.endsWith('.md') || !fs.existsSync(filepath)) {
        return null;
    }
    return parseBragDoc(filepath);
}

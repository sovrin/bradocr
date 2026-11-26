export type SectionType = 'items' | 'links';

export type Section = {
    number: number;
    title: string;
    type: SectionType;
    content: string;
};

export type BragDoc = {
    filename: string;
    title: string;
    name: string;
    role: string;
    period: string;
    sections: Section[];
};

export type DocMeta = {
    filename: string;
    name: string;
    role: string;
    period: string;
    sectionCount: number;
    itemCount: number;
    /** First sentence of the first entry of the first list section, as plain text. */
    lead: string;
};

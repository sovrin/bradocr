import type Token from 'markdown-it/lib/token.mjs';

import MarkdownIt from 'markdown-it';

import type { SectionType } from '#shared/types';

/**
 * `html: false` keeps raw HTML in the source escaped rather than passed
 * through, so a brag doc can never inject markup into the page.
 */
const md = new MarkdownIt({
    html: false,
    linkify: true,
    breaks: false,
    typographer: false,
});

const escapeAttr = md.utils.escapeHtml;

function addClass(token: Token, className: string): void {
    const existing = token.attrGet('class');
    token.attrSet('class', existing ? `${existing} ${className}` : className);
}

/** Tags a token type with a class, keeping any renderer rule already set. */
function classify(rule: string, className: string): void {
    const original = md.renderer.rules[rule];

    md.renderer.rules[rule] = (tokens, idx, options, env, self) => {
        addClass(tokens[idx], className);

        return original
            ? original(tokens, idx, options, env, self)
            : self.renderToken(tokens, idx, options);
    };
}

// aequitas styles bare elements; only tables need its component class.
classify('table_open', 'table');

// Ticket keys such as SHAR-195 never break at their hyphen; the match is [A-Z0-9-] only, so the
// already escaped text stays safe.
const renderText = md.renderer.rules.text!;

md.renderer.rules.text = (tokens, idx, options, env, self) =>
    renderText(tokens, idx, options, env, self).replace(
        /\b[A-Z][A-Z0-9]+-\d+\b/g,
        '<span class="brag-key">$&</span>',
    );

const renderLinkOpen =
    md.renderer.rules.link_open ??
    ((tokens, idx, options, _env, self) =>
        self.renderToken(tokens, idx, options));

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];

    if (/^https?:\/\//i.test(token.attrGet('href') ?? '')) {
        token.attrSet('target', '_blank');
        token.attrSet('rel', 'noopener noreferrer');
    }

    return renderLinkOpen(tokens, idx, options, env, self);
};

type EvidenceLink = {
    href: string;
    label: string;
};

/**
 * Returns the links of a section that contains nothing but links (the Evidence
 * section), or null for any section with other content. Works off the token
 * stream, so link labels keep their own inline markup.
 */
function collectLinkColumn(tokens: Token[]): EvidenceLink[] | null {
    const links: EvidenceLink[] = [];

    for (const token of tokens) {
        if (
            token.type === 'paragraph_open' ||
            token.type === 'paragraph_close'
        ) {
            continue;
        }

        if (token.type !== 'inline') {
            return null;
        }

        const children = token.children ?? [];
        let i = 0;

        while (i < children.length) {
            const child = children[i];

            if (child.type === 'softbreak' || child.type === 'hardbreak') {
                i++;
                continue;
            }

            if (child.type !== 'link_open') {
                return null;
            }

            const close = children.findIndex(
                (candidate, j) => j > i && candidate.type === 'link_close',
            );
            if (close === -1) {
                return null;
            }

            const label = md.renderer.renderInline(
                children.slice(i + 1, close),
                md.options,
                {},
            );
            if (!label) {
                return null;
            }

            links.push({ href: child.attrGet('href') ?? '', label });
            i = close + 1;
        }
    }

    return links.length > 0 ? links : null;
}

function renderLinkColumn(links: EvidenceLink[]): string {
    const anchors = links
        .map(
            (link) =>
                `<a href="${escapeAttr(link.href)}" target="_blank" rel="noopener noreferrer"><i class="icon" data-icon="link" aria-hidden="true"></i><span>${link.label}</span></a>`,
        )
        .join('\n');

    return `<div class="list">\n${anchors}\n</div>`;
}

export function renderSection(source: string): {
    type: SectionType;
    content: string;
} {
    const tokens = md.parse(source, {});
    const links = collectLinkColumn(tokens);

    return links
        ? { type: 'links', content: renderLinkColumn(links) }
        : {
              type: 'items',
              content: md.renderer.render(tokens, md.options, {}),
          };
}

export function parseTokens(source: string): Token[] {
    return md.parse(source, {});
}

const THEME_REVEAL_DELAY = 250;

const esc = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const monogram = (name) =>
    String(name ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');

class Bragdoc {
    constructor() {
        this.docs = [];
        this.cache = new Map();
        this.currentDoc = null;
        this.authorName = '';
    }

    async init() {
        await Promise.all([this.loadDocs(), this.loadConfig()]);
        this.renderMasthead();
        this.renderSidebar();
        await this.handleRoute();
        window.addEventListener('hashchange', () => this.handleRoute());
        document.addEventListener('keydown', (e) => this.handleKey(e));
        setTimeout(
            () => document.body.classList.add('themed'),
            THEME_REVEAL_DELAY,
        );
    }

    async loadConfig() {
        try {
            const res = await fetch('/api/config');
            if (!res.ok) return;
            const config = await res.json();
            this.authorName = config.name ?? '';
            this.avatar = config.avatar ?? '';
            if (config.accentHue !== undefined) {
                document.documentElement.style.setProperty(
                    '--accent-hue',
                    config.accentHue,
                );
            }
            const foot = document.getElementById('sidebar-foot');
            if (foot && config.version) foot.textContent = `v${config.version}`;
        } catch (err) {
            console.error('Failed to load config:', err);
        }
    }

    async loadDocs() {
        try {
            const res = await fetch('/api/docs');
            if (res.ok) this.docs = await res.json();
        } catch (err) {
            console.error('Failed to load docs:', err);
        }
    }

    async fetchDoc(filename) {
        if (this.cache.has(filename)) return this.cache.get(filename);
        try {
            const res = await fetch(
                `/api/docs/${encodeURIComponent(filename)}`,
            );
            if (!res.ok) return null;
            const doc = await res.json();
            this.cache.set(filename, doc);
            return doc;
        } catch (err) {
            console.error('Failed to load doc:', err);
            return null;
        }
    }

    slug(filename) {
        return filename.replace(/\.md$/, '');
    }

    formatPeriod(period, opts) {
        const parts = String(period).split('-');
        if (parts.length < 2) return period;
        const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1);

        return date.toLocaleDateString('en-US', opts);
    }

    formatLong(period) {
        return this.formatPeriod(period, { month: 'long', year: 'numeric' });
    }

    formatShort(period) {
        return this.formatPeriod(period, { month: 'short', year: 'numeric' });
    }

    /** "Jan – Jul 2026", collapsing the year when both ends share it. */
    formatRange() {
        if (this.docs.length === 0) return '';
        const newest = this.docs[0].period;
        const oldest = this.docs[this.docs.length - 1].period;
        if (newest === oldest) return this.formatShort(newest);

        const sameYear =
            String(newest).slice(0, 4) === String(oldest).slice(0, 4);
        const from = sameYear
            ? this.formatPeriod(oldest, { month: 'short' })
            : this.formatShort(oldest);

        return `${from} – ${this.formatShort(newest)}`;
    }

    renderMasthead() {
        document.getElementById('author-name').textContent = this.authorName;

        const avatarEl = document.getElementById('avatar');
        avatarEl.innerHTML = this.avatar
            ? `<img src="${esc(this.avatar)}" alt="" />`
            : `<span class="avatar-monogram">${esc(monogram(this.authorName))}</span>`;

        const role = this.docs.find((doc) => doc.role)?.role ?? '';
        const range = this.formatRange();
        document.getElementById('author-meta').textContent = [role, range]
            .filter(Boolean)
            .join(' · ');
    }

    renderSidebar() {
        const listEl = document.getElementById('entry-list');
        const activeFile = this.currentDoc?.filename;

        listEl.innerHTML = this.docs
            .map(
                (doc) => `
      <a class="entry${doc.filename === activeFile ? ' active' : ''}" href="#${esc(this.slug(doc.filename))}">
        <span class="entry-caret" aria-hidden="true">${doc.filename === activeFile ? '›' : ''}</span>
        <span class="entry-label">${esc(this.formatShort(doc.period))}</span>
      </a>
    `,
            )
            .join('');

        // Keeps the active entry visible in the horizontal strip on mobile.
        listEl
            .querySelector('.entry.active')
            ?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    async handleRoute() {
        const hash = window.location.hash.slice(1);
        const requested = hash
            ? hash.endsWith('.md')
                ? hash
                : `${hash}.md`
            : this.docs[0]?.filename;
        const meta = this.docs.find((doc) => doc.filename === requested);

        if (!meta) {
            this.renderEmpty();
            return;
        }

        if (this.currentDoc?.filename === meta.filename) return;

        if (!this.cache.has(meta.filename)) this.renderSkeleton();
        const doc = await this.fetchDoc(meta.filename);
        if (!doc) {
            this.renderEmpty();
            return;
        }

        this.currentDoc = doc;
        this.renderSidebar();
        this.renderDoc();
    }

    handleKey(e) {
        if (
            e.metaKey ||
            e.ctrlKey ||
            e.altKey ||
            (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')
        ) {
            return;
        }

        const index = this.docs.findIndex(
            (doc) => doc.filename === this.currentDoc?.filename,
        );
        if (index === -1) return;

        const next = this.docs[index + (e.key === 'ArrowDown' ? 1 : -1)];
        if (!next) return;

        e.preventDefault();
        window.location.hash = this.slug(next.filename);
    }

    renderSkeleton() {
        document.getElementById('main').innerHTML = `
      <div class="skeleton" aria-busy="true" aria-label="Loading">
        ${'<div class="skeleton-row"></div>'.repeat(6)}
      </div>
    `;
    }

    renderEmpty() {
        this.currentDoc = null;
        document.title = this.authorName
            ? `${this.authorName} — Brag Doc`
            : 'Brag Doc';
        document.getElementById('main').innerHTML = `
      <div class="empty">
        No brag docs yet
        <div class="empty-hint">Add markdown files to your brags folder</div>
      </div>
    `;
    }

    renderDoc() {
        const doc = this.currentDoc;
        const label = this.formatLong(doc.period);
        const isCurrent = this.docs[0]?.filename === doc.filename;

        document.title = `${label} — ${this.authorName}`;

        const mainEl = document.getElementById('main');
        mainEl.innerHTML = `
      <div class="month-head">
        <h2 class="month-label">${esc(label)}</h2>
        ${isCurrent ? '<span class="month-badge">Current</span>' : ''}
      </div>
      ${doc.sections
          .map(
              (section, i) => `
        <section class="section">
          <div class="section-header">
            <span class="section-number">${String(section.number || i + 1).padStart(2, '0')}</span>
            <h3 class="section-title">${esc(section.title)}</h3>
          </div>
          ${section.content}
        </section>
      `,
          )
          .join('')}
    `;

        mainEl.scrollTop = 0;
    }
}

const app = new Bragdoc();
document.addEventListener('DOMContentLoaded', () => app.init());

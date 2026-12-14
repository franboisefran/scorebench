export function slugifyKey(name: string): string {
    const normalized = name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    if (normalized === '') {
        return '';
    }

    return /^[0-9]/.test(normalized) ? `c_${normalized}` : normalized;
}

export function sanitizeScoreInput(raw: string): string {
    if (raw === '') {
        return '';
    }

    const cleaned = raw.replace(/[^0-9.,]/g, '').replace(',', '.');
    return cleaned.replace(/^0+(?=\d)/, '');
}

export function formatFileSize(bytes: number | null): string | null {
    if (bytes === null) {
        return null;
    }

    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(iso));
}

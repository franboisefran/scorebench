import { useState } from 'react';

interface UserAvatarProps {
    name: string;
    role: string;
    avatarUrl?: string | null;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    className?: string;
}

const ROLE_AVATAR_BG: Record<string, string> = {
    admin: 'bg-rose-200 text-neutral-950',
    evaluator: 'bg-sky-200 text-neutral-950',
    candidate: 'bg-amber-200 text-neutral-950',
};

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
    sm: 'size-8 text-xs border-2',
    md: 'size-12 text-sm border-2',
    lg: 'size-16 text-lg border-2 shadow-[2px_2px_0_0_#000]',
    xl: 'size-24 text-2xl border-2 shadow-[4px_4px_0_0_#000]',
};

function getInitials(name: string): string {
    const parts = name
        .trim()
        .split(/\s+/)
        .filter((part) => part.length > 0);

    if (parts.length === 0) {
        return '?';
    }

    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({ name, role, avatarUrl = null, size = 'md', className = '' }: UserAvatarProps) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const shouldRenderImage = Boolean(avatarUrl) && failedUrl !== avatarUrl;
    const roleBg = ROLE_AVATAR_BG[role] ?? ROLE_AVATAR_BG.candidate;

    return (
        <div
            className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border-black font-black select-none ${SIZE_CLASSES[size]} ${shouldRenderImage ? 'bg-neutral-100' : roleBg} ${className}`}
            aria-label={name}
        >
            {shouldRenderImage && avatarUrl ? (
                <img
                    src={avatarUrl}
                    alt={`Foto de ${name}`}
                    className="size-full object-cover"
                    onError={() => setFailedUrl(avatarUrl)}
                />
            ) : (
                <span>{getInitials(name)}</span>
            )}
        </div>
    );
}
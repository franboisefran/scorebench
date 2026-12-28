import { UserAvatar } from '@/components/scorebench/profiles/user-avatar';
import { type User } from '@/types';

export function UserInfo({ user, showEmail = false }: { user: User; showEmail?: boolean }) {
    return (
        <>
            <UserAvatar
                name={user.name}
                role={user.role ?? 'candidate'}
                avatarUrl={typeof user.avatar_url === 'string' ? user.avatar_url : null}
                size="sm"
            />
            <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                {showEmail && <span className="text-muted-foreground truncate text-xs">{user.email}</span>}
            </div>
        </>
    );
}

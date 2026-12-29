import { Bell, CheckCircle2, ClipboardCheck, Clock, Megaphone, Trophy, XCircle } from 'lucide-react';
import { type ReactNode } from 'react';

export function getNotificationVisual(type: string): { icon: ReactNode; unreadBg: string } {
    switch (type) {
        case 'homologation_approved':
        case 'appeal_granted':
            return { icon: <CheckCircle2 className="size-3.5" />, unreadBg: 'bg-emerald-300 text-neutral-950' };
        case 'homologation_rejected':
        case 'appeal_denied':
            return { icon: <XCircle className="size-3.5" />, unreadBg: 'bg-rose-300 text-neutral-950' };
        case 'evaluation_allocated':
            return { icon: <ClipboardCheck className="size-3.5" />, unreadBg: 'bg-sky-300 text-neutral-950' };
        case 'challenge_closed':
            return { icon: <Trophy className="size-3.5" />, unreadBg: 'bg-yellow-300 text-neutral-950' };
        case 'challenge_amendment':
            return { icon: <Megaphone className="size-3.5" />, unreadBg: 'bg-amber-300 text-neutral-950' };
        case 'submission_deadline_reminder':
        case 'appeal_deadline_reminder':
        case 'pending_evaluations_reminder':
            return { icon: <Clock className="size-3.5" />, unreadBg: 'bg-orange-300 text-neutral-950' };
        default:
            return { icon: <Bell className="size-3.5" />, unreadBg: 'bg-amber-300 text-neutral-950' };
    }
}

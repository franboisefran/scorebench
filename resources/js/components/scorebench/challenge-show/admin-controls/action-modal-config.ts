import { type ChallengeStatus } from '@/types/scorebench';

export type PendingAction = { type: 'allocate' } | { type: 'status'; targetStatus: ChallengeStatus } | { type: 'delete-draft' };

export interface ActionModalConfig {
    kicker: string;
    title: string;
    description: string;
    consequences: string[];
    confirmLabel: string;
    confirmStyle: 'nb-btn-primary' | 'nb-btn-info' | 'nb-btn-danger';
    tone: 'amber' | 'sky' | 'rose';
}

export const NEXT_STATUS_ACTIONS: Record<ChallengeStatus, Array<{ status: ChallengeStatus; label: string; style: string }>> = {
    draft: [{ status: 'open', label: 'Abrir para submissões', style: 'nb-btn-primary' }],
    open: [],
    evaluating: [{ status: 'closed', label: 'Encerrar desafio', style: 'nb-btn-danger' }],
    closed: [],
};

const STATUS_HINTS: Record<ChallengeStatus, string> = {
    draft: 'Em rascunho até a formação da banca — aguarde a resposta dos convites para publicar o desafio',
    open: 'Recebendo submissões — homologue as entregas para liberar a alocação da banca',
    evaluating: 'Submissões encerradas — a banca confirmada já pode lançar notas nas alocações criadas',
    closed: 'Ciclo concluído — o ranking final e os certificados estão consolidados',
};

interface StatusHintParams {
    status: ChallengeStatus;
    canOpenDraft: boolean;
    pendingInvitationsCount: number;
    hasPendingReview: boolean;
    approvedSubmissionsCount: number;
}

export function getStatusHint({
    status,
    canOpenDraft,
    pendingInvitationsCount,
    hasPendingReview,
    approvedSubmissionsCount,
}: StatusHintParams): string {
    if (status === 'draft') {
        if (canOpenDraft) {
            return 'Banca mínima confirmada e sem convites pendentes — o desafio já pode ser aberto para submissões';
        }

        return pendingInvitationsCount > 0
            ? 'Aguardando a resposta dos convites pendentes na seção abaixo para liberar a publicação'
            : 'Envie convites na seção abaixo até atingir o mínimo de avaliadores confirmados para publicar o desafio';
    }

    if (status === 'open') {
        if (hasPendingReview) {
            return 'Há entregas ou recursos pendentes de conferência — finalize a homologação para liberar a alocação da banca';
        }

        return approvedSubmissionsCount === 0
            ? 'Recebendo submissões — aguarde e homologue ao menos uma entrega para distribuir à banca'
            : 'Todas as entregas estão homologadas — clique em "Alocar e iniciar avaliação" para iniciar a correção';
    }

    return STATUS_HINTS[status];
}

export function getModalConfig(action: PendingAction): ActionModalConfig {
    if (action.type === 'delete-draft') {
        return {
            kicker: 'SCOREBENCH // EXCLUIR RASCUNHO',
            title: 'Excluir este rascunho permanentemente?',
            description: 'Como o desafio ainda não foi publicado, todos os dados e convites pendentes deste rascunho serão removidos',
            consequences: [
                'Critérios, fórmula, convites enviados e eventual anexo de especificação serão apagados',
                'Esta ação não pode ser desfeita',
            ],
            confirmLabel: 'Excluir rascunho',
            confirmStyle: 'nb-btn-danger',
            tone: 'rose',
        };
    }

    if (action.type === 'allocate') {
        return {
            kicker: 'SCOREBENCH // ALOCAR E INICIAR AVALIAÇÃO',
            title: 'Alocar avaliadores encerrará as submissões',
            description: 'Ao distribuir as entregas homologadas para a banca agora, o desafio avançará automaticamente para a fase de avaliação',
            consequences: [
                'Novos candidatos não poderão mais enviar submissões',
                'As entregas homologadas serão distribuídas entre os avaliadores confirmados',
                'A banca já poderá acessar as alocações e lançar notas',
            ],
            confirmLabel: 'Alocar e iniciar avaliação',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    if (action.targetStatus === 'open') {
        return {
            kicker: 'SCOREBENCH // PUBLICAR DESAFIO',
            title: 'Abrir desafio para submissões?',
            description: 'A banca está formada e o desafio ficará visível para os candidatos enviarem suas entregas imediatamente',
            consequences: [
                'Critérios, fórmula, nota de corte e avaliação cega ficarão travados após a abertura',
                'Você ainda poderá editar descrição, prazos e material de apoio',
            ],
            confirmLabel: 'Publicar desafio',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    if (action.targetStatus === 'evaluating') {
        return {
            kicker: 'SCOREBENCH // FECHAR SUBMISSÕES',
            title: 'Fechar recebimento de novas submissões?',
            description: 'O envio de novas entregas será bloqueado para você concluir a homologação e distribuir as entregas à banca',
            consequences: [
                'Nenhum candidato poderá enviar novas submissões',
                'Você poderá finalizar homologações e recursos pendentes antes de alocar os avaliadores',
            ],
            confirmLabel: 'Fechar submissões',
            confirmStyle: 'nb-btn-primary',
            tone: 'amber',
        };
    }

    return {
        kicker: 'SCOREBENCH // ENCERRAR DESAFIO',
        title: 'Encerrar desafio definitivamente?',
        description: 'Esta ação conclui o ciclo do desafio e consolida o ranking final com as notas lançadas até o momento',
        consequences: ['O desafio não poderá mais ser editado nem reaberto', 'Submissões e novas avaliações ficarão permanentemente bloqueadas'],
        confirmLabel: 'Encerrar definitivamente',
        confirmStyle: 'nb-btn-danger',
        tone: 'rose',
    };
}

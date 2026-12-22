export type UserRole = 'admin' | 'evaluator' | 'candidate';

export type ChallengeStatus = 'draft' | 'open' | 'evaluating' | 'closed';

export type ChallengeDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type SubmissionFormat = 'repository' | 'archive' | 'both';

export type AssignmentStatus = 'pending' | 'completed';

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';

export interface StatusOption {
    value: ChallengeStatus;
    label: string;
}

export interface SelectOption<T extends string = string> {
    value: T;
    label: string;
}

export interface FileAttachment {
    name: string;
    size: number | null;
    download_url: string;
}

export interface EvaluatorSummary {
    id: number;
    name: string;
    email: string;
}

export interface ChallengeInvitationItem {
    id: number;
    name: string | null;
    email: string;
    status: InvitationStatus;
    status_label: string;
    decline_reason: string | null;
    expires_at: string;
    responded_at: string | null;
    created_at: string | null;
}

export interface EvaluatorPendingInvitation {
    id: number;
    expires_at: string;
    inviter_name: string;
    challenge: {
        id: number;
        title: string;
        slug: string;
        description: string | null;
        track: string | null;
        status: ChallengeStatus;
        status_label: string;
    };
}

export interface CriterionItem {
    id: number;
    name: string;
    key: string;
    min_score: number;
    max_score: number;
    sort_order: number;
}

export interface ChallengeListItem {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    track: string | null;
    difficulty: ChallengeDifficulty | null;
    difficulty_label: string | null;
    allowed_languages: string[];
    submission_format: SubmissionFormat;
    submission_deadline: string | null;
    invitation_deadline: string | null;
    has_briefing: boolean;
    status: ChallengeStatus;
    status_label: string;
    evaluators_per_submission: number;
    criteria_count: number;
    submissions_count: number;
    evaluators_count: number;
    created_at: string | null;
}

export interface ChallengeDetail {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    track: string | null;
    difficulty: ChallengeDifficulty | null;
    difficulty_label: string | null;
    allowed_languages: string[];
    submission_format: SubmissionFormat;
    submission_format_label: string;
    submission_deadline: string | null;
    is_past_deadline: boolean;
    invitation_deadline: string | null;
    is_past_invitation_deadline: boolean;
    pending_invitations_count: number;
    starter_url: string | null;
    briefing: FileAttachment | null;
    formula: string;
    status: ChallengeStatus;
    status_label: string;
    evaluators_per_submission: number;
    submissions_count: number;
    evaluators_count: number;
    assignments_count: number;
    creator: {
        id: number;
        name: string;
    } | null;
    criteria: CriterionItem[];
    evaluators: EvaluatorSummary[];
    invitations: ChallengeInvitationItem[];
}

export interface ChallengePermissions {
    canUpdate: boolean;
    canAllocate: boolean;
    canSubmit: boolean;
    canViewRanking: boolean;
}

export interface SubmissionSummary {
    id: number;
    title: string;
    repository_url: string | null;
    tech_stack: string | null;
    demo_url: string | null;
    archive: FileAttachment | null;
    notes: string | null;
    submitted_at: string;
}

export interface SubmissionDetail extends SubmissionSummary {
    candidate: {
        id: number;
        name: string;
        email: string;
    };
    challenge: {
        id: number;
        title: string;
        slug: string;
        status: ChallengeStatus;
        status_label: string;
    };
}

export interface AssignmentListItem {
    id: number;
    status: AssignmentStatus;
    status_label: string;
    computed_score: number | null;
    completed_at: string | null;
    challenge: {
        id: number;
        title: string;
        slug: string;
        status: ChallengeStatus;
        status_label: string;
    };
    submission: {
        id: number;
        title: string;
        candidate_name: string;
        submitted_at: string;
    };
    evaluator: {
        id: number;
        name: string;
    };
}

export interface EvaluationScoreItem {
    criterion_id: number;
    criterion_key: string;
    criterion_name: string;
    score: number;
    comment: string | null;
}

export interface AssignmentDetail {
    id: number;
    status: AssignmentStatus;
    status_label: string;
    computed_score: number | null;
    feedback: string | null;
    completed_at: string | null;
    evaluator: {
        id: number;
        name: string;
    };
    scores: EvaluationScoreItem[];
}

export interface RankingRow {
    position: number | null;
    submission_id: number;
    submission_title: string | null;
    repository_url: string | null;
    candidate_name: string | null;
    final_score: number | null;
    completed_evaluations_count: number;
    criterion_averages: Record<string, number>;
    submitted_at: string;
    certificate_url?: string | null;
}

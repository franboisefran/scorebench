export type UserRole = 'admin' | 'evaluator' | 'candidate';

export type ChallengeStatus = 'draft' | 'open' | 'evaluating' | 'closed';

export type ChallengeDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type SubmissionFormat = 'repository' | 'archive' | 'both';

export type AssignmentStatus = 'pending' | 'completed';

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';

export type HomologationStatus = 'pending' | 'approved' | 'rejected';

export type HomologationAppealStatus = 'none' | 'pending' | 'granted' | 'denied';

export type HomologationRejectionMode = 'with_appeal' | 'with_resubmission' | 'definitive';

export interface HomologationEventItem {
    id: number;
    action: string;
    action_label: string;
    actor_name: string | null;
    notes: string | null;
    metadata: Record<string, unknown> | null;
    created_at: string | null;
}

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

export interface SubmissionAssignmentSummary {
    id: number;
    evaluator_id: number;
    evaluator_name: string;
    evaluator_email: string;
    status: AssignmentStatus;
    status_label: string;
    computed_score: number | null;
}

export interface AdminSubmissionItem {
    id: number;
    title: string;
    candidate_name: string;
    candidate_email: string;
    repository_url: string | null;
    has_archive: boolean;
    submitted_at: string;
    homologation_status: HomologationStatus;
    homologation_status_label: string;
    homologation_notes: string | null;
    homologated_at: string | null;
    homologator_name: string | null;
    appeal_status: HomologationAppealStatus;
    appeal_status_label: string;
    appeal_allowed: boolean;
    allow_resubmission: boolean;
    appeal_deadline: string | null;
    appeal_window_expired: boolean;
    is_definitively_rejected: boolean;
    appeal_reason: string | null;
    appealed_at: string | null;
    appeal_decision_notes: string | null;
    appeal_resolved_at: string | null;
    appeal_resolver_name: string | null;
    homologation_events: HomologationEventItem[];
    assignments_count: number;
    has_completed_evaluations: boolean;
    assignments: SubmissionAssignmentSummary[];
}

export interface HomologationCounts {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    pending_appeals?: number;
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
    blind_review?: boolean;
    passing_score?: number | null;
    status: ChallengeStatus;
    status_label: string;
    closed_at?: string | null;
    evaluators_per_submission: number;
    criteria_count: number;
    submissions_count: number;
    evaluators_count: number;
    created_at: string | null;
    my_homologation_status?: HomologationStatus | null;
    my_homologation_status_label?: string | null;
    my_appeal_status?: HomologationAppealStatus | null;
    my_appeal_status_label?: string | null;
    enrolled_candidates_count?: number;
    is_enrolled?: boolean;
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
    passing_score: number | null;
    blind_review: boolean;
    divergence_threshold: number | null;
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
    closed_at?: string | null;
    closure_reason?: string | null;
    closure_document?: FileAttachment | null;
    deletable_after?: string | null;
    can_delete_now?: boolean;
    delete_cooldown_days?: number;
    appeal_window_hours?: number;
    enrolled_candidates_count?: number;
    amendments?: ChallengeAmendmentItem[];
}

export interface ChallengePermissions {
    canUpdate: boolean;
    canClone: boolean;
    canAllocate: boolean;
    canSubmit: boolean;
    canViewRanking: boolean;
    canDelete: boolean;
    canEnroll?: boolean;
    canCancelEnrollment?: boolean;
    canViewAudit?: boolean;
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
    homologation_status?: HomologationStatus;
    homologation_status_label?: string;
    homologation_notes?: string | null;
    homologated_at?: string | null;
    appeal_status?: HomologationAppealStatus;
    appeal_status_label?: string | null;
    appeal_allowed?: boolean;
    allow_resubmission?: boolean;
    appeal_deadline?: string | null;
    appeal_window_expired?: boolean;
    can_submit_appeal?: boolean;
    is_definitively_rejected?: boolean;
    appeal_reason?: string | null;
    appealed_at?: string | null;
    appeal_decision_notes?: string | null;
    appeal_resolved_at?: string | null;
    homologation_events?: HomologationEventItem[];
}

export interface SubmissionDetail extends SubmissionSummary {
    homologated_at?: string | null;
    is_blind?: boolean;
    candidate: {
        id: number | null;
        name: string;
        email: string | null;
    };
    challenge: {
        id: number;
        title: string;
        slug: string;
        status: ChallengeStatus;
        status_label: string;
        submission_format?: SubmissionFormat;
    };
}

export interface AssignmentListItem {
    id: number;
    status: AssignmentStatus;
    status_label: string;
    computed_score: number | null;
    completed_at: string | null;
    is_blind?: boolean;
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
    passed?: boolean | null;
    score_spread?: number | null;
    has_divergence?: boolean;
    certificate_url?: string | null;
}

export interface ChallengeEnrollmentSummary {
    enrolled_at: string | null;
}

export interface ChallengeAmendmentChange {
    field: string;
    label: string;
    from: string | null;
    to: string | null;
}

export interface ChallengeAmendmentItem {
    id: number;
    number: number;
    reason: string;
    changes: ChallengeAmendmentChange[];
    author_name: string | null;
    created_at: string | null;
}

export interface UserNotificationItem {
    id: string;
    type: string;
    title: string;
    message: string;
    url: string | null;
    read_at: string | null;
    created_at: string | null;
}

export interface UserNotificationsPayload {
    unread_count: number;
    items: UserNotificationItem[];
}

export interface PaginationMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

export interface PaginatedResponse<T> {
    data: T[];
    meta: PaginationMeta;
}

export interface NotificationCategoryOption {
    key: string;
    label: string;
    description?: string;
    email_enabled?: boolean;
}

export interface PendingQueueJobItem {
    id: number;
    queue: string;
    job_name: string;
    attempts: number;
    is_reserved: boolean;
    available_at: string;
    created_at: string;
}

export interface FailedQueueJobItem {
    id: number;
    uuid: string;
    connection: string;
    queue: string;
    job_name: string;
    exception_summary: string;
    exception_trace: string;
    failed_at: string;
}

export type ChallengeAuditCategoryKey = 'lifecycle' | 'governance' | 'board' | 'homologation' | 'allocation';

export interface ChallengeAuditLogItem {
    id: number;
    category: ChallengeAuditCategoryKey;
    category_label: string;
    event: string;
    event_label: string;
    summary: string;
    actor_name: string;
    actor_role: string | null;
    is_system: boolean;
    metadata: Record<string, string | number | boolean | null>;
    created_at: string | null;
}

export interface ChallengeAuditCategoryOption {
    key: ChallengeAuditCategoryKey;
    label: string;
}

export interface ChallengeAuditActorOption {
    id: string;
    name: string;
}

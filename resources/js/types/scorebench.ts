export type UserRole = 'admin' | 'evaluator' | 'candidate';

export type ChallengeStatus = 'draft' | 'open' | 'evaluating' | 'closed';

export type AssignmentStatus = 'pending' | 'completed';

export interface StatusOption {
    value: ChallengeStatus;
    label: string;
}

export interface EvaluatorSummary {
    id: number;
    name: string;
    email: string;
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
}
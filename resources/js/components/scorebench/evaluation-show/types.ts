import { type ChallengeStatus, type CriterionItem, type FileAttachment } from '@/types/scorebench';

export interface EvaluationChallengeSummary {
    id: number;
    title: string;
    slug: string;
    formula: string;
    blind_review?: boolean;
    is_blind?: boolean;
    status: ChallengeStatus;
    status_label: string;
    briefing: FileAttachment | null;
    criteria: CriterionItem[];
}

export interface EvaluationSubmissionSummary {
    id: number;
    title: string;
    repository_url: string | null;
    tech_stack: string | null;
    demo_url: string | null;
    archive: FileAttachment | null;
    notes: string | null;
    submitted_at: string;
    candidate_name: string;
    is_blind?: boolean;
}

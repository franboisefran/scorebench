import { type ChallengeDifficulty, type SubmissionFormat } from '@/types/scorebench';

export type CriterionFormItem = {
    name: string;
    key: string;
    min_score: string;
    max_score: string;
    sort_order: number;
};

export type ExternalInvitationFormItem = {
    name: string;
    email: string;
};

export type ChallengeFormData = {
    title: string;
    description: string;
    track: string;
    difficulty: ChallengeDifficulty | '';
    allowed_languages: string[];
    submission_format: SubmissionFormat;
    submission_deadline: string;
    invitation_deadline: string;
    starter_url: string;
    briefing: File | null;
    formula: string;
    passing_score: string;
    blind_review: boolean;
    divergence_threshold: string;
    evaluators_per_submission: number;
    criteria: CriterionFormItem[];
    evaluator_ids: number[];
    external_invitations: ExternalInvitationFormItem[];
};

export type FormErrorMap = Record<string, string | undefined>;

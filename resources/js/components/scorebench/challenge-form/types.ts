import { type ChallengeDifficulty, type ChallengeStatus, type SubmissionFormat } from '@/types/scorebench';

export type CriterionFormItem = {
    name: string;
    key: string;
    min_score: string;
    max_score: string;
    sort_order: number;
};

export type ChallengeFormData = {
    title: string;
    description: string;
    track: string;
    difficulty: ChallengeDifficulty | '';
    allowed_languages: string[];
    submission_format: SubmissionFormat;
    submission_deadline: string;
    starter_url: string;
    briefing: File | null;
    formula: string;
    evaluators_per_submission: number;
    status: ChallengeStatus;
    criteria: CriterionFormItem[];
    evaluator_ids: number[];
};

export type FormErrorMap = Record<string, string | undefined>;

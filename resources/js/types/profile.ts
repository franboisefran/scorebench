export type ProfileRole = 'admin' | 'evaluator' | 'candidate';

export interface ProfileDetailsPayload {
    headline: string;
    bio: string;
    location: string;
    github_url: string;
    linkedin_url: string;
    portfolio_url: string;
    skills: string[];
    specialties: string[];
    is_available_for_review: boolean;
    has_avatar: boolean;
    avatar_url: string | null;
    role: ProfileRole;
    can_edit_specialties: boolean;
    can_edit_availability: boolean;
}

export interface ChallengeSummary {
    id: number;
    title: string;
    slug: string;
    track: string | null;
    status: string;
    status_label: string;
    submission_deadline: string | null;
    closed_at: string | null;
}

export interface EnrolledChallengeSummary extends ChallengeSummary {
    enrolled_at: string | null;
}

export interface CandidateSubmissionSummary {
    id: number;
    title: string;
    tech_stack: string | null;
    submitted_at: string | null;
    homologation_status: string;
    homologation_status_label: string;
    challenge_title: string;
    challenge_slug: string;
    challenge_status: string;
    challenge_status_label: string;
    can_open_submission: boolean;
}

export interface AdminProfileData {
    stats: {
        created_challenges_count: number;
        open_challenges_count: number;
        evaluating_challenges_count: number;
        closed_challenges_count: number;
    };
    created_challenges: ChallengeSummary[];
}

export interface EvaluatorProfileData {
    stats: {
        assigned_challenges_count: number;
        completed_evaluations_count: number;
        pending_evaluations_count: number | null;
    };
    assigned_challenges: ChallengeSummary[];
}

export interface CandidateProfileData {
    stats: {
        enrolled_challenges_count: number;
        submissions_count: number;
        approved_submissions_count: number;
    };
    submissions: CandidateSubmissionSummary[];
    enrolled_challenges: EnrolledChallengeSummary[];
}

export interface UserProfileShowProps {
    user: {
        id: number;
        name: string;
        email: string | null;
        role: ProfileRole;
        role_label: string;
        member_since: string | null;
        is_public: boolean;
        has_avatar: boolean;
        avatar_url: string | null;
    };
    profile: {
        headline: string | null;
        bio: string | null;
        location: string | null;
        github_url: string | null;
        linkedin_url: string | null;
        portfolio_url: string | null;
        skills: string[];
        specialties: string[];
        is_available_for_review: boolean | null;
    };
    viewer: {
        is_owner: boolean;
        can_edit: boolean;
        can_manage_users: boolean;
        hidden_blind_submissions_count: number;
    };
    admin_data: AdminProfileData | null;
    evaluator_data: EvaluatorProfileData | null;
    candidate_data: CandidateProfileData | null;
}
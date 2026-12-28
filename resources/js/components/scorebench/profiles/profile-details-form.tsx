import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import { TagListInput } from '@/components/scorebench/profiles/tag-list-input';
import { UserAvatar } from '@/components/scorebench/profiles/user-avatar';
import { Label } from '@/components/ui/label';
import { type ProfileDetailsPayload } from '@/types/profile';
import { Transition } from '@headlessui/react';
import { router } from '@inertiajs/react';
import { LoaderCircle, RotateCcw, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, type SubmitEvent, useEffect, useRef, useState } from 'react';

interface ProfileDetailsFormProps {
    userName: string;
    profileDetails: ProfileDetailsPayload;
    status?: string;
}

function getFirstFieldError(errors: Record<string, string>, fieldPrefix: string): string | undefined {
    if (errors[fieldPrefix]) {
        return errors[fieldPrefix];
    }

    const nestedKey = Object.keys(errors).find((key) => key.startsWith(`${fieldPrefix}.`));

    return nestedKey ? errors[nestedKey] : undefined;
}

export function ProfileDetailsForm({ userName, profileDetails, status }: ProfileDetailsFormProps) {
    const [headline, setHeadline] = useState(profileDetails.headline);
    const [bio, setBio] = useState(profileDetails.bio);
    const [location, setLocation] = useState(profileDetails.location);
    const [githubUrl, setGithubUrl] = useState(profileDetails.github_url);
    const [linkedinUrl, setLinkedinUrl] = useState(profileDetails.linkedin_url);
    const [portfolioUrl, setPortfolioUrl] = useState(profileDetails.portfolio_url);
    const [skills, setSkills] = useState<string[]>(profileDetails.skills);
    const [specialties, setSpecialties] = useState<string[]>(profileDetails.specialties);
    const [isAvailableForReview, setIsAvailableForReview] = useState(profileDetails.is_available_for_review);

    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [removeAvatar, setRemoveAvatar] = useState(false);

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);
    const [recentlySaved, setRecentlySaved] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const previewUrlRef = useRef<string | null>(null);
    const savedTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (previewUrlRef.current) {
                URL.revokeObjectURL(previewUrlRef.current);
            }
            if (savedTimerRef.current !== null) {
                window.clearTimeout(savedTimerRef.current);
            }
        };
    }, []);

    function setSelectedAvatar(file: File | null): void {
        if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
        }

        if (file) {
            const objectUrl = URL.createObjectURL(file);
            previewUrlRef.current = objectUrl;
            setPreviewUrl(objectUrl);
            setAvatarFile(file);
            setRemoveAvatar(false);
            return;
        }

        setPreviewUrl(null);
        setAvatarFile(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }

    function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
        const file = event.target.files?.[0] ?? null;
        setSelectedAvatar(file);
    }

    function handleRemoveAvatar(): void {
        if (avatarFile) {
            setSelectedAvatar(null);
            return;
        }

        if (profileDetails.has_avatar) {
            setRemoveAvatar(true);
        }
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();

        const formData = new FormData();
        formData.append('_method', 'patch');
        formData.append('headline', headline);
        formData.append('bio', bio);
        formData.append('location', location);
        formData.append('github_url', githubUrl);
        formData.append('linkedin_url', linkedinUrl);
        formData.append('portfolio_url', portfolioUrl);

        skills.forEach((skill) => {
            formData.append('skills[]', skill);
        });

        if (profileDetails.can_edit_specialties) {
            specialties.forEach((specialty) => {
                formData.append('specialties[]', specialty);
            });
        }

        if (profileDetails.can_edit_availability) {
            formData.append('is_available_for_review', isAvailableForReview ? '1' : '0');
        }

        if (avatarFile) {
            formData.append('avatar', avatarFile);
        }

        formData.append('remove_avatar', removeAvatar ? '1' : '0');

        router.post(route('profile.details.update'), formData, {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => {
                setProcessing(true);
                setErrors({});
                setRecentlySaved(false);
            },
            onError: (validationErrors) => {
                setErrors(validationErrors);
            },
            onSuccess: () => {
                setSelectedAvatar(null);
                setRemoveAvatar(false);
                setRecentlySaved(true);

                if (savedTimerRef.current !== null) {
                    window.clearTimeout(savedTimerRef.current);
                }
                savedTimerRef.current = window.setTimeout(() => setRecentlySaved(false), 3000);
            },
            onFinish: () => setProcessing(false),
        });
    }

    const displayedAvatarUrl = removeAvatar ? null : (previewUrl ?? profileDetails.avatar_url);
    const hasDisplayedImage = Boolean(displayedAvatarUrl);

    return (
        <div className="nb-card space-y-6 p-6">
            <HeadingSmall
                title="Perfil na plataforma"
                description="Foto, apresentação, links e competências exibidos no seu perfil"
            />

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="nb-card-muted flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                        <UserAvatar name={userName} role={profileDetails.role} avatarUrl={displayedAvatarUrl} size="lg" />

                        <div className="space-y-1">
                            <p className="text-xs font-extrabold uppercase">Foto de perfil</p>
                            <p className="text-xs opacity-75">JPG, PNG ou WebP até 2 MB (mín. 64×64). Sem foto, usamos suas iniciais.</p>
                            {avatarFile && <p className="font-mono text-[11px] font-bold opacity-80">Nova foto: {avatarFile.name}</p>}
                            {removeAvatar && !avatarFile && (
                                <p className="text-[11px] font-bold text-rose-700 dark:text-rose-400">
                                    A foto atual será removida ao salvar
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <label
                            htmlFor="profile-avatar"
                            className="nb-btn nb-btn-secondary cursor-pointer text-xs"
                        >
                            <Upload className="size-3.5" />
                            {hasDisplayedImage ? 'Trocar foto' : 'Enviar foto'}
                        </label>
                        <input
                            ref={fileInputRef}
                            id="profile-avatar"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                            className="hidden"
                            onChange={handleFileChange}
                        />

                        {removeAvatar && !avatarFile ? (
                            <button
                                type="button"
                                onClick={() => setRemoveAvatar(false)}
                                className="nb-btn nb-btn-secondary text-xs"
                            >
                                <RotateCcw className="size-3.5" />
                                Desfazer
                            </button>
                        ) : (
                            (hasDisplayedImage || avatarFile) && (
                                <button
                                    type="button"
                                    onClick={handleRemoveAvatar}
                                    className="nb-btn nb-btn-danger text-xs"
                                >
                                    <Trash2 className="size-3.5" />
                                    Remover
                                </button>
                            )
                        )}
                    </div>
                </div>

                <InputError message={errors.avatar} />

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                        <Label htmlFor="headline" className="text-xs font-extrabold uppercase">
                            Título / Headline
                        </Label>
                        <input
                            id="headline"
                            type="text"
                            maxLength={120}
                            className="nb-input"
                            value={headline}
                            onChange={(event) => setHeadline(event.target.value)}
                            placeholder="Ex.: Dev Full-Stack Laravel & React"
                        />
                        <InputError message={errors.headline} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="location" className="text-xs font-extrabold uppercase">
                            Localização
                        </Label>
                        <input
                            id="location"
                            type="text"
                            maxLength={100}
                            className="nb-input"
                            value={location}
                            onChange={(event) => setLocation(event.target.value)}
                            placeholder="Ex.: Criciúma, SC"
                        />
                        <InputError message={errors.location} />
                    </div>
                </div>

                <div className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                        <Label htmlFor="bio" className="text-xs font-extrabold uppercase">
                            Bio
                        </Label>
                        <span className="font-mono text-[11px] opacity-65">{bio.length}/2000</span>
                    </div>
                    <textarea
                        id="bio"
                        rows={4}
                        maxLength={2000}
                        className="nb-input"
                        value={bio}
                        onChange={(event) => setBio(event.target.value)}
                        placeholder="Conte brevemente sua experiência, áreas de interesse e projetos relevantes"
                    />
                    <InputError message={errors.bio} />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="grid gap-1.5">
                        <Label htmlFor="github_url" className="text-xs font-extrabold uppercase">
                            GitHub
                        </Label>
                        <input
                            id="github_url"
                            type="url"
                            maxLength={255}
                            className="nb-input"
                            value={githubUrl}
                            onChange={(event) => setGithubUrl(event.target.value)}
                            placeholder="https://github.com/usuario"
                        />
                        <InputError message={errors.github_url} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="linkedin_url" className="text-xs font-extrabold uppercase">
                            LinkedIn
                        </Label>
                        <input
                            id="linkedin_url"
                            type="url"
                            maxLength={255}
                            className="nb-input"
                            value={linkedinUrl}
                            onChange={(event) => setLinkedinUrl(event.target.value)}
                            placeholder="https://linkedin.com/in/usuario"
                        />
                        <InputError message={errors.linkedin_url} />
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="portfolio_url" className="text-xs font-extrabold uppercase">
                            Portfólio / Site
                        </Label>
                        <input
                            id="portfolio_url"
                            type="url"
                            maxLength={255}
                            className="nb-input"
                            value={portfolioUrl}
                            onChange={(event) => setPortfolioUrl(event.target.value)}
                            placeholder="https://seusite.dev"
                        />
                        <InputError message={errors.portfolio_url} />
                    </div>
                </div>

                <TagListInput
                    id="profile-skills"
                    label="Skills e tecnologias"
                    hint="Use Enter ou vírgula para adicionar cada item"
                    values={skills}
                    onChange={setSkills}
                    placeholder="Ex.: Laravel, React, TypeScript, PostgreSQL"
                    maxItems={20}
                    maxLength={40}
                    error={getFirstFieldError(errors, 'skills')}
                    toneClass="bg-amber-100 text-neutral-950"
                />

                {profileDetails.can_edit_specialties && (
                    <TagListInput
                        id="profile-specialties"
                        label="Especialidades de banca"
                        hint="Trilhas e temas técnicos em que você atua avaliando ou organizando desafios"
                        values={specialties}
                        onChange={setSpecialties}
                        placeholder="Ex.: Arquitetura de Software, Segurança, APIs REST"
                        maxItems={15}
                        maxLength={50}
                        error={getFirstFieldError(errors, 'specialties')}
                        toneClass="bg-sky-100 text-neutral-950"
                    />
                )}

                {profileDetails.can_edit_availability && (
                    <label
                        htmlFor="is_available_for_review"
                        className="nb-card-muted flex cursor-pointer items-start gap-3 p-4"
                    >
                        <input
                            id="is_available_for_review"
                            type="checkbox"
                            checked={isAvailableForReview}
                            onChange={(event) => setIsAvailableForReview(event.target.checked)}
                            className="mt-0.5 size-4 rounded-xs border-2 border-black accent-black"
                        />
                        <div className="space-y-0.5">
                            <span className="block text-xs font-extrabold uppercase">Disponível para novas bancas</span>
                            <span className="block text-xs opacity-75">
                                Sinaliza para organizadores e no seu perfil público que você está aceitando novos convites de avaliação
                            </span>
                        </div>
                    </label>
                )}

                <div className="flex items-center gap-4">
                    <button type="submit" className="nb-btn nb-btn-primary" disabled={processing}>
                        {processing && <LoaderCircle className="size-4 animate-spin" />}
                        Salvar perfil
                    </button>

                    <Transition
                        show={recentlySaved || status === 'profile-details-updated'}
                        enter="transition ease-in-out"
                        enterFrom="opacity-0"
                        leave="transition ease-in-out"
                        leaveTo="opacity-0"
                    >
                        <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Perfil atualizado</p>
                    </Transition>
                </div>
            </form>
        </div>
    );
}
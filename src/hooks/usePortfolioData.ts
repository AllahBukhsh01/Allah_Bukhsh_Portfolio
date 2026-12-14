import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  type DocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_WORLD_CONFIG,
  PROFILE,
  type CertificationItem,
  type EducationEntry,
  type ExperienceItem,
  type ProfileSettings,
  type ProjectItem,
  type SkillEntry,
  type SkillGroup,
  type WorldConfig,
} from '../data/portfolioData';
import {
  buildDefaultCertifications,
  buildDefaultExperience,
  buildDefaultProjects,
  buildDefaultSkillEducation,
  groupSkillsForDisplay,
} from '../data/portfolioService';

export interface LivePortfolioState {
  profile: ProfileSettings;
  skills: SkillEntry[];
  skillGroups: Array<SkillGroup & { entries: SkillEntry[] }>;
  education: EducationEntry[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  experience: ExperienceItem[];
  worldConfig: WorldConfig;
  loading: boolean;
  isLiveSynced: boolean;
  refreshFromFirestore: () => Promise<void>;
}

export interface UsePortfolioDataOptions {
  pauseLiveSnapshots?: boolean;
}

function parseProfileSnap(
  snap: DocumentSnapshot,
): Omit<ProfileSettings, 'education'> | null {
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    name: String(d.name || PROFILE.name),
    role: String(d.role || PROFILE.role),
    headline: String(d.headline || PROFILE.headline),
    summary: String(d.summary || PROFILE.summary),
    availabilityStatus: String(
      d.availabilityStatus || PROFILE.availabilityStatus,
    ),
    statusBadgeMode:
      d.statusBadgeMode === 'open_to_work' || d.statusBadgeMode === 'hidden'
        ? d.statusBadgeMode
        : d.statusBadgeMode === 'company'
          ? 'company'
          : (PROFILE.statusBadgeMode ?? 'company'),
    statusBadgeLabel:
      typeof d.statusBadgeLabel === 'string'
        ? d.statusBadgeLabel
        : (PROFILE.statusBadgeLabel ?? 'Currently at'),
    companyLogoUrl: typeof d.companyLogoUrl === 'string' ? d.companyLogoUrl : '',
    openToWorkBadgeUrl:
      typeof d.openToWorkBadgeUrl === 'string' ? d.openToWorkBadgeUrl : '',
    email: String(d.email || PROFILE.email),
    phone: String(d.phone || PROFILE.phone),
    location: String(d.location || PROFILE.location),
    githubHandle: String(d.githubHandle || PROFILE.githubHandle),
    githubUrl: String(d.githubUrl || PROFILE.githubUrl),
    linkedinUrl: String(d.linkedinUrl || PROFILE.linkedinUrl),
    resumePdfPath: String(d.resumePdfPath || PROFILE.resumePdfPath),
    avatarGlbUrl: d.avatarGlbUrl ? String(d.avatarGlbUrl) : null,
    githubBio: String(d.githubBio || PROFILE.githubBio),
  };
}

function parseWorldSnap(snap: DocumentSnapshot): WorldConfig | null {
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    accentColor: String(d.accentColor || DEFAULT_WORLD_CONFIG.accentColor),
    sunlightIntensity:
      typeof d.sunlightIntensity === 'number'
        ? d.sunlightIntensity
        : DEFAULT_WORLD_CONFIG.sunlightIntensity,
    enableThemePark:
      typeof d.enableThemePark === 'boolean'
        ? d.enableThemePark
        : DEFAULT_WORLD_CONFIG.enableThemePark,
    welcomeMessage: String(
      d.welcomeMessage || DEFAULT_WORLD_CONFIG.welcomeMessage,
    ),
    seeded: Boolean(d.seeded),
  };
}

function parseSkillsEduSnap(
  snap: QuerySnapshot,
): (SkillEntry | EducationEntry)[] | null {
  if (snap.empty) return null;
  return snap.docs.map((docSnap) => {
    const d = docSnap.data();
    if (d.entryType === 'education') {
      return {
        id: docSnap.id,
        entryType: 'education',
        degree: String(d.degree || ''),
        institution: String(d.institution || ''),
        period: String(d.period || ''),
        cgpa: String(d.cgpa || ''),
        details: String(d.details || ''),
        order: typeof d.order === 'number' ? d.order : 0,
      };
    }
    return {
      id: docSnap.id,
      entryType: 'skill',
      name: String(d.name || ''),
      category: String(d.category || 'General'),
      proficiency: typeof d.proficiency === 'number' ? d.proficiency : 85,
      icon: String(d.icon || 'brain'),
      order: typeof d.order === 'number' ? d.order : 0,
    };
  });
}

function parseProjectsSnap(snap: QuerySnapshot): ProjectItem[] | null {
  if (snap.empty) return null;
  return snap.docs
    .map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        title: String(d.title || ''),
        subtitle: String(d.subtitle || ''),
        category: String(d.category || 'Agentic AI & RAG'),
        description: String(d.description || ''),
        highlights: Array.isArray(d.highlights)
          ? d.highlights.map(String)
          : [],
        techStack: Array.isArray(d.techStack) ? d.techStack.map(String) : [],
        githubUrl: String(d.githubUrl || ''),
        liveDemoUrl: d.liveDemoUrl ? String(d.liveDemoUrl) : undefined,
        thumbnailUrl: d.thumbnailUrl ? String(d.thumbnailUrl) : undefined,
        demoDisplayMode:
          d.demoDisplayMode === 'iframe' ? ('iframe' as const) : ('card' as const),
        featured: Boolean(d.featured),
        source: String(d.source || 'Portfolio Project'),
        accentColor: String(d.accentColor || '#0D9488'),
        updatedLabel: String(d.updatedLabel || 'Updated'),
        order: typeof d.order === 'number' ? d.order : 0,
      };
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function parseCertsSnap(snap: QuerySnapshot): CertificationItem[] | null {
  if (snap.empty) return null;
  return snap.docs
    .map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        title: String(d.title || ''),
        issuer: String(d.issuer || ''),
        date: String(d.date || ''),
        credentialScope: String(d.credentialScope || ''),
        credentialUrl: d.credentialUrl ? String(d.credentialUrl) : undefined,
        accentColor: String(d.accentColor || '#0D9488'),
        serialCode: String(d.serialCode || ''),
        imageUrl: d.imageUrl ? String(d.imageUrl) : undefined,
        order: typeof d.order === 'number' ? d.order : 0,
      };
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function parseExpSnap(snap: QuerySnapshot): ExperienceItem[] | null {
  if (snap.empty) return null;
  return snap.docs
    .map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        role: String(d.role || ''),
        company: String(d.company || ''),
        period: String(d.period || ''),
        location: String(d.location || ''),
        highlights: Array.isArray(d.highlights)
          ? d.highlights.map(String)
          : [],
        techUsed: Array.isArray(d.techUsed) ? d.techUsed.map(String) : [],
        order: typeof d.order === 'number' ? d.order : 0,
      };
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function usePortfolioData(
  options: UsePortfolioDataOptions = {},
): LivePortfolioState {
  const { pauseLiveSnapshots = false } = options;
  const defaultSkillEdu = useMemo(() => buildDefaultSkillEducation(), []);

  const [liveProfile, setLiveProfile] = useState<Omit<ProfileSettings, 'education'> | null>(null);
  const [liveSkillsEdu, setLiveSkillsEdu] = useState<(SkillEntry | EducationEntry)[] | null>(null);
  const [liveProjects, setLiveProjects] = useState<ProjectItem[] | null>(null);
  const [liveCerts, setLiveCerts] = useState<CertificationItem[] | null>(null);
  const [liveExperience, setLiveExperience] = useState<ExperienceItem[] | null>(null);
  const [liveWorldConfig, setLiveWorldConfig] = useState<WorldConfig | null>(null);
  const [loadedFlags, setLoadedFlags] = useState({
    profile: false,
    skills: false,
    projects: false,
    certs: false,
    exp: false,
    world: false,
  });

  const isFetchingRef = useRef(false);

  const refreshFromFirestore = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [
        profileSnap,
        worldSnap,
        skillsSnap,
        projectsSnap,
        certsSnap,
        expSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'profile_settings', 'main')),
        getDoc(doc(db, 'world_config', 'main')),
        getDocs(query(collection(db, 'skills_education'), limit(120))),
        getDocs(query(collection(db, 'projects'), limit(100))),
        getDocs(query(collection(db, 'certifications'), limit(100))),
        getDocs(query(collection(db, 'experience'), limit(100))),
      ]);

      setLiveProfile(parseProfileSnap(profileSnap));
      setLiveWorldConfig(parseWorldSnap(worldSnap));
      setLiveSkillsEdu(parseSkillsEduSnap(skillsSnap));
      setLiveProjects(parseProjectsSnap(projectsSnap));
      setLiveCerts(parseCertsSnap(certsSnap));
      setLiveExperience(parseExpSnap(expSnap));
      setLoadedFlags({
        profile: true,
        skills: true,
        projects: true,
        certs: true,
        exp: true,
        world: true,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'portfolio_refresh');
    } finally {
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (pauseLiveSnapshots) {
      // On /admin: load once from Firestore and pause live onSnapshot pushes so
      // active form typing is never overwritten mid-edit. Subsequent syncs run after Save/Delete.
      void refreshFromFirestore();
      return;
    }

    const unsubProfile = onSnapshot(
      doc(db, 'profile_settings', 'main'),
      (snap) => {
        setLiveProfile(parseProfileSnap(snap));
        setLoadedFlags((f) => ({ ...f, profile: true }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'profile_settings/main');
      },
    );

    const unsubWorld = onSnapshot(
      doc(db, 'world_config', 'main'),
      (snap) => {
        setLiveWorldConfig(parseWorldSnap(snap));
        setLoadedFlags((f) => ({ ...f, world: true }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'world_config/main');
      },
    );

    const unsubSkills = onSnapshot(
      query(collection(db, 'skills_education'), limit(120)),
      (snap) => {
        setLiveSkillsEdu(parseSkillsEduSnap(snap));
        setLoadedFlags((f) => ({ ...f, skills: true }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'skills_education');
      },
    );

    const unsubProjects = onSnapshot(
      query(collection(db, 'projects'), limit(100)),
      (snap) => {
        setLiveProjects(parseProjectsSnap(snap));
        setLoadedFlags((f) => ({ ...f, projects: true }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'projects');
      },
    );

    const unsubCerts = onSnapshot(
      query(collection(db, 'certifications'), limit(100)),
      (snap) => {
        setLiveCerts(parseCertsSnap(snap));
        setLoadedFlags((f) => ({ ...f, certs: true }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'certifications');
      },
    );

    const unsubExp = onSnapshot(
      query(collection(db, 'experience'), limit(100)),
      (snap) => {
        setLiveExperience(parseExpSnap(snap));
        setLoadedFlags((f) => ({ ...f, exp: true }));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'experience');
      },
    );

    return () => {
      unsubProfile();
      unsubWorld();
      unsubSkills();
      unsubProjects();
      unsubCerts();
      unsubExp();
    };
  }, [pauseLiveSnapshots, refreshFromFirestore]);

  const skills = useMemo<SkillEntry[]>(() => {
    if (!liveSkillsEdu) return defaultSkillEdu.skills;
    const onlySkills = liveSkillsEdu
      .filter((x): x is SkillEntry => x.entryType === 'skill')
      .sort((a, b) => a.order - b.order);
    return onlySkills.length > 0 ? onlySkills : defaultSkillEdu.skills;
  }, [liveSkillsEdu, defaultSkillEdu.skills]);

  const education = useMemo<EducationEntry[]>(() => {
    if (!liveSkillsEdu) return defaultSkillEdu.education;
    const onlyEdu = liveSkillsEdu
      .filter((x): x is EducationEntry => x.entryType === 'education')
      .sort((a, b) => a.order - b.order);
    return onlyEdu.length > 0 ? onlyEdu : defaultSkillEdu.education;
  }, [liveSkillsEdu, defaultSkillEdu.education]);

  const skillGroups = useMemo(() => groupSkillsForDisplay(skills), [skills]);

  const projects = useMemo(
    () => liveProjects ?? buildDefaultProjects(),
    [liveProjects],
  );
  const certifications = useMemo(
    () => liveCerts ?? buildDefaultCertifications(),
    [liveCerts],
  );
  const experience = useMemo(
    () => liveExperience ?? buildDefaultExperience(),
    [liveExperience],
  );

  const profile: ProfileSettings = useMemo(() => {
    const primaryEdu = education[0];
    const base = liveProfile ?? PROFILE;
    return {
      ...base,
      education: primaryEdu
        ? {
            institution: primaryEdu.institution,
            degree: primaryEdu.degree,
            period: primaryEdu.period,
            cgpa: primaryEdu.cgpa,
          }
        : PROFILE.education,
    };
  }, [liveProfile, education]);

  const worldConfig = useMemo(
    () => liveWorldConfig ?? DEFAULT_WORLD_CONFIG,
    [liveWorldConfig],
  );

  const loading = !(
    loadedFlags.profile &&
    loadedFlags.skills &&
    loadedFlags.projects &&
    loadedFlags.certs &&
    loadedFlags.exp &&
    loadedFlags.world
  );

  const isLiveSynced = Boolean(
    liveProfile ||
      liveProjects ||
      liveCerts ||
      liveExperience ||
      liveSkillsEdu ||
      liveWorldConfig,
  );

  return {
    profile,
    skills,
    skillGroups,
    education,
    projects,
    certifications,
    experience,
    worldConfig,
    loading,
    isLiveSynced,
    refreshFromFirestore,
  };
}

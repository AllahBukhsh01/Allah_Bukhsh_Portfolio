import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CERTIFICATIONS,
  DEFAULT_WORLD_CONFIG,
  EXPERIENCE,
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  type CertificationItem,
  type EducationEntry,
  type ExperienceItem,
  type ProfileSettings,
  type ProjectItem,
  type SkillEducationItem,
  type SkillEntry,
  type WorldConfig,
} from './portfolioData';
import {
  ADMIN_PRIMARY_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

export function buildDefaultSkillEducation(): {
  skills: SkillEntry[];
  education: EducationEntry[];
} {
  const skills: SkillEntry[] = [];
  let order = 0;
  for (const group of SKILL_GROUPS) {
    for (const item of group.items) {
      const slug = `${group.category}-${item}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 64);
      skills.push({
        id: `skill-${slug || order}`,
        entryType: 'skill',
        name: item,
        category: group.category,
        proficiency: order < 16 ? 90 : 84,
        icon: group.category.includes('AI')
          ? 'brain'
          : group.category.includes('Database')
            ? 'database'
            : group.category.includes('Backend')
              ? 'server'
              : group.category.includes('Programming')
                ? 'code'
                : 'wrench',
        order,
      });
      order += 1;
    }
  }

  const education: EducationEntry[] = [
    {
      id: 'edu-paf-kiet-bs-ai',
      entryType: 'education',
      degree: PROFILE.education.degree,
      institution: PROFILE.education.institution,
      period: PROFILE.education.period,
      cgpa: PROFILE.education.cgpa,
      details:
        'Focused on Machine Learning, Natural Language Processing, Multi-Agent Systems, and Enterprise AI architectures.',
      order: 0,
    },
  ];

  return { skills, education };
}

export function buildDefaultProjects(): ProjectItem[] {
  return PROJECTS.map((p, idx) => ({
    ...p,
    thumbnailUrl: p.thumbnailUrl ?? '',
    demoDisplayMode: p.liveDemoUrl ? 'iframe' : 'card',
    featured: idx < 6,
    order: idx,
  }));
}

export function buildDefaultCertifications(): CertificationItem[] {
  return CERTIFICATIONS.map((c, idx) => ({
    ...c,
    credentialUrl: c.credentialUrl ?? '',
    imageUrl: c.imageUrl ?? '',
    order: idx,
  }));
}

export function buildDefaultExperience(): ExperienceItem[] {
  const defaultTechByCompany: Record<string, string[]> = {
    'arcana-info': ['LangGraph', 'LangChain', 'RAG', 'n8n', 'PostgreSQL', 'LightGBM'],
    foxit: ['C#', 'ASP.NET MVC', 'MySQL', 'RESTful APIs'],
  };
  return EXPERIENCE.map((e, idx) => ({
    ...e,
    techUsed: e.techUsed ?? defaultTechByCompany[e.id] ?? [],
    order: idx,
  }));
}

export function groupSkillsForDisplay(skills: SkillEntry[]) {
  const map = new Map<string, SkillEntry[]>();
  const sorted = [...skills].sort((a, b) => a.order - b.order);
  for (const s of sorted) {
    const list = map.get(s.category) ?? [];
    list.push(s);
    map.set(s.category, list);
  }
  return Array.from(map.entries()).map(([category, entries]) => ({
    category,
    items: entries.map((e) => e.name),
    entries,
  }));
}

export async function bootstrapAdminRecord(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  if (
    user.email?.toLowerCase() === ADMIN_PRIMARY_EMAIL &&
    user.emailVerified
  ) {
    const path = `admins/${user.uid}`;
    try {
      const existing = await getDoc(doc(db, 'admins', user.uid));
      if (!existing.exists()) {
        await setDoc(doc(db, 'admins', user.uid), {
          email: user.email,
          role: 'admin',
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function seedDefaultPortfolioIfEmpty(
  forceReset = false,
): Promise<{ seeded: boolean }> {
  if (!auth.currentUser) return { seeded: false };

  try {
    const worldRef = doc(db, 'world_config', 'main');
    const worldSnap = await getDoc(worldRef);
    const alreadySeeded =
      worldSnap.exists() && worldSnap.data()?.seeded === true;

    if (alreadySeeded && !forceReset) {
      return { seeded: false };
    }

    const existingProjects = await getDocs(
      query(collection(db, 'projects'), limit(1)),
    );
    if (!forceReset && alreadySeeded && !existingProjects.empty) {
      return { seeded: false };
    }

    const batch = writeBatch(db);
    const ts = serverTimestamp();

    // 1. profile_settings/main
    batch.set(doc(db, 'profile_settings', 'main'), {
      name: PROFILE.name,
      role: PROFILE.role,
      headline: PROFILE.headline,
      summary: PROFILE.summary,
      availabilityStatus: PROFILE.availabilityStatus,
      statusBadgeMode: PROFILE.statusBadgeMode ?? 'company',
      statusBadgeLabel: PROFILE.statusBadgeLabel ?? 'Currently at',
      companyLogoUrl: PROFILE.companyLogoUrl ?? '',
      openToWorkBadgeUrl: PROFILE.openToWorkBadgeUrl ?? '',
      email: PROFILE.email,
      phone: PROFILE.phone,
      location: PROFILE.location,
      githubHandle: PROFILE.githubHandle,
      githubUrl: PROFILE.githubUrl,
      linkedinUrl: PROFILE.linkedinUrl,
      resumePdfPath: PROFILE.resumePdfPath,
      avatarGlbUrl: PROFILE.avatarGlbUrl ?? '',
      githubBio: PROFILE.githubBio,
      updatedAt: ts,
    });

    // 2. world_config/main
    batch.set(worldRef, {
      accentColor: DEFAULT_WORLD_CONFIG.accentColor,
      sunlightIntensity: DEFAULT_WORLD_CONFIG.sunlightIntensity,
      enableThemePark: DEFAULT_WORLD_CONFIG.enableThemePark,
      welcomeMessage: DEFAULT_WORLD_CONFIG.welcomeMessage,
      seeded: true,
      updatedAt: ts,
    });

    // 3. skills_education
    const { skills, education } = buildDefaultSkillEducation();
    for (const sk of skills) {
      batch.set(doc(db, 'skills_education', sk.id), {
        entryType: 'skill',
        name: sk.name,
        category: sk.category,
        proficiency: sk.proficiency,
        icon: sk.icon,
        order: sk.order,
        updatedAt: ts,
      });
    }
    for (const edu of education) {
      batch.set(doc(db, 'skills_education', edu.id), {
        entryType: 'education',
        degree: edu.degree,
        institution: edu.institution,
        period: edu.period,
        cgpa: edu.cgpa,
        details: edu.details,
        order: edu.order,
        updatedAt: ts,
      });
    }

    // 4. projects
    for (const proj of buildDefaultProjects()) {
      batch.set(doc(db, 'projects', proj.id), {
        title: proj.title,
        subtitle: proj.subtitle,
        category: proj.category,
        description: proj.description,
        highlights: proj.highlights,
        techStack: proj.techStack,
        githubUrl: proj.githubUrl,
        liveDemoUrl: proj.liveDemoUrl ?? '',
        thumbnailUrl: proj.thumbnailUrl ?? '',
        demoDisplayMode: proj.demoDisplayMode ?? 'card',
        featured: Boolean(proj.featured),
        source: proj.source,
        accentColor: proj.accentColor,
        updatedLabel: proj.updatedLabel,
        order: proj.order ?? 0,
        updatedAt: ts,
      });
    }

    // 5. certifications
    for (const cert of buildDefaultCertifications()) {
      batch.set(doc(db, 'certifications', cert.id), {
        title: cert.title,
        issuer: cert.issuer,
        date: cert.date,
        credentialScope: cert.credentialScope,
        credentialUrl: cert.credentialUrl ?? '',
        accentColor: cert.accentColor,
        serialCode: cert.serialCode,
        imageUrl: cert.imageUrl ?? '',
        order: cert.order ?? 0,
        updatedAt: ts,
      });
    }

    // 6. experience
    for (const exp of buildDefaultExperience()) {
      batch.set(doc(db, 'experience', exp.id), {
        role: exp.role,
        company: exp.company,
        period: exp.period,
        location: exp.location,
        highlights: exp.highlights,
        techUsed: exp.techUsed ?? [],
        order: exp.order ?? 0,
        updatedAt: ts,
      });
    }

    await batch.commit();
    return { seeded: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_defaults');
  }
}

export async function saveProfileSettings(
  profile: Omit<ProfileSettings, 'education'>,
): Promise<void> {
  const path = 'profile_settings/main';
  try {
    await setDoc(doc(db, 'profile_settings', 'main'), {
      name: profile.name.trim(),
      role: profile.role.trim(),
      headline: profile.headline.trim(),
      summary: profile.summary.trim(),
      availabilityStatus: profile.availabilityStatus.trim(),
      statusBadgeMode:
        profile.statusBadgeMode === 'open_to_work' ||
        profile.statusBadgeMode === 'hidden'
          ? profile.statusBadgeMode
          : 'company',
      statusBadgeLabel: (profile.statusBadgeLabel ?? '').trim().slice(0, 60),
      companyLogoUrl: (profile.companyLogoUrl ?? '').trim(),
      openToWorkBadgeUrl: (profile.openToWorkBadgeUrl ?? '').trim(),
      email: profile.email.trim(),
      phone: profile.phone.trim(),
      location: profile.location.trim(),
      githubHandle: profile.githubHandle.trim(),
      githubUrl: profile.githubUrl.trim(),
      linkedinUrl: profile.linkedinUrl.trim(),
      resumePdfPath: profile.resumePdfPath.trim(),
      avatarGlbUrl: (profile.avatarGlbUrl ?? '').trim(),
      githubBio: profile.githubBio.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWorldConfig(config: WorldConfig): Promise<void> {
  const path = 'world_config/main';
  try {
    await setDoc(doc(db, 'world_config', 'main'), {
      accentColor: config.accentColor,
      sunlightIntensity: Number(config.sunlightIntensity),
      enableThemePark: Boolean(config.enableThemePark),
      welcomeMessage: config.welcomeMessage.trim(),
      seeded: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function makeSafeDocId(prefix: string, label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${slug || 'item'}-${rand}`;
}

export async function upsertProject(project: ProjectItem): Promise<void> {
  const id = project.id || makeSafeDocId('proj', project.title);
  const path = `projects/${id}`;
  try {
    await setDoc(doc(db, 'projects', id), {
      title: project.title.trim(),
      subtitle: project.subtitle.trim(),
      category: project.category.trim(),
      description: project.description.trim(),
      highlights: project.highlights.map((h) => h.trim()).filter(Boolean),
      techStack: project.techStack.map((t) => t.trim()).filter(Boolean),
      githubUrl: project.githubUrl.trim(),
      liveDemoUrl: (project.liveDemoUrl ?? '').trim(),
      thumbnailUrl: (project.thumbnailUrl ?? '').trim(),
      demoDisplayMode: project.demoDisplayMode === 'iframe' ? 'iframe' : 'card',
      featured: Boolean(project.featured),
      source: project.source.trim() || 'Portfolio Project',
      accentColor: project.accentColor || '#0D9488',
      updatedLabel: project.updatedLabel.trim() || 'Updated',
      order: Number(project.order ?? 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProject(id: string): Promise<void> {
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCertification(cert: CertificationItem): Promise<void> {
  const id = cert.id || makeSafeDocId('cert', cert.title);
  const path = `certifications/${id}`;
  try {
    await setDoc(doc(db, 'certifications', id), {
      title: cert.title.trim(),
      issuer: cert.issuer.trim(),
      date: cert.date.trim(),
      credentialScope: cert.credentialScope.trim(),
      credentialUrl: (cert.credentialUrl ?? '').trim(),
      accentColor: cert.accentColor || '#0D9488',
      serialCode: cert.serialCode.trim(),
      imageUrl: (cert.imageUrl ?? '').trim(),
      order: Number(cert.order ?? 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCertification(id: string): Promise<void> {
  const path = `certifications/${id}`;
  try {
    await deleteDoc(doc(db, 'certifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSkillEducation(
  item: SkillEducationItem,
): Promise<void> {
  const label = item.entryType === 'skill' ? item.name : item.degree;
  const id =
    item.id || makeSafeDocId(item.entryType === 'skill' ? 'skill' : 'edu', label);
  const path = `skills_education/${id}`;
  try {
    if (item.entryType === 'skill') {
      await setDoc(doc(db, 'skills_education', id), {
        entryType: 'skill',
        name: item.name.trim(),
        category: item.category.trim(),
        proficiency: Math.max(1, Math.min(100, Number(item.proficiency || 85))),
        icon: (item.icon || 'brain').trim(),
        order: Number(item.order ?? 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'skills_education', id), {
        entryType: 'education',
        degree: item.degree.trim(),
        institution: item.institution.trim(),
        period: item.period.trim(),
        cgpa: item.cgpa.trim(),
        details: item.details.trim(),
        order: Number(item.order ?? 0),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSkillEducation(id: string): Promise<void> {
  const path = `skills_education/${id}`;
  try {
    await deleteDoc(doc(db, 'skills_education', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertExperience(exp: ExperienceItem): Promise<void> {
  const id = exp.id || makeSafeDocId('exp', `${exp.company}-${exp.role}`);
  const path = `experience/${id}`;
  try {
    await setDoc(doc(db, 'experience', id), {
      role: exp.role.trim(),
      company: exp.company.trim(),
      period: exp.period.trim(),
      location: exp.location.trim(),
      highlights: exp.highlights.map((h) => h.trim()).filter(Boolean),
      techUsed: (exp.techUsed ?? []).map((t) => t.trim()).filter(Boolean),
      order: Number(exp.order ?? 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExperience(id: string): Promise<void> {
  const path = `experience/${id}`;
  try {
    await deleteDoc(doc(db, 'experience', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistCollectionOrder<T extends { id: string }>(
  collectionName: 'projects' | 'certifications' | 'skills_education' | 'experience',
  orderedItems: T[],
  buildPayload: (item: T, idx: number) => Record<string, unknown>,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const ts = serverTimestamp();
    orderedItems.forEach((item, idx) => {
      batch.set(doc(db, collectionName, item.id), {
        ...buildPayload(item, idx),
        order: idx,
        updatedAt: ts,
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionName);
  }
}

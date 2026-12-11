export type LandmarkId =
  | 'spawn'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'experience'
  | 'minigame'
  | 'contact';

export interface LandmarkConfig {
  id: LandmarkId;
  label: string;
  position: [number, number, number];
  subtitle: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Agentic AI & RAG' | 'Enterprise & Automation' | 'ML, NLP & Systems' | string;
  description: string;
  highlights: string[];
  techStack: string[];
  githubUrl: string;
  liveDemoUrl?: string;
  thumbnailUrl?: string;
  demoDisplayMode?: 'iframe' | 'card';
  featured?: boolean;
  source: 'Resume & GitHub' | 'GitHub Repository' | 'Resume Key Project' | string;
  accentColor: string;
  updatedLabel: string;
  order?: number;
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  credentialScope: string;
  credentialUrl?: string;
  accentColor: string;
  serialCode: string;
  imageUrl?: string;
  order?: number;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  location: string;
  highlights: string[];
  techUsed?: string[];
  order?: number;
}

export interface SkillGroup {
  category: string;
  items: string[];
}

export interface SkillEntry {
  id: string;
  entryType: 'skill';
  name: string;
  category: string;
  proficiency: number;
  icon: string;
  order: number;
}

export interface EducationEntry {
  id: string;
  entryType: 'education';
  degree: string;
  institution: string;
  period: string;
  cgpa: string;
  details: string;
  order: number;
}

export type SkillEducationItem = SkillEntry | EducationEntry;

export type StatusBadgeMode = 'company' | 'open_to_work' | 'hidden';

export interface ProfileSettings {
  name: string;
  role: string;
  headline: string;
  summary: string;
  availabilityStatus: string;
  statusBadgeMode?: StatusBadgeMode;
  statusBadgeLabel?: string;
  companyLogoUrl?: string;
  openToWorkBadgeUrl?: string;
  email: string;
  phone: string;
  location: string;
  githubHandle: string;
  githubUrl: string;
  linkedinUrl: string;
  resumePdfPath: string;
  avatarGlbUrl: string | null;
  githubBio: string;
  education: {
    institution: string;
    degree: string;
    period: string;
    cgpa: string;
  };
}

export interface WorldConfig {
  accentColor: string;
  sunlightIntensity: number;
  enableThemePark: boolean;
  welcomeMessage: string;
  seeded?: boolean;
}

export const DEFAULT_WORLD_CONFIG: WorldConfig = {
  accentColor: '#0D9488',
  sunlightIntensity: 1.85,
  enableThemePark: true,
  welcomeMessage: 'Drag to orbit · Right-drag to pan · Scroll to zoom · WASD to walk',
};

export const PROFILE: ProfileSettings = {
  name: 'Allah Bukhsh',
  role: 'AI Engineer',
  headline: 'Building Agentic AI, RAG Systems & Enterprise LLM Workflows',
  summary:
    'AI Engineer with experience in LLM-powered conversational systems and agentic workflows for the banking and insurance sectors. Skilled in developing Retrieval-Augmented Generation (RAG) pipelines and multi-agent architectures using LangChain, LangGraph, and n8n, with Python and FastAPI for enterprise system integration. Additional background in natural language processing, time-series forecasting, and backend development. Holds a BS in Artificial Intelligence (PAF-KIET, 2026).',
  availabilityStatus: 'Open to AI Engineering Roles',
  statusBadgeMode: 'company',
  statusBadgeLabel: 'Currently at',
  companyLogoUrl: '',
  openToWorkBadgeUrl: '',
  email: 'allahbukhsh822@gmail.com',
  phone: '+92 302 0128142',
  location: 'Karachi, Pakistan',
  githubHandle: 'AllahBukhsh01',
  githubUrl: 'https://github.com/AllahBukhsh01',
  linkedinUrl: 'https://www.linkedin.com/in/allah-bukhsh-baloch',
  resumePdfPath: '/assets/aistudio/Allah_Bukhsh_84dba20c.pdf',
  education: {
    institution: 'PAF-Karachi Institute of Economics & Technology (PAF-KIET)',
    degree: 'Bachelor of Science in Artificial Intelligence',
    period: '2021 – 2026',
    cgpa: 'CGPA: 3.36/4.0',
  },
  githubBio:
    'AI Engineer | Python Developer | Data Collection & Annotation | Computer Vision Enthusiast',
  avatarGlbUrl: null,
};

export const LANDMARKS: LandmarkConfig[] = [
  {
    id: 'spawn',
    label: 'Spawn',
    position: [0, 0, 2.5],
    subtitle: 'Courtyard Plaza',
  },
  {
    id: 'skills',
    label: 'Skills',
    position: [-10.4, 0, -1.6],
    subtitle: 'AI Lab & Tech Tower',
  },
  {
    id: 'projects',
    label: 'Projects',
    position: [0, 0, -14.2],
    subtitle: 'Project Exhibition Arcade',
  },
  {
    id: 'certifications',
    label: 'Certs',
    position: [13.5, 0, -8.2],
    subtitle: 'Hall of Fame Pavilion',
  },
  {
    id: 'experience',
    label: 'Experience',
    position: [10.5, 0, 8.5],
    subtitle: 'Career Bridge',
  },
  {
    id: 'minigame',
    label: 'Arena',
    position: [-10.5, 0, 9.5],
    subtitle: 'AI Mini-Game Arena',
  },
  {
    id: 'contact',
    label: 'Contact',
    position: [17.0, 0, 13.5],
    subtitle: 'Overlook Mailbox',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    category: 'Programming Languages',
    items: ['Python', 'C#', 'JavaScript', 'SQL'],
  },
  {
    category: 'AI & Machine Learning',
    items: [
      'LLMs',
      'Prompt Engineering',
      'RAG',
      'LangChain',
      'LangGraph',
      'LlamaIndex',
      'Multi-Agent Systems',
      'NLP',
      'Transformers (BERT-family)',
      'Hugging Face',
      'LightGBM',
      'Time-Series Forecasting',
    ],
  },
  {
    category: 'Backend & APIs',
    items: ['FastAPI', 'RESTful APIs', 'ASP.NET MVC'],
  },
  {
    category: 'Databases & Vector Stores',
    items: ['PostgreSQL', 'MySQL', 'Oracle', 'Pinecone', 'ChromaDB'],
  },
  {
    category: 'Tools & Observability',
    items: [
      'n8n',
      'Arize Phoenix',
      'LangSmith',
      'Git / GitHub',
      'Google Colab',
      'VS Code',
    ],
  },
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    id: 'arcana-info',
    role: 'Associate AI Engineer',
    company: 'Arcana Info',
    period: 'March 2026 – Present',
    location: 'Karachi, Pakistan',
    highlights: [
      'Developed LLM-based AI chatbots and agentic AI systems for enterprise banking and insurance clients.',
      'Built agentic workflows using LangChain, LangGraph, and RAG pipelines to deliver intelligent, context-aware chatbot responses with reduced hallucination.',
      'Designed and automated n8n workflows for document comparison and validation with core banking systems (ABC-Bank Schedule of Charges), including LLM-based extraction & comparison, PostgreSQL integration, and automated HTML/PDF report generation.',
      'Worked on a transaction forecasting pipeline (LightGBM, calendar/lag/rolling features) that improved forecast correlation over a SARIMA baseline.',
    ],
  },
  {
    id: 'foxit',
    role: 'Trainee Software Engineer',
    company: 'Foxit Pvt. Ltd.',
    period: 'Oct 2024 – May 2025',
    location: 'Karachi, Pakistan',
    highlights: [
      'Developed and maintained backend systems and RESTful APIs using ASP.NET MVC with a Code-First approach, collaborating with frontend developers to enhance dynamic web interfaces.',
      'Designed and executed complex MySQL queries for efficient data integration, management, and application support.',
      'Worked on Excel and PDF report generation for internal operations and client reporting.',
    ],
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'cross-sell-multi-agent',
    title: 'Cross-Sell / Up-Sell Multi-Agent System',
    subtitle: 'Multilingual LangGraph Orchestration (POC)',
    category: 'Agentic AI & RAG',
    description:
      'Multilingual agentic framework built in Python using LangGraph with 7+ specialized agents to process emails and call transcripts for context-aware banking/insurance responses.',
    highlights: [
      'Orchestrates 7+ specialized LangGraph agents for routing, compliance verification, and response generation.',
      'Integrates cross-sell/up-sell product recommendation capabilities across multilingual inputs.',
      'Instrumented with end-to-end LLM observability and trace evaluation.',
    ],
    techStack: ['Python', 'LangGraph', 'Multi-Agent', 'LLM Observability'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#0D9488',
    updatedLabel: 'Enterprise POC',
  },
  {
    id: 'voice-text-chatbot',
    title: 'Intelligent Voice & Text Chatbot',
    subtitle: 'Multi-Agent RAG & Arize Phoenix Observability (POC)',
    category: 'Agentic AI & RAG',
    description:
      'Conversational AI built from scratch in Python using Multi-Agent Orchestration, LangChain, and RAG with scalable document ingestion and database retrieval.',
    highlights: [
      'Designed from scratch with Python, LangChain, and RAG pipelines for context-aware retrieval.',
      'Integrated relational/vector databases and automated document ingestion.',
      'Implemented Arize Phoenix for LLM trace tracking, latency diagnostics, and performance monitoring.',
    ],
    techStack: ['Python', 'LangChain', 'RAG', 'Arize Phoenix'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#3B82A6',
    updatedLabel: 'Enterprise POC',
  },
  {
    id: 'icao-converter-eci',
    title: 'ICAO Converter by ECI',
    subtitle: 'Live Web Deployment on Vercel',
    category: 'ML, NLP & Systems',
    description:
      'Production-deployed Python web application for ICAO standards conversion hosted on Vercel, extracted directly from GitHub repository AllahBukhsh01/ICAO-Converter-By-ECI.',
    highlights: [
      'Deployed live web service accessible directly inside the interactive Glass Modal iframe.',
      'Built with Python backend logic and streamlined conversion interface.',
    ],
    techStack: ['Python', 'Web App', 'Vercel'],
    githubUrl: 'https://github.com/AllahBukhsh01/ICAO-Converter-By-ECI',
    liveDemoUrl: 'https://icao-converter-by-eci-five.vercel.app',
    source: 'GitHub Repository',
    accentColor: '#4F7CAC',
    updatedLabel: 'Live Demo',
  },
  {
    id: 'soc-verification-n8n',
    title: 'SOC Verification Workflow',
    subtitle: 'Automated Banking Schedule of Charges Pipeline',
    category: 'Enterprise & Automation',
    description:
      'Automated n8n workflow to extract, compare, and verify Schedule of Charges (SOC) documents across banking periods with PostgreSQL persistence and HTML/PDF reporting.',
    highlights: [
      'Automates multi-period banking Schedule of Charges comparison and anomaly flagging.',
      'Combines LLM extraction with PostgreSQL state tracking and automated HTML/PDF reports.',
    ],
    techStack: ['n8n', 'LLMs', 'PostgreSQL', 'HTML/PDF'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#D97757',
    updatedLabel: 'Banking Automation',
  },
  {
    id: 'medical-chatbot-rag',
    title: 'Medical Chatbot (LLMs + Pinecone)',
    subtitle: 'End-to-End Clinical Knowledge RAG System',
    category: 'Agentic AI & RAG',
    description:
      'Retrieval-Augmented Generation medical chatbot built with LLMs, LangChain, Pinecone vector database, Flask web server, and AWS deployment workflow.',
    highlights: [
      'Semantic document chunking and vector indexing in Pinecone for medical literature lookup.',
      'Flask API interface connecting LangChain retrieval chains with LLM synthesis.',
    ],
    techStack: ['LangChain', 'Pinecone', 'Flask', 'AWS'],
    githubUrl:
      'https://github.com/AllahBukhsh01/Medical_Chatbot_Using_LLMs_LangChain_Pinecone_Flask-AWS',
    source: 'GitHub Repository',
    accentColor: '#2A9D8F',
    updatedLabel: 'GitHub · Starred',
  },
  {
    id: 'fpaac-post-quantum',
    title: 'FPAAC: Post-Quantum IoT Auth',
    subtitle: '4-Factor MFA & Hybrid RBAC+ABAC System',
    category: 'Enterprise & Automation',
    description:
      'FastAPI-based authentication architecture implementing post-quantum cryptography, 4-factor MFA, hybrid RBAC+ABAC access control, and multi-tenant device isolation.',
    highlights: [
      'Post-quantum cryptographic primitives protecting IoT device onboarding and sessions.',
      'Enforces 4-factor authentication alongside hybrid Role- and Attribute-Based Access Control.',
    ],
    techStack: ['FastAPI', 'Post-Quantum Crypto', 'RBAC+ABAC', 'Python'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#6D72C3',
    updatedLabel: 'Security Architecture',
  },
  {
    id: 'bank-compliance-chatbot',
    title: 'Bank Compliance Chat Bot 1.0',
    subtitle: 'State Bank Regulatory Assistant',
    category: 'Agentic AI & RAG',
    description:
      'Conversational compliance assistant focused on State Bank regulatory circulars and policy lookup, built and versioned on GitHub.',
    highlights: [
      'Targets banking regulatory compliance queries with structured retrieval pipelines.',
      'Designed for accurate policy citation and domain-specific banking terminology.',
    ],
    techStack: ['Python', 'Jupyter', 'RAG', 'Compliance'],
    githubUrl: 'https://github.com/AllahBukhsh01/Bank_Compliance_Chat_Bot_1.0',
    source: 'GitHub Repository',
    accentColor: '#2E8B57',
    updatedLabel: '2026 Repo',
  },
  {
    id: 'arabic-dialect-nlp',
    title: 'Arabic Dialect & Sentiment Ensemble',
    subtitle: 'Multi-Task Transformer NLP Competition',
    category: 'ML, NLP & Systems',
    description:
      'Multi-task ensemble built with AraBERT, CAMeLBERT-Mix, and MARBERTv2 for joint Arabic dialect identification and sentiment classification.',
    highlights: [
      'Ensembles three specialized Arabic BERT architectures for joint multi-task inference.',
      'Balances regional dialect nuances with fine-grained sentiment polarity.',
    ],
    techStack: ['AraBERT', 'CAMeLBERT-Mix', 'MARBERTv2', 'Hugging Face'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#C96E8A',
    updatedLabel: 'NLP Competition',
  },
  {
    id: 'self-driving-rl-dqn',
    title: 'Self-Driving Car Simulation (RL & DQN)',
    subtitle: 'Deep Q-Network Autonomous Navigation',
    category: 'ML, NLP & Systems',
    description:
      'Reinforcement learning simulation environment where an autonomous agent learns obstacle avoidance and lane navigation using Deep Q-Networks in Python.',
    highlights: [
      'Implements experience replay and target Q-networks for stable autonomous policy convergence.',
    ],
    techStack: ['Python', 'Reinforcement Learning', 'DQN'],
    githubUrl:
      'https://github.com/AllahBukhsh01/SelfDrivingCar_Simulation_Using_RL_And_DQN',
    source: 'GitHub Repository',
    accentColor: '#D98A4E',
    updatedLabel: 'RL Simulation',
  },
  {
    id: 'language-translation-tool',
    title: 'AI Language Translation Tool',
    subtitle: 'Real-Time Multilingual Translator & TTS',
    category: 'ML, NLP & Systems',
    description:
      'Python and Streamlit web application delivering real-time multilingual translation, automatic language detection, translation history, and text-to-speech playback.',
    highlights: [
      'Automatic source language detection with instant copy and text-to-speech synthesis.',
    ],
    techStack: ['Python', 'Streamlit', 'NLP', 'TTS'],
    githubUrl: 'https://github.com/AllahBukhsh01/Language_Translation_Tool',
    source: 'GitHub Repository',
    accentColor: '#3D9991',
    updatedLabel: 'NLP Web App',
  },
  {
    id: 'payday-ems',
    title: 'PayDay: Employee Management System',
    subtitle: 'ASP.NET MVC & MySQL Backend Platform',
    category: 'Enterprise & Automation',
    description:
      'Enterprise employee management backend and RESTful API suite built with ASP.NET MVC Code-First architecture and complex MySQL data operations.',
    highlights: [
      'Implemented RESTful endpoints, Code-First entity models, and operational reporting.',
    ],
    techStack: ['C#', 'ASP.NET MVC', 'MySQL', 'RESTful APIs'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#5B84B1',
    updatedLabel: 'Backend System',
  },
  {
    id: 'branch-cash-optimization',
    title: 'Branch Cash Optimization (RCA)',
    subtitle: 'Banking Liquidity & Transaction Pattern Analysis',
    category: 'Enterprise & Automation',
    description:
      'Root cause analysis (RCA) evaluating branch cash credit and debit transaction flows to identify liquidity optimization opportunities across bank branches.',
    highlights: [
      'Analyzed branch credit/debit cash ratios to uncover surplus/shortage drivers.',
    ],
    techStack: ['Python', 'Time-Series', 'LightGBM', 'RCA'],
    githubUrl: 'https://github.com/AllahBukhsh01',
    source: 'Resume Key Project',
    accentColor: '#C6923A',
    updatedLabel: 'Banking Analytics',
  },
];

export const CERTIFICATIONS: CertificationItem[] = [
  {
    id: 'cert-ml-python',
    title: 'Machine Learning with Python',
    issuer: 'IBM / Coursera',
    date: 'Nov 2025',
    credentialScope: 'Supervised & Unsupervised Learning · Scikit-Learn',
    accentColor: '#3B82A6',
    serialCode: 'IBM-ML-2025-01',
  },
  {
    id: 'cert-dl-keras',
    title: 'Introduction to Deep Learning & Neural Networks with Keras',
    issuer: 'IBM / Coursera',
    date: 'Nov 2025',
    credentialScope: 'Neural Architectures · Backpropagation · Keras',
    accentColor: '#4F7CAC',
    serialCode: 'IBM-DL-2025-02',
  },
  {
    id: 'cert-build-ai-agent',
    title: 'Intelligent by Design: Build an AI Agent',
    issuer: 'IBM SkillsBuild',
    date: 'Apr 2026',
    credentialScope: 'Agent Architecture · Tool Use · Reasoning Loops',
    accentColor: '#0D9488',
    serialCode: 'IBM-SB-2026-03',
  },
  {
    id: 'cert-unleashing-agents',
    title: 'Unleashing the Power of AI Agents',
    issuer: 'IBM SkillsBuild',
    date: 'Jun 2026',
    credentialScope: 'Multi-Agent Orchestration · Enterprise Workflows',
    accentColor: '#2A9D8F',
    serialCode: 'IBM-SB-2026-04',
  },
  {
    id: 'cert-intro-rag',
    title: 'Introduction to Retrieval Augmented Generation',
    issuer: 'IBM SkillsBuild',
    date: 'Jun 2026',
    credentialScope: 'Embeddings · Vector Retrieval · Grounded Synthesis',
    accentColor: '#4D9078',
    serialCode: 'IBM-SB-2026-05',
  },
  {
    id: 'cert-enterprise-design',
    title: 'Enterprise Design Thinking Practitioner',
    issuer: 'IBM SkillsBuild',
    date: 'Jun 2026',
    credentialScope: 'Human-Centered Engineering · Rapid Iteration',
    accentColor: '#D97757',
    serialCode: 'IBM-SB-2026-06',
  },
];

export type ParkAttractionId =
  | 'explore'
  | 'coaster'
  | 'safari-drive'
  | 'safari-auto'
  | 'ferris'
  | 'bumper';

export interface SafariTriviaStop {
  id: string;
  landmark: string;
  title: string;
  fact: string;
  accent: string;
}

export const SAFARI_TRIVIA: SafariTriviaStop[] = [
  {
    id: 'trivia-spawn',
    landmark: 'Spawn Plaza',
    title: 'Allah Bukhsh · AI Engineer',
    fact: 'BS in Artificial Intelligence at PAF-KIET (CGPA 3.36/4.0), specializing in enterprise LLM & multi-agent systems.',
    accent: '#0F766E',
  },
  {
    id: 'trivia-skills',
    landmark: 'AI Skills Lab',
    title: 'Agentic & RAG Stack',
    fact: 'Builds production pipelines with LangGraph, LangChain, LlamaIndex, FastAPI, PostgreSQL, Pinecone & Arize Phoenix.',
    accent: '#14B8A6',
  },
  {
    id: 'trivia-projects',
    landmark: 'Projects Arcade',
    title: '7+ Specialized LangGraph Agents',
    fact: 'Engineered a multilingual Cross-Sell/Up-Sell Multi-Agent POC plus a live Vercel deployment (ICAO Converter by ECI).',
    accent: '#0EA5E9',
  },
  {
    id: 'trivia-certs',
    landmark: 'Hall of Fame Pavilion',
    title: '6 Verified IBM Credentials',
    fact: 'Certified across IBM SkillsBuild AI Agents, RAG, Deep Learning with Keras, and Machine Learning with Python.',
    accent: '#D97706',
  },
  {
    id: 'trivia-experience',
    landmark: 'Experience Trail',
    title: 'Arcana Info & Foxit Pvt. Ltd.',
    fact: 'Automated banking Schedule of Charges comparison via n8n + LLMs + PostgreSQL and shipped ASP.NET MVC APIs.',
    accent: '#3B82A6',
  },
  {
    id: 'trivia-arena',
    landmark: 'Theme Park Arena',
    title: 'Transaction Forecasting & NLP',
    fact: 'Improved LightGBM transaction forecasts over SARIMA and ensembled AraBERT, CAMeLBERT-Mix & MARBERTv2.',
    accent: '#EC4899',
  },
];


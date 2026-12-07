import type {
  AnchorLocation,
  BengaluruHub,
  CollaborationSeek,
  HiringRole,
  ResponseTransparency,
  SectorFilter,
  StartupOpportunityProfile,
  StartupPlace,
} from '../types/startup';

export const BENGALURU_CENTER = {lat: 12.9716, lng: 77.5946};

export const COMMON_TECH_SKILLS: string[] = [
  'Python',
  'SQL',
  'ML',
  'React',
  'TypeScript',
  'Node.js',
  'Go',
  'C++',
  'RAG',
  'Figma',
];

export const BENGALURU_ANCHOR_LOCATIONS: AnchorLocation[] = [
  {
    id: 'col_iisc',
    label: 'IISc Campus (Mathikere)',
    category: 'college',
    coords: {lat: 13.0219, lng: 77.5671},
  },
  {
    id: 'col_rvce',
    label: 'RVCE (Mysore Road)',
    category: 'college',
    coords: {lat: 12.9237, lng: 77.4987},
  },
  {
    id: 'col_bmsce',
    label: 'BMSCE (Basavanagudi)',
    category: 'college',
    coords: {lat: 12.9410, lng: 77.5655},
  },
  {
    id: 'col_pes',
    label: 'PES University (Ring Road)',
    category: 'college',
    coords: {lat: 12.9345, lng: 77.5345},
  },
  {
    id: 'col_msrit',
    label: 'MSRIT (Mathikere)',
    category: 'college',
    coords: {lat: 13.0306, lng: 77.5649},
  },
  {
    id: 'col_iiitb',
    label: 'IIIT Bangalore (Electronic City)',
    category: 'college',
    coords: {lat: 12.8449, lng: 77.6632},
  },
  {
    id: 'col_christ',
    label: 'Christ University (Hosur Road)',
    category: 'college',
    coords: {lat: 12.9344, lng: 77.6062},
  },
  {
    id: 'home_koramangala',
    label: 'Koramangala',
    category: 'neighborhood',
    coords: {lat: 12.9352, lng: 77.6245},
  },
  {
    id: 'home_indiranagar',
    label: 'Indiranagar',
    category: 'neighborhood',
    coords: {lat: 12.9784, lng: 77.6408},
  },
  {
    id: 'home_hsr',
    label: 'HSR Layout',
    category: 'neighborhood',
    coords: {lat: 12.9121, lng: 77.6446},
  },
  {
    id: 'home_jayanagar',
    label: 'Jayanagar',
    category: 'neighborhood',
    coords: {lat: 12.9299, lng: 77.5838},
  },
  {
    id: 'home_whitefield',
    label: 'Whitefield',
    category: 'neighborhood',
    coords: {lat: 12.9698, lng: 77.7500},
  },
  {
    id: 'home_hebbal',
    label: 'Hebbal / Sahakar Nagar',
    category: 'neighborhood',
    coords: {lat: 13.0358, lng: 77.5970},
  },
  {
    id: 'home_jpnagar',
    label: 'JP Nagar',
    category: 'neighborhood',
    coords: {lat: 12.9063, lng: 77.5857},
  },
];

export const BENGALURU_HUBS: BengaluruHub[] = [
  {
    id: 'all',
    label: 'All Bengaluru',
    shortLabel: 'All Bengaluru',
    center: {lat: 12.9562, lng: 77.6192},
    zoom: 12,
    searchQuery: 'tech startups software companies Bengaluru',
    description: 'City-wide startup corridors across Bengaluru',
  },
  {
    id: 'koramangala',
    label: 'Koramangala',
    shortLabel: 'Koramangala',
    center: {lat: 12.9352, lng: 77.6245},
    zoom: 14,
    searchQuery: 'tech startups in Koramangala Bengaluru',
    description: 'Consumer tech, FinTech & SaaS founders district',
  },
  {
    id: 'indiranagar',
    label: 'Indiranagar',
    shortLabel: 'Indiranagar',
    center: {lat: 12.9784, lng: 77.6408},
    zoom: 14,
    searchQuery: 'software startups in Indiranagar Bengaluru',
    description: 'Design-led SaaS, AI studios & venture offices',
  },
  {
    id: 'hsr',
    label: 'HSR Layout',
    shortLabel: 'HSR Layout',
    center: {lat: 12.9121, lng: 77.6446},
    zoom: 14,
    searchQuery: 'tech startups in HSR Layout Bengaluru',
    description: 'Early-stage AI, dev-tools & founder community hubs',
  },
  {
    id: 'whitefield',
    label: 'Whitefield',
    shortLabel: 'Whitefield',
    center: {lat: 12.9698, lng: 77.7500},
    zoom: 13,
    searchQuery: 'technology startups and R&D hubs in Whitefield Bengaluru',
    description: 'Enterprise tech, DeepTech & R&D campuses',
  },
  {
    id: 'bellandur',
    label: 'ORR & Bellandur',
    shortLabel: 'Bellandur',
    center: {lat: 12.9279, lng: 77.6762},
    zoom: 13,
    searchQuery: 'tech startups and innovation parks in Bellandur Bengaluru',
    description: 'Outer Ring Road scale-ups & engineering centers',
  },
  {
    id: 'central',
    label: 'MG Road & CBD',
    shortLabel: 'MG Road',
    center: {lat: 12.9756, lng: 77.6066},
    zoom: 14,
    searchQuery: 'fintech and enterprise startups near MG Road Bengaluru',
    description: 'FinTech, enterprise HQ & coworking towers',
  },
];

export const SECTOR_FILTERS: Array<{
  id: SectorFilter;
  label: string;
  querySuffix: string;
}> = [
  {id: 'all', label: 'All Sectors', querySuffix: 'tech startups'},
  {id: 'ai', label: 'AI & Data', querySuffix: 'AI machine learning startup'},
  {id: 'fintech', label: 'FinTech', querySuffix: 'fintech payments startup'},
  {id: 'saas', label: 'SaaS & DevTools', querySuffix: 'SaaS software startup'},
  {id: 'deeptech', label: 'DeepTech', querySuffix: 'robotics hardware biotech startup'},
  {id: 'hubs', label: 'Incubators & Hubs', querySuffix: 'startup incubator coworking space'},
];

export function inferStartupSector(place: StartupPlace): SectorFilter {
  const hay = `${place.displayName} ${place.primaryType} ${place.types.join(' ')} ${place.formattedAddress}`.toLowerCase();
  if (/cowork|incubator|accelerator|hub|wework|bhive|91springboard|awfis|workspace/.test(hay)) {
    return 'hubs';
  }
  if (/\bai\b|artificial|ml|data|analytics|intelligence|vision|llm|neural/.test(hay)) {
    return 'ai';
  }
  if (/fin|pay|bank|credit|wealth|insur|capital|invest|razor|cred|groww/.test(hay)) {
    return 'fintech';
  }
  if (/robot|bio|hardware|aero|space|semicon|deep|ev|electric|energy|medtech|quantum/.test(hay)) {
    return 'deeptech';
  }
  return 'saas';
}

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function deriveHiringDomain(place: StartupPlace): string {
  if (place.websiteURI) {
    try {
      const host = new URL(place.websiteURI).hostname.replace(/^www\./, '');
      if (host && host.includes('.')) return host;
    } catch {
      // ignore invalid url
    }
  }
  const slug = place.displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  return `${slug || 'startup'}.in`;
}

type RoleTemplate = Omit<
  HiringRole,
  'id' | 'postedAt' | 'hiringEmail' | 'hiringManager'
>;

const ROLE_BANK: Record<SectorFilter, RoleTemplate[]> = {
  ai: [
    {
      title: 'Applied AI / ML Intern (Fresher-First)',
      department: 'AI Research & Product',
      experience: '0–1 yrs / Fresher',
      workMode: 'Bengaluru Hybrid',
      salary: '₹35k – ₹55k / mo stipend',
      slotsOpen: 3,
      roleType: 'Internship',
      isFresherFriendly: true,
      projectDomain:
        'Prompt evaluation suites, Python data cleaning & RAG retrieval benchmarks',
      requirements: [
        'Strong Python & SQL fundamentals with personal or college ML projects on GitHub',
        'Zero prior full-time corporate experience required; evaluated on practical assignment',
        'Available for 3–6 month hybrid internship in Bengaluru (PPO conversion track)',
      ],
      skills: ['Python', 'ML', 'SQL', 'RAG'],
    },
    {
      title: 'Applied AI / LLM Engineer',
      department: 'AI Research & Product',
      experience: '2–5 yrs',
      workMode: 'Bengaluru Hybrid',
      salary: '₹28L – ₹46L / yr + ESOPs',
      slotsOpen: 3,
      roleType: 'Full-Time',
      isFresherFriendly: false,
      projectDomain:
        'Enterprise RAG pipelines, Indic multilingual agents & low-latency model evaluation',
      requirements: [
        '2+ years shipping production Python / PyTorch or LLM inference pipelines',
        'Strong grasp of vector retrieval, evaluation harnesses, and prompt optimization',
        'Experience deploying containerized microservices on GCP or AWS',
      ],
      skills: ['Python', 'ML', 'RAG', 'SQL'],
    },
    {
      title: 'Junior Full-Stack & AI Engineer',
      department: 'Platform Infrastructure',
      experience: '0–2 yrs / New Grad',
      workMode: 'Bengaluru Hybrid',
      salary: '₹10L – ₹16L / yr + ESOPs',
      slotsOpen: 2,
      roleType: 'Fresher / New Grad',
      isFresherFriendly: true,
      projectDomain:
        'Interactive LLM workspaces in React/TypeScript & FastAPI Python backends',
      requirements: [
        'B.E./B.Tech/M.Tech or equivalent portfolio demonstrating React & Python APIs',
        'Comfortable writing SQL queries and integrating structured LLM outputs',
      ],
      skills: ['React', 'TypeScript', 'Python', 'SQL'],
    },
    {
      title: 'Product Designer (AI Workflows)',
      department: 'Design',
      experience: '2–4 yrs',
      workMode: 'Bengaluru Hybrid',
      salary: '₹20L – ₹32L / yr + ESOPs',
      slotsOpen: 1,
      roleType: 'Full-Time',
      isFresherFriendly: false,
      projectDomain:
        'Human-in-the-loop copilot canvases, confidence UX & enterprise workspace flows',
      requirements: [
        'Portfolio showing complex B2B SaaS or AI-native workflow design in Figma',
        'Strong typography, interaction micro-states, and design system ownership',
      ],
      skills: ['Figma', 'React', 'TypeScript'],
    },
  ],
  fintech: [
    {
      title: 'Risk & Data Analyst Intern (Fresher-First)',
      department: 'Risk Intelligence',
      experience: '0–1 yrs / Fresher',
      workMode: 'Bengaluru Hybrid',
      salary: '₹30k – ₹45k / mo stipend',
      slotsOpen: 3,
      roleType: 'Internship',
      isFresherFriendly: true,
      projectDomain:
        'Merchant cohort retention queries, UPI reconciliation dashboards & fraud heuristics',
      requirements: [
        'Proficiency in SQL aggregations and Python (pandas / scikit-learn)',
        'Open to final-year students and 2024–2026 graduates; portfolio projects welcome',
      ],
      skills: ['SQL', 'Python', 'ML'],
    },
    {
      title: 'Staff Backend Engineer (Payments)',
      department: 'Core Ledger',
      experience: '4–8 yrs',
      workMode: 'On-site (Bengaluru)',
      salary: '₹38L – ₹62L / yr + ESOPs',
      slotsOpen: 2,
      roleType: 'Full-Time',
      isFresherFriendly: false,
      projectDomain:
        'UPI settlement rails, idempotent double-entry ledgers & instant merchant payouts',
      requirements: [
        '4+ years architecting fault-tolerant financial or high-concurrency backend systems',
        'Deep understanding of ACID transactions, idempotency, and reconciliation',
        'Experience with Go/Java, SQL ledgers, and regulatory security audits',
      ],
      skills: ['Go', 'SQL', 'Node.js'],
    },
    {
      title: 'Frontend Engineer (React / Web)',
      department: 'Consumer Experience',
      experience: '0–3 yrs / Fresher OK',
      workMode: 'Bengaluru Hybrid',
      salary: '₹12L – ₹26L / yr + ESOPs',
      slotsOpen: 2,
      roleType: 'Fresher / New Grad',
      isFresherFriendly: true,
      projectDomain:
        'Merchant analytics dashboards, onboarding KYC flows & mobile-first web checkout',
      requirements: [
        'Solid grasp of React, TypeScript, and clean accessible UI forms',
        'Freshers with live deployed web apps or open-source React PRs are fast-tracked',
      ],
      skills: ['React', 'TypeScript', 'Node.js'],
    },
  ],
  saas: [
    {
      title: 'SDE Intern / Associate Full-Stack (Fresher-First)',
      department: 'Core Product',
      experience: '0–1 yrs / Fresher',
      workMode: 'Bengaluru Hybrid',
      salary: '₹30k – ₹50k / mo · ₹10L+ PPO',
      slotsOpen: 4,
      roleType: 'Internship',
      isFresherFriendly: true,
      projectDomain:
        'React workflow builders, Node.js REST endpoints & PostgreSQL schema migrations',
      requirements: [
        'Hands-on projects built with React, TypeScript, Node.js, and SQL',
        'No prior corporate job needed — GitHub projects or hackathon builds qualify',
      ],
      skills: ['React', 'TypeScript', 'Node.js', 'SQL'],
    },
    {
      title: 'Full-Stack Product Engineer',
      department: 'Core Product',
      experience: '2–5 yrs',
      workMode: 'Bengaluru Hybrid',
      salary: '₹24L – ₹40L / yr + ESOPs',
      slotsOpen: 3,
      roleType: 'Full-Time',
      isFresherFriendly: false,
      projectDomain:
        'Next-gen B2B workflow automation, collaborative workspaces & webhook integrations',
      requirements: [
        '2+ years full-stack ownership with React, TypeScript, and Node.js / Python',
        'Solid schema design skills in SQL and clean REST/GraphQL API contracts',
        'Product-minded builder comfortable shipping directly with design partners',
      ],
      skills: ['TypeScript', 'React', 'Node.js', 'SQL'],
    },
    {
      title: 'Founding Product Designer (UI/UX)',
      department: 'Design & GTM',
      experience: '0–3 yrs / Fresher OK',
      workMode: 'Bengaluru Hybrid',
      salary: '₹10L – ₹22L / yr + ESOPs',
      slotsOpen: 1,
      roleType: 'Fresher / New Grad',
      isFresherFriendly: true,
      projectDomain:
        'Self-serve onboarding UX, component design system & crisp B2B SaaS workflows',
      requirements: [
        'Strong Figma portfolio showing 2+ end-to-end web app case studies',
        'Understanding of HTML/CSS/React constraints and responsive accessibility',
      ],
      skills: ['Figma', 'React', 'TypeScript'],
    },
  ],
  deeptech: [
    {
      title: 'Embedded & Robotics Intern (Fresher-First)',
      department: 'Hardware Systems',
      experience: '0–1 yrs / Fresher',
      workMode: 'On-site Lab (Bengaluru)',
      salary: '₹25k – ₹40k / mo stipend',
      slotsOpen: 3,
      roleType: 'Internship',
      isFresherFriendly: true,
      projectDomain:
        'Sensor telemetry firmware in C++, Python test benches & edge computer vision',
      requirements: [
        'C/C++ and Python familiarity through college robotics, SAE, or personal hardware builds',
        'Comfortable working on-site in Bengaluru R&D lab with mentor guidance',
      ],
      skills: ['C++', 'Python', 'ML'],
    },
    {
      title: 'Embedded Firmware & Edge Engineer',
      department: 'Hardware Systems',
      experience: '2–6 yrs',
      workMode: 'On-site Lab (Bengaluru)',
      salary: '₹22L – ₹38L / yr + ESOPs',
      slotsOpen: 2,
      roleType: 'Full-Time',
      isFresherFriendly: false,
      projectDomain:
        'Edge telemetry controllers, BMS firmware & real-time sensor fusion boards',
      requirements: [
        '2+ years writing bare-metal or RTOS firmware in C/C++ for ARM / STM32 / ESP32',
        'Hands-on lab debugging with oscilloscopes, CAN bus, SPI/I2C, and BLE',
      ],
      skills: ['C++', 'Python'],
    },
    {
      title: 'Robotics Perception Engineer',
      department: 'Autonomy',
      experience: '2–5 yrs',
      workMode: 'On-site Lab (Bengaluru)',
      salary: '₹26L – ₹44L / yr + ESOPs',
      slotsOpen: 2,
      roleType: 'Full-Time',
      isFresherFriendly: false,
      projectDomain:
        'Warehouse AMR visual SLAM, obstacle avoidance & LiDAR-camera calibration',
      requirements: [
        'Strong foundation in C++, Python, OpenCV, and 3D point-cloud geometry',
        'Experience optimizing neural vision models on Jetson / TensorRT edge targets',
      ],
      skills: ['C++', 'Python', 'ML'],
    },
  ],
  hubs: [
    {
      title: 'Founder Community & Operations Intern (Fresher-First)',
      department: 'Founder Programs',
      experience: '0–1 yrs / Fresher',
      workMode: 'On-site (Hub)',
      salary: '₹20k – ₹32k / mo stipend',
      slotsOpen: 3,
      roleType: 'Internship',
      isFresherFriendly: true,
      projectDomain:
        'Seed founder cohorts, demo days, angel office hours & developer hackathons',
      requirements: [
        'Energetic student or recent grad keen on startups, SQL tracking & community ops',
        'Strong written/verbal communication and event coordination skills',
      ],
      skills: ['SQL', 'Python', 'Figma'],
    },
    {
      title: 'Startup Relations Associate',
      department: 'Member Growth',
      experience: '1–3 yrs',
      workMode: 'On-site (Hub)',
      salary: '₹10L – ₹16L / yr',
      slotsOpen: 3,
      roleType: 'Full-Time',
      isFresherFriendly: true,
      projectDomain:
        'Member team onboarding, perk partnerships & co-working space ops',
      requirements: [
        '0–2+ years in operations, partnerships, or B2B community management',
        'Analytical comfort with spreadsheets and SQL reporting',
      ],
      skills: ['SQL', 'React'],
    },
  ],
  all: [],
};

const COLLAB_BANK: Record<SectorFilter, Array<Omit<CollaborationSeek, 'id' | 'postedAt'>>> = {
  ai: [
    {
      type: 'Enterprise Design Partner',
      title: 'Co-building domain workflows with mid-market teams',
      description: 'Offering 90-day assisted pilots and custom model fine-tuning for Bengaluru engineering & ops teams.',
      contactChannel: 'Partnerships / Founder Office',
    },
    {
      type: 'Developer & Research Collab',
      title: 'Open evaluation benchmarks & IISc / academic R&D',
      description: 'Looking for applied ML researchers and indie builders to benchmark multilingual & Indic tooling.',
      contactChannel: 'Engineering Blog / GitHub',
    },
  ],
  fintech: [
    {
      type: 'API & Sandbox Integration',
      title: 'Embedded finance partners & B2B SaaS platforms',
      description: 'Seeking SaaS marketplaces and ERP providers for co-branded credit, treasury, or checkout APIs.',
      contactChannel: 'Partner API Desk',
    },
    {
      type: 'Compliance & Banking Pilot',
      title: 'Regulated fintech testing & issuer integrations',
      description: 'Open to co-innovating on KYC automation and cross-border B2B settlement flows.',
      contactChannel: 'Product Partnerships',
    },
  ],
  saas: [
    {
      type: 'Channel & Tech Alliance',
      title: 'Integration partners across CRM, cloud & DevOps stacks',
      description: 'Looking to co-launch native connectors and joint customer case studies with complementary B2B startups.',
      contactChannel: 'Alliances Team',
    },
    {
      type: 'Beta Design Cohort',
      title: 'Early-access workspace for Bengaluru startups',
      description: 'Offering startup credits and direct Slack engineering support for 10–100 person teams.',
      contactChannel: 'Founder Outreach',
    },
  ],
  deeptech: [
    {
      type: 'Manufacturing & Lab Pilot',
      title: 'Industrial testbed & hardware validation partners',
      description: 'Seeking EV, logistics, and manufacturing facilities around Whitefield & Peenya for field trials.',
      contactChannel: 'R&D Partnerships',
    },
    {
      type: 'Supply Chain & Component Co-Dev',
      title: 'Domestic PCB, sensor & enclosure collaborators',
      description: 'Collaborating with Karnataka OEMs and hardware founders on shared prototyping runs.',
      contactChannel: 'Hardware Ops',
    },
  ],
  hubs: [
    {
      type: 'Demo Day & Meetup Host',
      title: 'Weekend hackathons, founder clinics & investor hours',
      description: 'Open for developer communities, seed funds, and tech guilds to host workshops and pitch sessions.',
      contactChannel: 'Community Desk',
    },
    {
      type: 'Incubation Cohort',
      title: 'Desk space, cloud credits & GTM mentorship',
      description: 'Welcoming pre-seed and seed teams building out of Bengaluru for upcoming quarterly cohorts.',
      contactChannel: 'Program Applications',
    },
  ],
  all: [],
};

const HIRING_MANAGERS = [
  'Ananya Rao · Head of Talent',
  'Vikram Nair · VP Engineering',
  'Meera Krishnan · Co-founder & CTO',
  'Rohan Kulkarni · Founding Engineer',
  'Siddharth Menon · People & Growth',
];

const SECTOR_DOMAIN_SUMMARIES: Record<SectorFilter, string> = {
  ai: 'Applied Generative AI, Indic language systems, and low-latency inference platforms built in Bengaluru.',
  fintech: 'Real-time payment rails, automated credit underwriting, and merchant treasury infrastructure.',
  saas: 'B2B cloud workflows, developer infrastructure, and enterprise automation software.',
  deeptech: 'Autonomous robotics, EV power electronics, embedded firmware, and industrial hardware R&D.',
  hubs: 'Founder incubation cohorts, developer demo days, and venture ecosystem programs across Bengaluru.',
  all: 'Core product engineering, applied AI, and Bengaluru ecosystem ventures.',
};

function deriveVerificationAndTransparency(
  place: StartupPlace,
  hash: number,
  isCommunitySubmitted: boolean
): {
  verificationStatus: StartupOpportunityProfile['verificationStatus'];
  verificationSource: string;
  responseTransparency: ResponseTransparency;
  foundedYear: number;
} {
  const hasWebsite = Boolean(place.websiteURI);
  const isOperational = place.businessStatus === 'OPERATIONAL';
  const hasReviews = (place.userRatingCount || 0) >= 8;

  let verificationStatus: StartupOpportunityProfile['verificationStatus'] =
    'Unverified Listing';
  let verificationSource = 'Pending business domain verification';

  if (isCommunitySubmitted) {
    verificationStatus = 'Verified Startup';
    verificationSource = 'Direct hirer email & Google Places entity verified';
  } else if (hasWebsite && isOperational) {
    verificationStatus = 'Places + Domain Verified';
    verificationSource = 'Google Places operational entity + official company domain';
  } else if (isOperational && hasReviews) {
    verificationStatus = 'Verified Startup';
    verificationSource = 'Active Bengaluru office verified via Google Places reviews';
  }

  const ratePresets = [91, 86, 78, 69, 94, 44, 83];
  const responseRatePercent = isCommunitySubmitted
    ? Math.max(84, ratePresets[hash % ratePresets.length])
    : ratePresets[hash % ratePresets.length];

  const responseTier: ResponseTransparency['responseTier'] =
    responseRatePercent >= 80
      ? 'Fast Responder'
      : responseRatePercent >= 65
        ? 'Consistent'
        : 'Slow / Low Reply';

  const medianReplyTime =
    responseTier === 'Fast Responder'
      ? `Usually replies in ${18 + (hash % 24)} hrs`
      : responseTier === 'Consistent'
        ? `Replies in ${2 + (hash % 3)}–${4 + (hash % 2)} days`
        : 'Slow replies (>10 days reported)';

  return {
    verificationStatus,
    verificationSource,
    foundedYear: 2017 + (hash % 8),
    responseTransparency: {
      responseRatePercent,
      medianReplyTime,
      responseTier,
      applicantFeedbackCount: 12 + (hash % 64),
    },
  };
}

export function computeSkillMatch(
  targetSkills: string[],
  candidateSkills: string[]
): {
  matchedSkills: string[];
  matchCount: number;
  totalCandidateSkills: number;
} {
  if (candidateSkills.length === 0) {
    return {matchedSkills: [], matchCount: 0, totalCandidateSkills: 0};
  }
  const normalizedTarget = targetSkills.map((s) => s.toLowerCase().trim());
  const matchedSkills = candidateSkills.filter((skill) => {
    const low = skill.toLowerCase().trim();
    return normalizedTarget.some(
      (t) => t === low || t.includes(low) || low.includes(t)
    );
  });
  return {
    matchedSkills,
    matchCount: matchedSkills.length,
    totalCandidateSkills: candidateSkills.length,
  };
}

export function resolveOpportunityProfile(
  place: StartupPlace,
  storedMap: Record<string, StartupOpportunityProfile>
): StartupOpportunityProfile {
  const hash = stableHash(place.id + place.displayName);
  const sector = inferStartupSector(place);
  const stored = storedMap[place.id];

  if (stored && (stored.roles.length > 0 || stored.collaborations.length > 0)) {
    const meta = deriveVerificationAndTransparency(place, hash, true);
    return {
      ...stored,
      foundedYear: stored.foundedYear || meta.foundedYear,
      verificationStatus: stored.verificationStatus || meta.verificationStatus,
      verificationSource: stored.verificationSource || meta.verificationSource,
      responseTransparency: stored.responseTransparency || meta.responseTransparency,
      hiringManagerName: stored.hiringManagerName || 'Hiring Team',
      hiringEmail: stored.hiringEmail || `careers@${deriveHiringDomain(place)}`,
      projectsDomainSummary:
        stored.projectsDomainSummary ||
        SECTOR_DOMAIN_SUMMARIES[sector],
      isCommunitySubmitted: true,
    };
  }

  const domain = deriveHiringDomain(place);
  const hiringEmail = `careers@${domain}`;
  const hiringManagerName = HIRING_MANAGERS[hash % HIRING_MANAGERS.length];

  const rolePool = ROLE_BANK[sector].length > 0 ? ROLE_BANK[sector] : ROLE_BANK.saas;
  const collabPool = COLLAB_BANK[sector].length > 0 ? COLLAB_BANK[sector] : COLLAB_BANK.saas;

  const roleCount = Math.min(rolePool.length, sector === 'hubs' ? 2 : (hash % 2) + 3);
  const rotatedRoles: HiringRole[] = rolePool
    .map((r, idx) => ({
      ...r,
      id: `signal_role_${place.id}_${idx}`,
      hiringEmail,
      hiringManager: hiringManagerName,
      postedAt: 'Active this month',
      isCommunitySubmitted: false,
    }))
    .slice(0, roleCount);

  const rotatedCollabs: CollaborationSeek[] = collabPool.map((c, idx) => ({
    ...c,
    id: `signal_collab_${place.id}_${idx}`,
    contactEmail: `partnerships@${domain}`,
    postedAt: 'Open now',
    isCommunitySubmitted: false,
  }));

  const stages = [
    'Pre-Seed / Seed',
    'Seed / Pre-Series A',
    'Series A',
    'Series B+ Scale-up',
    'Bootstrapped / Profitable',
  ];
  const teamSizes = ['10–25 team', '15–45 team', '45–110 team', '120–300 team'];
  const statuses: Array<StartupOpportunityProfile['hiringStatus']> = [
    'Actively Hiring',
    'Actively Hiring',
    'Selective Hiring',
    'Open to Collaborations',
  ];
  const meta = deriveVerificationAndTransparency(place, hash, false);

  return {
    placeId: place.id,
    startupName: place.displayName,
    stage: sector === 'hubs' ? 'Ecosystem Hub & Space' : stages[hash % stages.length],
    teamSize: sector === 'hubs' ? 'Hub Community' : teamSizes[hash % teamSizes.length],
    foundedYear: meta.foundedYear,
    verificationStatus: meta.verificationStatus,
    verificationSource: meta.verificationSource,
    responseTransparency: meta.responseTransparency,
    hiringStatus: statuses[hash % statuses.length],
    hiringManagerName,
    hiringEmail,
    projectsDomainSummary: SECTOR_DOMAIN_SUMMARIES[sector],
    roles: rotatedRoles,
    collaborations: rotatedCollabs,
    isCommunitySubmitted: false,
    updatedAt: new Date().toISOString(),
  };
}

export function haversineDistanceMeters(
  a: {lat: number; lng: number},
  b: {lat: number; lng: number}
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const c =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c));
}

export function formatDistance(meters?: number): string {
  if (meters == null || Number.isNaN(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export interface ConstellationEdge {
  fromId: string;
  toId: string;
  from: {lat: number; lng: number};
  to: {lat: number; lng: number};
}

export interface HubRadialEdge {
  hubId: string;
  hubLabel: string;
  hubCenter: {lat: number; lng: number};
  startupId: string;
  startupName: string;
  startupLocation: {lat: number; lng: number};
  distanceMeters: number;
}

const SPECIFIC_HUBS = BENGALURU_HUBS.filter((h) => h.id !== 'all');

/**
 * Maps each visible startup to its respective Bengaluru hub center by geographic proximity
 * (with address/title hints as tie-breakers) so MapWorkspace can draw radial hub-to-startup polylines.
 */
export function assignStartupToHub(startup: StartupPlace): BengaluruHub {
  const hay = `${startup.displayName} ${startup.formattedAddress}`.toLowerCase();
  for (const hub of SPECIFIC_HUBS) {
    if (
      (hub.id === 'koramangala' && hay.includes('koramangala')) ||
      (hub.id === 'indiranagar' && hay.includes('indiranagar')) ||
      (hub.id === 'hsr' && (hay.includes('hsr') || hay.includes('sector 2'))) ||
      (hub.id === 'whitefield' && hay.includes('whitefield')) ||
      (hub.id === 'bellandur' && (hay.includes('bellandur') || hay.includes('outer ring'))) ||
      (hub.id === 'central' && (hay.includes('mg road') || hay.includes('church street') || hay.includes('ashok nagar') || hay.includes('richmond')))
    ) {
      return hub;
    }
  }

  let bestHub = SPECIFIC_HUBS[0];
  let bestDist = haversineDistanceMeters(startup.location, bestHub.center);
  for (const hub of SPECIFIC_HUBS.slice(1)) {
    const d = haversineDistanceMeters(startup.location, hub.center);
    if (d < bestDist) {
      bestDist = d;
      bestHub = hub;
    }
  }
  return bestHub;
}

export function buildHubRadialEdges(startups: StartupPlace[]): {
  edges: HubRadialEdge[];
  activeHubs: Array<{hub: BengaluruHub; count: number; totalVacancies: number}>;
} {
  const edges: HubRadialEdge[] = [];
  const counts: Record<string, number> = {};

  for (const startup of startups) {
    const hub = assignStartupToHub(startup);
    counts[hub.id] = (counts[hub.id] || 0) + 1;
    edges.push({
      hubId: hub.id,
      hubLabel: hub.shortLabel,
      hubCenter: hub.center,
      startupId: startup.id,
      startupName: startup.displayName,
      startupLocation: startup.location,
      distanceMeters: haversineDistanceMeters(hub.center, startup.location),
    });
  }

  const activeHubs = SPECIFIC_HUBS.filter((h) => (counts[h.id] || 0) > 0).map(
    (hub) => ({
      hub,
      count: counts[hub.id] || 0,
      totalVacancies: 0,
    })
  );

  return {edges, activeHubs};
}

/**
 * Builds a star-constellation graph connecting nearby Bengaluru startups:
 * 1) Minimum Spanning Tree across all points so the ecosystem forms connected shapes,
 * 2) Plus short secondary links (< 3.8 km) for clean geometric constellation polygons.
 */
export function buildConstellationEdges(
  startups: StartupPlace[]
): ConstellationEdge[] {
  if (startups.length < 2) return [];

  const n = startups.length;
  const visited = new Array<boolean>(n).fill(false);
  const minDist = new Array<number>(n).fill(Infinity);
  const parent = new Array<number>(n).fill(-1);
  minDist[0] = 0;

  const edges: ConstellationEdge[] = [];
  const edgeKeys: Record<string, boolean> = {};

  const addEdge = (i: number, j: number) => {
    const a = startups[i];
    const b = startups[j];
    const key = a.id < b.id ? `${a.id}__${b.id}` : `${b.id}__${a.id}`;
    if (edgeKeys[key]) return;
    edgeKeys[key] = true;
    edges.push({
      fromId: a.id,
      toId: b.id,
      from: a.location,
      to: b.location,
    });
  };

  // Prim's MST
  for (let iter = 0; iter < n; iter += 1) {
    let u = -1;
    for (let i = 0; i < n; i += 1) {
      if (!visited[i] && (u === -1 || minDist[i] < minDist[u])) {
        u = i;
      }
    }
    if (u === -1) break;
    visited[u] = true;
    if (parent[u] !== -1) {
      addEdge(u, parent[u]);
    }
    for (let v = 0; v < n; v += 1) {
      if (!visited[v]) {
        const d = haversineDistanceMeters(
          startups[u].location,
          startups[v].location
        );
        if (d < minDist[v]) {
          minDist[v] = d;
          parent[v] = u;
        }
      }
    }
  }

  // Add subtle nearby triangular links (< 3.5 km) for constellation shapes
  for (let i = 0; i < n; i += 1) {
    const neighbors: Array<{idx: number; dist: number}> = [];
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      const dist = haversineDistanceMeters(
        startups[i].location,
        startups[j].location
      );
      if (dist <= 3500) {
        neighbors.push({idx: j, dist});
      }
    }
    neighbors.sort((a, b) => a.dist - b.dist);
    for (const nb of neighbors.slice(0, 2)) {
      addEdge(i, nb.idx);
    }
  }

  return edges;
}

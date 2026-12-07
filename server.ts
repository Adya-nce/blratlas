import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import nodemailer from 'nodemailer';
import {GoogleGenAI, Type} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'opportunities.json');
const APPLICATIONS_FILE = path.join(DATA_DIR, 'applications.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const EMAILS_FILE = path.join(DATA_DIR, 'emails.json');
const COFOUNDERS_FILE = path.join(DATA_DIR, 'cofounders.json');
const COFOUNDER_INTERESTS_FILE = path.join(DATA_DIR, 'cofounder_interests.json');

type ApplicationStatus =
  | 'Submitted'
  | 'Viewed by Startup'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Received'
  | 'Closed';

type RoleType = 'Full-Time' | 'Internship' | 'Fresher / New Grad';

interface HiringRole {
  id: string;
  title: string;
  department: string;
  experience: string;
  workMode: string;
  salary: string;
  slotsOpen: number;
  projectDomain: string;
  requirements: string[];
  skills: string[];
  roleType?: RoleType;
  isFresherFriendly?: boolean;
  hiringEmail: string;
  hiringManager: string;
  postedAt: string;
}

interface CollaborationSeek {
  id: string;
  type: string;
  title: string;
  description: string;
  contactChannel: string;
  contactEmail?: string;
  postedAt: string;
}

interface StoredOpportunityProfile {
  placeId: string;
  startupName: string;
  stage: string;
  teamSize: string;
  hiringStatus: 'Actively Hiring' | 'Selective Hiring' | 'Open to Collaborations';
  hiringManagerName: string;
  hiringEmail: string;
  projectsDomainSummary: string;
  googleFormUrl?: string;
  roles: HiringRole[];
  collaborations: CollaborationSeek[];
  updatedAt: string;
}

interface CandidateApplication {
  id: string;
  placeId: string;
  startupName: string;
  roleId: string;
  roleTitle: string;
  applicationType?: RoleType;
  status?: ApplicationStatus;
  statusHistory?: Array<{
    status: ApplicationStatus;
    updatedAt: string;
    note?: string;
  }>;
  applicantName: string;
  applicantEmail: string;
  applicantPhone?: string;
  educationLevel?: string;
  portfolioUrl: string;
  experienceYears: string;
  projectNote: string;
  cvUsedLabel?: string;
  cvContent?: string;
  confirmationEmailId?: string;
  deliveryStatus?: 'sent';
  submittedAt: string;
  lastUpdatedAt?: string;
}

interface BookmarkedStartup {
  placeId: string;
  startupName: string;
  formattedAddress: string;
  primaryType: string;
  location: {lat: number; lng: number};
  stage?: string;
  teamSize?: string;
  vacancies?: number;
  hiringEmail?: string;
  intent: 'Attend / Visit Event' | 'Save for Later';
  note?: string;
  bookmarkedAt: string;
}

interface StoredUser {
  id: string;
  email: string;
  phone: string;
  passwordHash: string;
  verified: boolean;
  otpCode?: string;
  otpExpiresAt?: number;
  onboardingCompleted: boolean;
  fullName: string;
  dob: string;
  age: number | null;
  educationLevel: string;
  preferredDomains: string[];
  skills?: string[];
  bookmarks?: BookmarkedStartup[];
  browseMode: 'filtered' | 'explore_all';
  cvFileName?: string;
  cvMimeType?: string;
  cvText?: string;
  cvUploadedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredSession {
  token: string;
  userId: string;
  email: string;
  createdAt: string;
}

interface EmailDispatchRecord {
  id: string;
  to: string;
  subject: string;
  bodyText: string;
  kind: 'otp' | 'application_confirmation' | 'cofounder_interest';
  deliveryMode: 'smtp' | 'dispatch_inbox';
  otpCode?: string;
  startupName?: string;
  roleTitle?: string;
  applicationId?: string;
  sentAt: string;
}

interface StoredCoFounderPost {
  id: string;
  founderName: string;
  founderEmail: string;
  founderBackground: string;
  ideaHeadline: string;
  domain: string;
  ideaTeaser: string;
  partnerRoleSought: string;
  skillsSought: string[];
  sharedGoal: string;
  commitment: 'Full-Time Co-Founder' | 'Weekend / Nights First' | 'Campus / Student Venture';
  area: string;
  equityOrSplitNote: string;
  interestCount: number;
  createdAt: string;
}

interface StoredCoFounderInterest {
  id: string;
  postId: string;
  ideaHeadline: string;
  founderEmail: string;
  senderName: string;
  senderEmail: string;
  senderSkills: string[];
  message: string;
  sentAt: string;
}

const DEFAULT_COFOUNDER_POSTS: StoredCoFounderPost[] = [
  {
    id: 'cf_blr_1',
    founderName: 'Karthik Hegde',
    founderEmail: 'karthik.build@blratlas.in',
    founderBackground: 'Ex-FinTech backend engineer (3 yrs) · BMSCE alum',
    ideaHeadline: 'Automated GST & cash-flow reconciliation copilot for Indian SMB manufacturers',
    domain: 'fintech',
    ideaTeaser:
      'Building a privacy-first invoice & ledger matching workflow without revealing proprietary matching heuristics publicly. Looking for a partner who shares the goal of solving SMB working-capital delays.',
    partnerRoleSought: 'Product & Frontend Co-Founder (React / SQL)',
    skillsSought: ['React', 'TypeScript', 'SQL', 'Node.js'],
    sharedGoal: 'Ship a 5-pilot Peenya & Bommasandra beta within 8 weeks',
    commitment: 'Full-Time Co-Founder',
    area: 'Koramangala / Jayanagar',
    equityOrSplitNote: 'Equal co-founder equity split (45–50%)',
    interestCount: 4,
    createdAt: '2026-11-10T09:00:00.000Z',
  },
  {
    id: 'cf_blr_2',
    founderName: 'Divya Subramanian',
    founderEmail: 'divya.ml@blratlas.in',
    founderBackground: 'M.Tech AI researcher at IISc · Python & ML systems',
    ideaHeadline: 'Multilingual voice triage & clinic workflow assistant for Bengaluru polyclinics',
    domain: 'ai',
    ideaTeaser:
      'Focusing on Kannada/English/Hindi speech-to-structured-notes at the clinic front desk. Keeping model architecture details private until we meet — seeking a partner aligned on healthcare access.',
    partnerRoleSought: 'Full-Stack / GTM Co-Founder',
    skillsSought: ['Python', 'ML', 'React', 'RAG'],
    sharedGoal: 'Validate with 10 Bengaluru neighborhood clinics and apply to seed cohorts',
    commitment: 'Campus / Student Venture',
    area: 'Mathikere / IISc Campus',
    equityOrSplitNote: '50/50 co-founder split',
    interestCount: 6,
    createdAt: '2026-11-12T14:30:00.000Z',
  },
  {
    id: 'cf_blr_3',
    founderName: 'Pranav Kulkarni',
    founderEmail: 'pranav.saas@blratlas.in',
    founderBackground: 'Final-year B.E. CSE · Built 2 open-source dev tools',
    ideaHeadline: 'Zero-config SQL & API latency regression monitor for early SaaS teams',
    domain: 'saas',
    ideaTeaser:
      'High-level concept: lightweight query & endpoint regression alerts built specifically for fast-shipping startups. Happy to walk through the problem statement privately with an aligned builder.',
    partnerRoleSought: 'Backend / Systems Co-Founder',
    skillsSought: ['Go', 'SQL', 'Python', 'TypeScript'],
    sharedGoal: 'Launch self-serve open beta across HSR & Indiranagar startups',
    commitment: 'Weekend / Nights First',
    area: 'HSR Layout',
    equityOrSplitNote: 'Equal split + shared founder responsibilities',
    interestCount: 3,
    createdAt: '2026-11-14T11:15:00.000Z',
  },
];

type OpportunityStore = Record<string, StoredOpportunityProfile>;

// ---------------------------------------------------------------------------
// Concurrency, File Locking & Traffic Management Primitives
// ---------------------------------------------------------------------------

const fileLocks = new Map<string, Promise<unknown>>();

async function withFileLock<T>(
  filePath: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = fileLocks.get(filePath) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  fileLocks.set(filePath, prev.then(() => current, () => current));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (fileLocks.get(filePath) === current) {
      fileLocks.delete(filePath);
    }
  }
}

function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message: string;
}): express.RequestHandler {
  const buckets = new Map<string, number[]>();

  const cleanup = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [ip, timestamps] of buckets.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        buckets.delete(ip);
      } else {
        buckets.set(ip, recent);
      }
    }
  }, Math.max(30_000, options.windowMs));
  cleanup.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const recent = (buckets.get(ip) || []).filter((t) => t > cutoff);

    if (recent.length >= options.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldest + options.windowMs - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({error: options.message});
      return;
    }

    recent.push(now);
    buckets.set(ip, recent);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - recent.length))
    );
    next();
  };
}

function createConcurrencySemaphore(maxConcurrent: number, maxQueue: number) {
  let active = 0;
  const waiters: Array<() => void> = [];

  return async function runWithSemaphore<T>(task: () => Promise<T>): Promise<T> {
    if (active >= maxConcurrent) {
      if (waiters.length >= maxQueue) {
        const overloadErr = new Error(
          'High traffic right now — AI CV queue is full. Please retry in a few seconds.'
        ) as Error & {statusCode?: number};
        overloadErr.statusCode = 503;
        throw overloadErr;
      }
      await new Promise<void>((resolve) => waiters.push(resolve));
    }

    active += 1;
    try {
      return await task();
    } finally {
      active -= 1;
      const next = waiters.shift();
      if (next) next();
    }
  };
}

const runAiWithConcurrencyLimit = createConcurrencySemaphore(6, 24);
const inFlightCvRequests = new Map<string, Promise<unknown>>();

let opportunitiesMemoryCache: {
  data: OpportunityStore;
  expiresAt: number;
} | null = null;
const OPPORTUNITIES_CACHE_TTL_MS = 60_000;

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    await fs.mkdir(DATA_DIR, {recursive: true});
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile<T>(filePath: string, data: T): Promise<void> {
  await fs.mkdir(DATA_DIR, {recursive: true});
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tmpPath, filePath);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sanitizeUser(user: StoredUser) {
  const {passwordHash: _ph, otpCode: _oc, otpExpiresAt: _oe, ...publicUser} =
    user;
  return publicUser;
}

function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

function computeAgeFromDob(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 110 ? age : null;
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  bodyText: string;
  kind: 'otp' | 'application_confirmation' | 'cofounder_interest';
  otpCode?: string;
  startupName?: string;
  roleTitle?: string;
  applicationId?: string;
}): Promise<EmailDispatchRecord> {
  let deliveryMode: 'smtp' | 'dispatch_inbox' = 'dispatch_inbox';

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpFrom =
    process.env.SMTP_FROM?.trim() || 'BlrAtlas Careers <no-reply@blratlas.in>';

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: smtpFrom,
        to: params.to,
        subject: params.subject,
        text: params.bodyText,
      });
      deliveryMode = 'smtp';
    } catch (err) {
      console.warn('SMTP send failed, recorded in Dispatch Inbox:', err);
    }
  }

  const record: EmailDispatchRecord = {
    id: `MAIL-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`,
    to: params.to,
    subject: params.subject,
    bodyText: params.bodyText,
    kind: params.kind,
    deliveryMode,
    otpCode: params.otpCode,
    startupName: params.startupName,
    roleTitle: params.roleTitle,
    applicationId: params.applicationId,
    sentAt: new Date().toISOString(),
  };

  return withFileLock(EMAILS_FILE, async () => {
    const emails = await readJsonFile<EmailDispatchRecord[]>(EMAILS_FILE, []);
    emails.unshift(record);
    await writeJsonFile(EMAILS_FILE, emails.slice(0, 200));
    return record;
  });
}

async function getUserFromAuthHeader(
  req: express.Request
): Promise<StoredUser | null> {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;

  const sessions = await readJsonFile<StoredSession[]>(SESSIONS_FILE, []);
  const session = sessions.find((s) => s.token === token);
  if (!session) return null;

  const users = await readJsonFile<Record<string, StoredUser>>(USERS_FILE, {});
  return users[session.email.toLowerCase()] || null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '4mb'}));

  let activeApiRequests = 0;
  const standardApiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 180,
    message: 'Too many requests from your connection. Please wait a moment and retry.',
  });
  const burstSensitiveLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 24,
    message: 'High request rate on AI/auth action. Please wait a few seconds before retrying.',
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      activeRequests: activeApiRequests,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use('/api', (req, res, next) => {
    activeApiRequests += 1;
    res.on('finish', () => {
      activeApiRequests = Math.max(0, activeApiRequests - 1);
    });
    next();
  });

  app.use('/api', standardApiLimiter);

  const cachedMapsApiKey =
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';

  app.get('/api/config', (_req, res) => {
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.json({mapsApiKey: cachedMapsApiKey});
  });

  // Server-side proxy for Google Maps Static API PNG export (avoids CORS canvas tainting)
  app.get('/api/maps/static-export', async (req, res) => {
    try {
      if (!cachedMapsApiKey) {
        res.status(503).json({error: 'Google Maps API key not configured.'});
        return;
      }
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const zoomRaw = Number(req.query.zoom);
      const widthRaw = Number(req.query.width) || 640;
      const heightRaw = Number(req.query.height) || 420;
      const scaleRaw = Number(req.query.scale) === 1 ? 1 : 2;
      const maptypeRaw = String(req.query.maptype || 'satellite');
      const themeRaw = String(req.query.theme || 'dark');

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        res.status(400).json({error: 'Valid lat and lng query parameters are required.'});
        return;
      }

      const zoom = Math.max(10, Math.min(18, Math.round(zoomRaw || 12)));
      const width = Math.max(200, Math.min(640, Math.round(widthRaw)));
      const height = Math.max(200, Math.min(640, Math.round(heightRaw)));
      const maptype = ['roadmap', 'satellite', 'hybrid', 'terrain'].includes(maptypeRaw)
        ? maptypeRaw
        : 'satellite';

      const params = new URLSearchParams({
        center: `${lat.toFixed(6)},${lng.toFixed(6)}`,
        zoom: String(zoom),
        size: `${width}x${height}`,
        scale: String(scaleRaw),
        format: 'png32',
        maptype,
        key: cachedMapsApiKey,
        solution_id: 'gmp_mcp_codeassist_v1_aistudio',
      });

      if (maptype === 'roadmap' && themeRaw === 'dark') {
        const darkStyles = [
          'element:geometry|color:0x0f172a',
          'element:labels.text.fill|color:0x94a3b8',
          'element:labels.text.stroke|color:0x0f172a',
          'feature:road|element:geometry|color:0x1e293b',
          'feature:road.highway|element:geometry|color:0x334155',
          'feature:water|element:geometry|color:0x020617',
          'feature:poi|visibility:off',
        ];
        darkStyles.forEach((st) => params.append('style', st));
      }

      const staticUrl = `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
      const upstream = await fetch(staticUrl);
      const contentType = upstream.headers.get('content-type') || '';
      if (!upstream.ok || !contentType.startsWith('image/')) {
        res.status(502).json({
          error: 'Maps Static API did not return an image for this viewport.',
        });
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(buf);
    } catch (err) {
      console.error('Static map export proxy error:', err);
      res.status(500).json({error: 'Failed to fetch static map snapshot.'});
    }
  });

  // ---------------------------------------------------------------------------
  // Authentication, OTP Verification & Candidate Onboarding Routes
  // ---------------------------------------------------------------------------

  app.post('/api/auth/signup', burstSensitiveLimiter, async (req, res) => {
    try {
      const body = req.body as {
        email?: string;
        password?: string;
        phone?: string;
      };
      const email = (body.email || '').trim().toLowerCase();
      const password = body.password || '';
      const phone = (body.phone || '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({error: 'Please provide a valid email address.'});
        return;
      }
      if (password.length < 6) {
        res
          .status(400)
          .json({error: 'Password must be at least 6 characters long.'});
        return;
      }
      if (phone.replace(/\D/g, '').length < 8) {
        res.status(400).json({
          error: 'Please enter a valid phone number (at least 8 digits).',
        });
        return;
      }

      const signupResult = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        if (users[email] && users[email].verified) {
          return {conflict: true as const};
        }

        const otpCode = generateOtpCode();
        const now = new Date().toISOString();
        const user: StoredUser = {
          id: users[email]?.id || `usr_${crypto.randomBytes(6).toString('hex')}`,
          email,
          phone,
          passwordHash: hashPassword(password),
          verified: false,
          otpCode,
          otpExpiresAt: Date.now() + 10 * 60 * 1000,
          onboardingCompleted: false,
          fullName: users[email]?.fullName || '',
          dob: users[email]?.dob || '',
          age: users[email]?.age ?? null,
          educationLevel: users[email]?.educationLevel || '',
          preferredDomains: users[email]?.preferredDomains || [],
          browseMode: users[email]?.browseMode || 'explore_all',
          cvFileName: users[email]?.cvFileName,
          cvMimeType: users[email]?.cvMimeType,
          cvText: users[email]?.cvText,
          cvUploadedAt: users[email]?.cvUploadedAt,
          createdAt: users[email]?.createdAt || now,
          updatedAt: now,
        };

        users[email] = user;
        await writeJsonFile(USERS_FILE, users);
        return {conflict: false as const, otpCode};
      });

      if (signupResult.conflict) {
        res.status(409).json({
          error: 'An account with this email already exists. Please sign in.',
        });
        return;
      }

      const otpEmail = await dispatchEmail({
        to: email,
        subject: `BlrAtlas Verification OTP: ${signupResult.otpCode}`,
        kind: 'otp',
        otpCode: signupResult.otpCode,
        bodyText: [
          `Hello,`,
          ``,
          `Your BlrAtlas candidate verification OTP code is: ${signupResult.otpCode}`,
          `Registered Phone: ${phone}`,
          ``,
          `Enter this 6-digit code in BlrAtlas to verify your email and phone number. This code expires in 10 minutes.`,
          ``,
          `— BlrAtlas Bengaluru Startup Network`,
        ].join('\n'),
      });

      res.status(201).json({
        requiresOtp: true,
        email,
        phone,
        otpEmail,
      });
    } catch (err) {
      console.error('Signup error:', err);
      res.status(500).json({error: 'Unable to create account.'});
    }
  });

  app.post('/api/auth/signin', burstSensitiveLimiter, async (req, res) => {
    try {
      const body = req.body as {
        email?: string;
        password?: string;
        phone?: string;
      };
      const email = (body.email || '').trim().toLowerCase();
      const password = body.password || '';

      if (!email || !password) {
        res
          .status(400)
          .json({error: 'Email address and password are required.'});
        return;
      }

      const signInOutcome = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        const user = users[email];
        if (!user || !verifyPassword(password, user.passwordHash)) {
          return {status: 'invalid' as const};
        }

        if (body.phone?.trim()) {
          user.phone = body.phone.trim();
          user.updatedAt = new Date().toISOString();
        }

        if (!user.verified) {
          const otpCode = generateOtpCode();
          user.otpCode = otpCode;
          user.otpExpiresAt = Date.now() + 10 * 60 * 1000;
          users[email] = user;
          await writeJsonFile(USERS_FILE, users);
          return {status: 'unverified' as const, user, otpCode};
        }

        users[email] = user;
        await writeJsonFile(USERS_FILE, users);
        return {status: 'ok' as const, user};
      });

      if (signInOutcome.status === 'invalid') {
        res.status(401).json({error: 'Invalid email or password.'});
        return;
      }

      if (signInOutcome.status === 'unverified') {
        const otpEmail = await dispatchEmail({
          to: email,
          subject: `BlrAtlas Verification OTP: ${signInOutcome.otpCode}`,
          kind: 'otp',
          otpCode: signInOutcome.otpCode,
          bodyText: [
            `Hello,`,
            ``,
            `Your BlrAtlas sign-in verification OTP code is: ${signInOutcome.otpCode}`,
            `Phone on file: ${signInOutcome.user.phone}`,
            ``,
            `This code expires in 10 minutes.`,
          ].join('\n'),
        });

        res.json({
          requiresOtp: true,
          email: signInOutcome.user.email,
          phone: signInOutcome.user.phone,
          otpEmail,
        });
        return;
      }

      const token = crypto.randomBytes(24).toString('hex');
      await withFileLock(SESSIONS_FILE, async () => {
        const sessions = await readJsonFile<StoredSession[]>(SESSIONS_FILE, []);
        sessions.unshift({
          token,
          userId: signInOutcome.user.id,
          email: signInOutcome.user.email,
          createdAt: new Date().toISOString(),
        });
        await writeJsonFile(SESSIONS_FILE, sessions.slice(0, 100));
      });

      res.json({
        token,
        user: sanitizeUser(signInOutcome.user),
      });
    } catch (err) {
      console.error('Signin error:', err);
      res.status(500).json({error: 'Unable to sign in.'});
    }
  });

  app.post('/api/auth/verify-otp', burstSensitiveLimiter, async (req, res) => {
    try {
      const body = req.body as {email?: string; otp?: string};
      const email = (body.email || '').trim().toLowerCase();
      const otp = (body.otp || '').trim();

      const verifyOutcome = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        const user = users[email];
        if (!user) {
          return {status: 'not_found' as const};
        }
        if (!user.otpCode || user.otpCode !== otp) {
          return {status: 'invalid_otp' as const};
        }
        if (user.otpExpiresAt && Date.now() > user.otpExpiresAt) {
          return {status: 'expired_otp' as const};
        }

        user.verified = true;
        user.otpCode = undefined;
        user.otpExpiresAt = undefined;
        user.updatedAt = new Date().toISOString();
        users[email] = user;
        await writeJsonFile(USERS_FILE, users);
        return {status: 'ok' as const, user};
      });

      if (verifyOutcome.status === 'not_found') {
        res.status(404).json({error: 'Account not found.'});
        return;
      }
      if (verifyOutcome.status === 'invalid_otp') {
        res.status(400).json({error: 'Invalid 6-digit OTP code.'});
        return;
      }
      if (verifyOutcome.status === 'expired_otp') {
        res
          .status(400)
          .json({error: 'OTP expired. Please request a fresh code.'});
        return;
      }

      const token = crypto.randomBytes(24).toString('hex');
      await withFileLock(SESSIONS_FILE, async () => {
        const sessions = await readJsonFile<StoredSession[]>(SESSIONS_FILE, []);
        sessions.unshift({
          token,
          userId: verifyOutcome.user.id,
          email: verifyOutcome.user.email,
          createdAt: new Date().toISOString(),
        });
        await writeJsonFile(SESSIONS_FILE, sessions.slice(0, 100));
      });

      res.json({
        token,
        user: sanitizeUser(verifyOutcome.user),
      });
    } catch (err) {
      console.error('Verify OTP error:', err);
      res.status(500).json({error: 'OTP verification failed.'});
    }
  });

  app.post('/api/auth/resend-otp', burstSensitiveLimiter, async (req, res) => {
    try {
      const body = req.body as {email?: string};
      const email = (body.email || '').trim().toLowerCase();

      const resendOutcome = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        const user = users[email];
        if (!user) return null;

        const otpCode = generateOtpCode();
        user.otpCode = otpCode;
        user.otpExpiresAt = Date.now() + 10 * 60 * 1000;
        users[email] = user;
        await writeJsonFile(USERS_FILE, users);
        return {otpCode, phone: user.phone};
      });

      if (!resendOutcome) {
        res.status(404).json({error: 'Account not found.'});
        return;
      }

      const otpEmail = await dispatchEmail({
        to: email,
        subject: `BlrAtlas Verification OTP: ${resendOutcome.otpCode}`,
        kind: 'otp',
        otpCode: resendOutcome.otpCode,
        bodyText: [
          `Hello,`,
          ``,
          `Your refreshed BlrAtlas verification OTP code is: ${resendOutcome.otpCode}`,
          `Phone: ${resendOutcome.phone}`,
          ``,
          `This code expires in 10 minutes.`,
        ].join('\n'),
      });

      res.json({otpEmail});
    } catch (err) {
      console.error('Resend OTP error:', err);
      res.status(500).json({error: 'Failed to resend OTP.'});
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    const user = await getUserFromAuthHeader(req);
    if (!user) {
      res.status(401).json({error: 'Not authenticated.'});
      return;
    }
    res.json({user: sanitizeUser(user)});
  });

  app.post('/api/auth/signout', async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (token) {
      await withFileLock(SESSIONS_FILE, async () => {
        const sessions = await readJsonFile<StoredSession[]>(SESSIONS_FILE, []);
        await writeJsonFile(
          SESSIONS_FILE,
          sessions.filter((s) => s.token !== token)
        );
      });
    }
    res.json({ok: true});
  });

  app.put('/api/auth/profile', async (req, res) => {
    try {
      const user = await getUserFromAuthHeader(req);
      if (!user) {
        res.status(401).json({error: 'Authentication required.'});
        return;
      }

      const body = req.body as {
        fullName?: string;
        dob?: string;
        age?: number | null;
        phone?: string;
        educationLevel?: string;
        preferredDomains?: string[];
        skills?: string[];
        homeOrCollegeLabel?: string;
        browseMode?: 'filtered' | 'explore_all';
        onboardingCompleted?: boolean;
        cvFileName?: string;
        cvMimeType?: string;
        cvText?: string;
      };

      const updatedUser = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        const current = users[user.email];
        if (!current) return null;

        if (typeof body.fullName === 'string') {
          current.fullName = body.fullName.trim();
        }
        if (typeof body.phone === 'string' && body.phone.trim()) {
          current.phone = body.phone.trim();
        }
        if (typeof body.dob === 'string') {
          current.dob = body.dob.trim();
          const computed = computeAgeFromDob(current.dob);
          if (computed != null) {
            current.age = computed;
          }
        }
        if (typeof body.age === 'number' && Number.isFinite(body.age)) {
          current.age = body.age;
        }
        if (typeof body.educationLevel === 'string') {
          current.educationLevel = body.educationLevel;
        }
        if (Array.isArray(body.preferredDomains)) {
          current.preferredDomains = body.preferredDomains.filter(Boolean);
        }
        if (Array.isArray(body.skills)) {
          current.skills = body.skills.map((s) => s.trim()).filter(Boolean).slice(0, 20);
        }
        if (body.browseMode === 'filtered' || body.browseMode === 'explore_all') {
          current.browseMode = body.browseMode;
        }
        if (typeof body.onboardingCompleted === 'boolean') {
          current.onboardingCompleted = body.onboardingCompleted;
        }
        if (typeof body.cvFileName === 'string') {
          current.cvFileName = body.cvFileName.trim();
          current.cvUploadedAt = new Date().toISOString();
        }
        if (typeof body.cvMimeType === 'string') {
          current.cvMimeType = body.cvMimeType;
        }
        if (typeof body.cvText === 'string') {
          current.cvText = body.cvText.slice(0, 60000);
        }
        current.updatedAt = new Date().toISOString();

        users[user.email] = current;
        await writeJsonFile(USERS_FILE, users);
        return current;
      });

      if (!updatedUser) {
        res.status(404).json({error: 'User profile not found.'});
        return;
      }

      res.json({user: sanitizeUser(updatedUser)});
    } catch (err) {
      console.error('Update profile error:', err);
      res.status(500).json({error: 'Failed to save candidate profile.'});
    }
  });

  app.post('/api/auth/bookmarks', async (req, res) => {
    try {
      const user = await getUserFromAuthHeader(req);
      if (!user) {
        res.status(401).json({error: 'Authentication required.'});
        return;
      }

      const body = req.body as Partial<BookmarkedStartup>;
      const placeId = (body.placeId || '').trim();
      const startupName = (body.startupName || '').trim();
      if (!placeId || !startupName || !body.location) {
        res.status(400).json({error: 'Valid startup details are required to bookmark.'});
        return;
      }

      const bookmark: BookmarkedStartup = {
        placeId,
        startupName,
        formattedAddress: (body.formattedAddress || '').trim(),
        primaryType: (body.primaryType || 'Startup').trim(),
        location: {
          lat: Number(body.location.lat),
          lng: Number(body.location.lng),
        },
        stage: body.stage,
        teamSize: body.teamSize,
        vacancies: body.vacancies,
        hiringEmail: body.hiringEmail,
        intent:
          body.intent === 'Save for Later'
            ? 'Save for Later'
            : 'Attend / Visit Event',
        note: body.note?.trim() || undefined,
        bookmarkedAt: new Date().toISOString(),
      };

      const updatedUser = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        const current = users[user.email];
        if (!current) return null;
        const existing = Array.isArray(current.bookmarks) ? current.bookmarks : [];
        current.bookmarks = [
          bookmark,
          ...existing.filter((b) => b.placeId !== placeId),
        ].slice(0, 100);
        current.updatedAt = new Date().toISOString();
        users[user.email] = current;
        await writeJsonFile(USERS_FILE, users);
        return current;
      });

      if (!updatedUser) {
        res.status(404).json({error: 'User not found.'});
        return;
      }
      res.status(201).json({
        bookmarks: updatedUser.bookmarks || [],
        user: sanitizeUser(updatedUser),
      });
    } catch (err) {
      console.error('Bookmark startup error:', err);
      res.status(500).json({error: 'Failed to bookmark startup.'});
    }
  });

  app.delete('/api/auth/bookmarks/:placeId', async (req, res) => {
    try {
      const user = await getUserFromAuthHeader(req);
      if (!user) {
        res.status(401).json({error: 'Authentication required.'});
        return;
      }
      const placeId = decodeURIComponent((req.params.placeId || '').trim());

      const updatedUser = await withFileLock(USERS_FILE, async () => {
        const users = await readJsonFile<Record<string, StoredUser>>(
          USERS_FILE,
          {}
        );
        const current = users[user.email];
        if (!current) return null;
        const existing = Array.isArray(current.bookmarks) ? current.bookmarks : [];
        current.bookmarks = existing.filter((b) => b.placeId !== placeId);
        current.updatedAt = new Date().toISOString();
        users[user.email] = current;
        await writeJsonFile(USERS_FILE, users);
        return current;
      });

      if (!updatedUser) {
        res.status(404).json({error: 'User not found.'});
        return;
      }
      res.json({
        bookmarks: updatedUser.bookmarks || [],
        user: sanitizeUser(updatedUser),
      });
    } catch (err) {
      console.error('Remove bookmark error:', err);
      res.status(500).json({error: 'Failed to remove bookmark.'});
    }
  });

  // ---------------------------------------------------------------------------
  // Email Dispatch Inbox & EML Download
  // ---------------------------------------------------------------------------

  app.get('/api/emails', async (req, res) => {
    try {
      const user = await getUserFromAuthHeader(req);
      const emailParam =
        typeof req.query.email === 'string'
          ? req.query.email.trim().toLowerCase()
          : '';
      const targetEmail = user?.email || emailParam;
      if (!targetEmail) {
        res.status(401).json({error: 'Sign in required to read dispatch inbox.'});
        return;
      }

      const emails = await readJsonFile<EmailDispatchRecord[]>(EMAILS_FILE, []);
      res.json({
        emails: emails.filter((m) => m.to.toLowerCase() === targetEmail),
      });
    } catch (err) {
      console.error('Emails fetch error:', err);
      res.status(500).json({error: 'Unable to load email dispatch log.'});
    }
  });

  app.get('/api/emails/:id/eml', async (req, res) => {
    const emails = await readJsonFile<EmailDispatchRecord[]>(EMAILS_FILE, []);
    const item = emails.find((e) => e.id === req.params.id);
    if (!item) {
      res.status(404).send('Email record not found');
      return;
    }

    const eml = [
      `From: BlrAtlas Careers <no-reply@blratlas.in>`,
      `To: ${item.to}`,
      `Subject: ${item.subject}`,
      `Date: ${new Date(item.sentAt).toUTCString()}`,
      `Content-Type: text/plain; charset=utf-8`,
      ``,
      item.bodyText,
    ].join('\r\n');

    res.setHeader('Content-Type', 'message/rfc822');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${item.id}.eml"`
    );
    res.send(eml);
  });

  // ---------------------------------------------------------------------------
  // Server-Side Gemini AI: Generate Tailored CV for Startup JD
  // ---------------------------------------------------------------------------

  app.post('/api/cv/generate', burstSensitiveLimiter, async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured in the server environment to generate tailored CVs.',
        });
        return;
      }

      const body = req.body as {
        candidate?: {
          fullName?: string;
          email?: string;
          phone?: string;
          age?: number | null;
          educationLevel?: string;
          preferredDomains?: string[];
          uploadedCvText?: string;
          uploadedCvFileName?: string;
        };
        startup?: {
          placeId?: string;
          startupName?: string;
          formattedAddress?: string;
          stage?: string;
        };
        role?: {
          id?: string;
          title?: string;
          department?: string;
          experience?: string;
          salary?: string;
          projectDomain?: string;
          requirements?: string[];
          skills?: string[];
        };
      };

      const startupName = (body.startup?.startupName || '').trim();
      const roleTitle = (body.role?.title || '').trim();
      if (!startupName || !roleTitle) {
        res
          .status(400)
          .json({error: 'Startup name and target role JD are required.'});
        return;
      }

      const cand = body.candidate || {};
      const role = body.role || {};
      const dedupKey = crypto
        .createHash('sha1')
        .update(
          `${cand.email || 'anon'}|${body.startup?.placeId || startupName}|${role.id || roleTitle}|${(cand.uploadedCvText || '').slice(0, 400)}`
        )
        .digest('hex');

      let jobPromise = inFlightCvRequests.get(dedupKey);
      if (!jobPromise) {
        jobPromise = runAiWithConcurrencyLimit(async () => {
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              },
            },
          });

          const prompt = [
            `Tailor a clean, truthful, ATS-friendly CV for a Bengaluru startup application.`,
            ``,
            `Candidate Profile:`,
            `- Name: ${cand.fullName || 'Candidate'}`,
            `- Email: ${cand.email || 'candidate@example.com'}`,
            `- Phone: ${cand.phone || 'Not provided'}`,
            `- Education: ${cand.educationLevel || 'Engineering / Graduate'}`,
            `- Preferred Startup Domains: ${(cand.preferredDomains || []).join(', ') || 'General Tech'}`,
            cand.uploadedCvText
              ? `- Candidate Uploaded CV / Background Notes:\n${cand.uploadedCvText.slice(0, 6000)}`
              : `- Candidate has not uploaded a prior CV text yet (Uploaded file: ${cand.uploadedCvFileName || 'None'}). Craft an authentic early-career / role-aligned CV template grounded in their education and target domains without inventing fake company names.`,
            ``,
            `Target Startup & Job Description:`,
            `- Company: ${startupName} (${body.startup?.stage || 'Bengaluru Startup'})`,
            `- Location: ${body.startup?.formattedAddress || 'Bengaluru'}`,
            `- Role Title: ${roleTitle} (${role.department || 'Product & Engineering'})`,
            `- Experience Band: ${role.experience || '1-4 yrs'}`,
            `- Salary Band: ${role.salary || 'Competitive'}`,
            `- Project / Domain: ${role.projectDomain || 'Core Product Engineering'}`,
            `- Key Requirements:\n${(role.requirements || []).map((r) => `  * ${r}`).join('\n')}`,
            `- Required Skills: ${(role.skills || []).join(', ')}`,
          ].join('\n');

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              systemInstruction:
                'You are an expert technical recruiter and career coach in Bengaluru. Produce a crisp, honest, JD-tailored CV in structured JSON. Never fabricate past employers or degrees not in the candidate background; instead align their real education, skills, and project focus areas directly to the startup JD.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  headline: {
                    type: Type.STRING,
                    description:
                      'One-line role-targeted CV headline for the candidate.',
                  },
                  summary: {
                    type: Type.STRING,
                    description:
                      '3-sentence tailored professional summary matching the startup JD.',
                  },
                  matchedSkills: {
                    type: Type.ARRAY,
                    items: {type: Type.STRING},
                    description: '6-10 prioritized skills matching the JD.',
                  },
                  experienceHighlights: {
                    type: Type.ARRAY,
                    items: {type: Type.STRING},
                    description:
                      '3-5 concise impact/capability bullet points aligned to the JD requirements.',
                  },
                  projectAlignment: {
                    type: Type.ARRAY,
                    items: {type: Type.STRING},
                    description:
                      '2-3 project or domain alignment bullets relevant to the startup projectDomain.',
                  },
                  fullText: {
                    type: Type.STRING,
                    description:
                      'Complete formatted plain-text CV ready to download or attach to the startup application.',
                  },
                },
              },
            },
          });

          const parsed = JSON.parse((response.text ?? '{}').trim()) as {
            headline?: string;
            summary?: string;
            matchedSkills?: string[];
            experienceHighlights?: string[];
            projectAlignment?: string[];
            fullText?: string;
          };

          return {
            id: `CV-${Date.now().toString(36).toUpperCase()}`,
            startupPlaceId: body.startup?.placeId || '',
            startupName,
            roleId: role.id || 'role',
            roleTitle,
            headline: parsed.headline || `${roleTitle} Candidate — ${startupName}`,
            summary: parsed.summary || '',
            matchedSkills: Array.isArray(parsed.matchedSkills)
              ? parsed.matchedSkills
              : role.skills || [],
            experienceHighlights: Array.isArray(parsed.experienceHighlights)
              ? parsed.experienceHighlights
              : [],
            projectAlignment: Array.isArray(parsed.projectAlignment)
              ? parsed.projectAlignment
              : [],
            fullText: parsed.fullText || parsed.summary || '',
            generatedAt: new Date().toISOString(),
          };
        }).finally(() => {
          inFlightCvRequests.delete(dedupKey);
        });

        inFlightCvRequests.set(dedupKey, jobPromise);
      }

      const cvDoc = await jobPromise;
      res.json({cv: cvDoc});
    } catch (err) {
      console.error('Gemini CV generation error:', err);
      const statusCode =
        (err as {statusCode?: number})?.statusCode === 503 ? 503 : 500;
      if (statusCode === 503) {
        res.setHeader('Retry-After', '5');
      }
      res.status(statusCode).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to generate JD-tailored CV right now.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Startup Hiring & Collaboration Opportunities
  // ---------------------------------------------------------------------------

  app.get('/api/opportunities', async (_req, res) => {
    try {
      const now = Date.now();
      if (
        opportunitiesMemoryCache &&
        opportunitiesMemoryCache.expiresAt > now
      ) {
        res.setHeader(
          'Cache-Control',
          'public, max-age=15, stale-while-revalidate=45'
        );
        res.json({profiles: opportunitiesMemoryCache.data});
        return;
      }
      const store = await readJsonFile<OpportunityStore>(DATA_FILE, {});
      opportunitiesMemoryCache = {
        data: store,
        expiresAt: now + OPPORTUNITIES_CACHE_TTL_MS,
      };
      res.setHeader(
        'Cache-Control',
        'public, max-age=15, stale-while-revalidate=45'
      );
      res.json({profiles: store});
    } catch (err) {
      console.error('Failed to read opportunities:', err);
      res.status(500).json({error: 'Failed to load ecosystem opportunities.'});
    }
  });

  app.post('/api/opportunities', async (req, res) => {
    try {
      const body = req.body as {
        placeId?: string;
        startupName?: string;
        stage?: string;
        teamSize?: string;
        hiringStatus?:
          | 'Actively Hiring'
          | 'Selective Hiring'
          | 'Open to Collaborations';
        hiringManagerName?: string;
        hiringEmail?: string;
        projectsDomainSummary?: string;
        googleFormUrl?: string;
        role?: {
          title?: string;
          department?: string;
          experience?: string;
          workMode?: string;
          salary?: string;
          slotsOpen?: number;
          projectDomain?: string;
          requirements?: string[];
          skills?: string[];
          hiringEmail?: string;
          hiringManager?: string;
        };
        collaboration?: {
          type?: string;
          title?: string;
          description?: string;
          contactChannel?: string;
          contactEmail?: string;
        };
      };

      const placeId = (body.placeId || '').trim();
      const startupName = (body.startupName || '').trim();
      if (!placeId || !startupName) {
        res.status(400).json({error: 'placeId and startupName are required.'});
        return;
      }

      const existing = await withFileLock(DATA_FILE, async () => {
        const store = await readJsonFile<OpportunityStore>(DATA_FILE, {});
        const record: StoredOpportunityProfile = store[placeId] || {
          placeId,
          startupName,
          stage: body.stage || 'Growth / Venture-Backed',
          teamSize: body.teamSize || '15–60',
          hiringStatus: body.hiringStatus || 'Actively Hiring',
          hiringManagerName: body.hiringManagerName?.trim() || 'Hiring Team',
          hiringEmail: body.hiringEmail?.trim() || '',
          projectsDomainSummary:
            body.projectsDomainSummary?.trim() ||
            'Core product engineering & ecosystem initiatives',
          googleFormUrl: body.googleFormUrl?.trim() || undefined,
          roles: [],
          collaborations: [],
          updatedAt: new Date().toISOString(),
        };

        if (body.stage) record.stage = body.stage;
        if (body.teamSize) record.teamSize = body.teamSize;
        if (body.hiringStatus) record.hiringStatus = body.hiringStatus;
        if (body.hiringManagerName?.trim()) {
          record.hiringManagerName = body.hiringManagerName.trim();
        }
        if (body.hiringEmail?.trim()) {
          record.hiringEmail = body.hiringEmail.trim();
        }
        if (body.projectsDomainSummary?.trim()) {
          record.projectsDomainSummary = body.projectsDomainSummary.trim();
        }
        if (body.googleFormUrl?.trim()) {
          record.googleFormUrl = body.googleFormUrl.trim();
        }
        record.startupName = startupName;

        const now = new Date().toISOString();

        if (body.role && body.role.title?.trim()) {
          const cleanSlots = Number(body.role.slotsOpen);
          const expLower = (body.role.experience || '').toLowerCase();
          const titleLower = body.role.title.toLowerCase();
          const isIntern = titleLower.includes('intern') || expLower.includes('intern');
          const isFresher =
            isIntern ||
            expLower.includes('0') ||
            expLower.includes('fresher') ||
            titleLower.includes('fresher') ||
            titleLower.includes('junior');
          record.roles.unshift({
            id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            title: body.role.title.trim(),
            department: (body.role.department || 'Engineering').trim(),
            experience: (body.role.experience || '2–5 yrs').trim(),
            workMode: (body.role.workMode || 'Bengaluru Hybrid').trim(),
            salary: (body.role.salary || '₹22L – ₹38L + ESOPs').trim(),
            slotsOpen:
              Number.isFinite(cleanSlots) && cleanSlots > 0 ? cleanSlots : 1,
            projectDomain: (
              body.role.projectDomain ||
              record.projectsDomainSummary ||
              'Core Platform & Product'
            ).trim(),
            requirements: Array.isArray(body.role.requirements)
              ? body.role.requirements.filter(Boolean).slice(0, 8)
              : [],
            skills: Array.isArray(body.role.skills)
              ? body.role.skills.filter(Boolean).slice(0, 8)
              : [],
            roleType: isIntern
              ? 'Internship'
              : isFresher
                ? 'Fresher / New Grad'
                : 'Full-Time',
            isFresherFriendly: isFresher,
            hiringEmail: (
              body.role.hiringEmail ||
              record.hiringEmail ||
              ''
            ).trim(),
            hiringManager: (
              body.role.hiringManager ||
              record.hiringManagerName ||
              'Hiring Lead'
            ).trim(),
            postedAt: now,
          });
        }

        if (body.collaboration && body.collaboration.title?.trim()) {
          record.collaborations.unshift({
            id: `collab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            type: (body.collaboration.type || 'Tech & Product Pilot').trim(),
            title: body.collaboration.title.trim(),
            description: (body.collaboration.description || '').trim(),
            contactChannel: (
              body.collaboration.contactChannel || 'Founders / Partnerships'
            ).trim(),
            contactEmail: (
              body.collaboration.contactEmail ||
              record.hiringEmail ||
              ''
            ).trim(),
            postedAt: now,
          });
        }

        record.updatedAt = now;
        store[placeId] = record;
        await writeJsonFile(DATA_FILE, store);
        opportunitiesMemoryCache = {
          data: store,
          expiresAt: Date.now() + OPPORTUNITIES_CACHE_TTL_MS,
        };
        return record;
      });

      res.status(201).json({profile: existing});
    } catch (err) {
      console.error('Failed to save opportunity:', err);
      res.status(500).json({error: 'Failed to save startup opportunity.'});
    }
  });

  // ---------------------------------------------------------------------------
  // Candidate Applications & Confirmation Email Dispatch
  // ---------------------------------------------------------------------------

  app.get('/api/applications', async (req, res) => {
    try {
      const placeId =
        typeof req.query.placeId === 'string' ? req.query.placeId : '';
      const email =
        typeof req.query.email === 'string'
          ? req.query.email.trim().toLowerCase()
          : '';
      const apps = await readJsonFile<CandidateApplication[]>(
        APPLICATIONS_FILE,
        []
      );
      const filtered = apps.filter((a) => {
        if (placeId && a.placeId !== placeId) return false;
        if (email && a.applicantEmail.toLowerCase() !== email) return false;
        return true;
      });
      res.json({applications: filtered});
    } catch (err) {
      console.error('Failed to load applications:', err);
      res.status(500).json({error: 'Failed to load applications.'});
    }
  });

  app.post('/api/applications', burstSensitiveLimiter, async (req, res) => {
    try {
      const body = req.body as Partial<CandidateApplication> & {
        hiringEmail?: string;
        hiringManagerName?: string;
      };
      const placeId = (body.placeId || '').trim();
      const startupName = (body.startupName || '').trim();
      const roleTitle = (body.roleTitle || '').trim();
      const applicantName = (body.applicantName || '').trim();
      const applicantEmail = (body.applicantEmail || '').trim();

      if (!placeId || !startupName || !applicantName || !applicantEmail) {
        res.status(400).json({
          error: 'Startup, applicant name, and email address are required.',
        });
        return;
      }

      const appId = `APP-${Date.now().toString(36).toUpperCase()}`;
      const submittedAt = new Date().toISOString();

      const confirmationEmail = await dispatchEmail({
        to: applicantEmail,
        subject: `Application Confirmed: Your response has been sent to ${startupName}`,
        kind: 'application_confirmation',
        startupName,
        roleTitle: roleTitle || 'Open Role',
        applicationId: appId,
        bodyText: [
          `Hi ${applicantName},`,
          ``,
          `This is a confirmation that your response has been sent to ${startupName} for the "${roleTitle || 'Open Ecosystem Role'}" position.`,
          ``,
          `Application Summary:`,
          `- Confirmation ID: ${appId}`,
          `- Startup: ${startupName}`,
          `- Role Applied For: ${roleTitle || 'Open Ecosystem Role'}`,
          `- Hiring Contact: ${body.hiringManagerName || 'Hiring Team'} (${body.hiringEmail || 'Careers Desk'})`,
          `- Phone: ${body.applicantPhone || 'Not provided'}`,
          `- Education: ${body.educationLevel || 'Not specified'}`,
          `- Attached CV: ${body.cvUsedLabel || 'Profile & Fit Note'}`,
          `- Submitted At: ${new Date(submittedAt).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})} IST`,
          ``,
          `Wishing you the best with ${startupName}!`,
          `— BlrAtlas Bengaluru Startup Explorer`,
        ].join('\n'),
      });

      const created: CandidateApplication = {
        id: appId,
        placeId,
        startupName,
        roleId: (body.roleId || 'general').trim(),
        roleTitle: roleTitle || 'General Engineering / Product Application',
        applicationType:
          body.applicationType ||
          (/intern/i.test(roleTitle)
            ? 'Internship'
            : /fresher|junior|associate/i.test(roleTitle)
              ? 'Fresher / New Grad'
              : 'Full-Time'),
        status: 'Submitted',
        statusHistory: [
          {
            status: 'Submitted',
            updatedAt: submittedAt,
            note: `Application dispatched to ${body.hiringManagerName || 'Hiring Team'}`,
          },
        ],
        applicantName,
        applicantEmail,
        applicantPhone: (body.applicantPhone || '').trim(),
        educationLevel: (body.educationLevel || '').trim(),
        portfolioUrl: (body.portfolioUrl || '').trim(),
        experienceYears: (body.experienceYears || '1–3 yrs').trim(),
        projectNote: (body.projectNote || '').trim(),
        cvUsedLabel: (body.cvUsedLabel || '').trim() || undefined,
        cvContent: body.cvContent ? body.cvContent.slice(0, 40000) : undefined,
        confirmationEmailId: confirmationEmail.id,
        deliveryStatus: 'sent',
        submittedAt,
        lastUpdatedAt: submittedAt,
      };

      await withFileLock(APPLICATIONS_FILE, async () => {
        const apps = await readJsonFile<CandidateApplication[]>(
          APPLICATIONS_FILE,
          []
        );
        apps.unshift(created);
        await writeJsonFile(APPLICATIONS_FILE, apps);
      });
      res.status(201).json({application: created, confirmationEmail});
    } catch (err) {
      console.error('Failed to submit application:', err);
      res.status(500).json({error: 'Failed to submit application.'});
    }
  });

  app.patch('/api/applications/:id/status', async (req, res) => {
    try {
      const appId = (req.params.id || '').trim();
      const body = req.body as {
        status?: ApplicationStatus;
        note?: string;
      };
      const validStatuses: ApplicationStatus[] = [
        'Submitted',
        'Viewed by Startup',
        'Shortlisted',
        'Interview Scheduled',
        'Offer Received',
        'Closed',
      ];
      if (!body.status || !validStatuses.includes(body.status)) {
        res.status(400).json({error: 'Valid application status is required.'});
        return;
      }

      const updatedApp = await withFileLock(APPLICATIONS_FILE, async () => {
        const apps = await readJsonFile<CandidateApplication[]>(
          APPLICATIONS_FILE,
          []
        );
        const idx = apps.findIndex((a) => a.id === appId);
        if (idx === -1) return null;

        const now = new Date().toISOString();
        const existing = apps[idx];
        const history = Array.isArray(existing.statusHistory)
          ? [...existing.statusHistory]
          : [
              {
                status: (existing.status || 'Submitted') as ApplicationStatus,
                updatedAt: existing.submittedAt,
              },
            ];
        history.push({
          status: body.status!,
          updatedAt: now,
          note: body.note?.trim() || undefined,
        });

        const nextRecord: CandidateApplication = {
          ...existing,
          status: body.status,
          statusHistory: history,
          lastUpdatedAt: now,
        };
        apps[idx] = nextRecord;
        await writeJsonFile(APPLICATIONS_FILE, apps);
        return nextRecord;
      });

      if (!updatedApp) {
        res.status(404).json({error: 'Application not found.'});
        return;
      }
      res.json({application: updatedApp});
    } catch (err) {
      console.error('Failed to update application status:', err);
      res.status(500).json({error: 'Unable to update application status.'});
    }
  });

  // ---------------------------------------------------------------------------
  // Co-Founder & Startup Partner Idea Teaser Board
  // ---------------------------------------------------------------------------

  app.get('/api/cofounders', async (_req, res) => {
    try {
      const posts = await readJsonFile<StoredCoFounderPost[]>(
        COFOUNDERS_FILE,
        DEFAULT_COFOUNDER_POSTS
      );
      res.json({posts});
    } catch (err) {
      console.error('Failed to load cofounder posts:', err);
      res.status(500).json({error: 'Failed to load co-founder board.'});
    }
  });

  app.post('/api/cofounders', burstSensitiveLimiter, async (req, res) => {
    try {
      const body = req.body as Partial<StoredCoFounderPost>;
      const founderName = (body.founderName || '').trim();
      const founderEmail = (body.founderEmail || '').trim();
      const ideaHeadline = (body.ideaHeadline || '').trim();
      const ideaTeaser = (body.ideaTeaser || '').trim();

      if (!founderName || !founderEmail || !ideaHeadline || !ideaTeaser) {
        res.status(400).json({
          error:
            'Name, contact email, idea headline, and high-level domain teaser are required.',
        });
        return;
      }

      const created: StoredCoFounderPost = {
        id: `cf_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        founderName,
        founderEmail,
        founderBackground:
          (body.founderBackground || '').trim() || 'Bengaluru Builder / Founder',
        ideaHeadline,
        domain: (body.domain || 'ai').trim(),
        ideaTeaser,
        partnerRoleSought:
          (body.partnerRoleSought || '').trim() || 'Technical / Product Co-Founder',
        skillsSought: Array.isArray(body.skillsSought)
          ? body.skillsSought.map((s) => s.trim()).filter(Boolean).slice(0, 10)
          : [],
        sharedGoal:
          (body.sharedGoal || '').trim() ||
          'Build an MVP together and validate with early Bengaluru users',
        commitment: body.commitment || 'Full-Time Co-Founder',
        area: (body.area || 'Bengaluru (Flexible)').trim(),
        equityOrSplitNote:
          (body.equityOrSplitNote || '').trim() || 'Co-founder equity split open to discuss',
        interestCount: 0,
        createdAt: new Date().toISOString(),
      };

      await withFileLock(COFOUNDERS_FILE, async () => {
        const posts = await readJsonFile<StoredCoFounderPost[]>(
          COFOUNDERS_FILE,
          DEFAULT_COFOUNDER_POSTS
        );
        posts.unshift(created);
        await writeJsonFile(COFOUNDERS_FILE, posts);
      });

      res.status(201).json({post: created});
    } catch (err) {
      console.error('Failed to publish cofounder pitch:', err);
      res.status(500).json({error: 'Unable to publish startup partner teaser.'});
    }
  });

  app.post(
    '/api/cofounders/:id/interest',
    burstSensitiveLimiter,
    async (req, res) => {
      try {
        const postId = (req.params.id || '').trim();
        const body = req.body as {
          senderName?: string;
          senderEmail?: string;
          senderSkills?: string[];
          message?: string;
        };
        const senderName = (body.senderName || '').trim();
        const senderEmail = (body.senderEmail || '').trim();
        const message = (body.message || '').trim();

        if (!senderName || !senderEmail || !message) {
          res.status(400).json({
            error: 'Your name, email, and intro message are required.',
          });
          return;
        }

        const matchedPost = await withFileLock(COFOUNDERS_FILE, async () => {
          const posts = await readJsonFile<StoredCoFounderPost[]>(
            COFOUNDERS_FILE,
            DEFAULT_COFOUNDER_POSTS
          );
          const idx = posts.findIndex((p) => p.id === postId);
          if (idx === -1) return null;
          posts[idx] = {
            ...posts[idx],
            interestCount: (posts[idx].interestCount || 0) + 1,
          };
          await writeJsonFile(COFOUNDERS_FILE, posts);
          return posts[idx];
        });

        if (!matchedPost) {
          res.status(404).json({error: 'Co-founder post not found.'});
          return;
        }

        const interest: StoredCoFounderInterest = {
          id: `CFI-${Date.now().toString(36).toUpperCase()}`,
          postId,
          ideaHeadline: matchedPost.ideaHeadline,
          founderEmail: matchedPost.founderEmail,
          senderName,
          senderEmail,
          senderSkills: Array.isArray(body.senderSkills)
            ? body.senderSkills.filter(Boolean)
            : [],
          message,
          sentAt: new Date().toISOString(),
        };

        await withFileLock(COFOUNDER_INTERESTS_FILE, async () => {
          const items = await readJsonFile<StoredCoFounderInterest[]>(
            COFOUNDER_INTERESTS_FILE,
            []
          );
          items.unshift(interest);
          await writeJsonFile(COFOUNDER_INTERESTS_FILE, items);
        });

        const confirmationEmail = await dispatchEmail({
          to: senderEmail,
          subject: `Co-Founder Intro Sent: ${matchedPost.ideaHeadline}`,
          kind: 'cofounder_interest',
          startupName: matchedPost.founderName,
          roleTitle: matchedPost.partnerRoleSought,
          applicationId: interest.id,
          bodyText: [
            `Hi ${senderName},`,
            ``,
            `Your partner introduction has been sent to ${matchedPost.founderName} (${matchedPost.founderEmail}) regarding:`,
            `"${matchedPost.ideaHeadline}"`,
            ``,
            `Partner Role Sought: ${matchedPost.partnerRoleSought}`,
            `Your Shared Skills: ${interest.senderSkills.join(', ') || 'Shared in note'}`,
            `Your Message: ${message}`,
            ``,
            `You can also email ${matchedPost.founderName} directly at ${matchedPost.founderEmail}.`,
            `— BlrAtlas Co-Founder Network`,
          ].join('\n'),
        });

        res.status(201).json({
          interest,
          post: matchedPost,
          confirmationEmail,
        });
      } catch (err) {
        console.error('Failed to send cofounder interest:', err);
        res.status(500).json({error: 'Failed to send partner introduction.'});
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BlrAtlas server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

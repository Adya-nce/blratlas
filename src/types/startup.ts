export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export type SectorFilter =
  | 'all'
  | 'ai'
  | 'fintech'
  | 'saas'
  | 'deeptech'
  | 'hubs';

export type IntentFilter = 'all' | 'hiring' | 'collab';

export type HubId =
  | 'all'
  | 'koramangala'
  | 'indiranagar'
  | 'hsr'
  | 'whitefield'
  | 'bellandur'
  | 'central';

export type MapStyleMode = 'satellite' | 'hybrid' | 'roadmap';

export type EducationLevel =
  | 'High School (10th / 12th)'
  | 'Diploma'
  | 'B.E. / B.Tech'
  | 'B.Sc / BCA / BBA'
  | 'M.E. / M.Tech / M.S.'
  | 'MBA'
  | 'Ph.D. / Post-Doc';

export const BE_OR_BEYOND_LEVELS: EducationLevel[] = [
  'B.E. / B.Tech',
  'M.E. / M.Tech / M.S.',
  'MBA',
  'Ph.D. / Post-Doc',
];

export function isBeOrBeyondEducation(level: string): boolean {
  return BE_OR_BEYOND_LEVELS.includes(level as EducationLevel);
}

export type ApplicationStatus =
  | 'Submitted'
  | 'Viewed by Startup'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Received'
  | 'Closed';

export type RoleType = 'Full-Time' | 'Internship' | 'Fresher / New Grad';

export type BookmarkIntent = 'Attend / Visit Event' | 'Save for Later';

export interface BookmarkedStartup {
  placeId: string;
  startupName: string;
  formattedAddress: string;
  primaryType: string;
  location: LatLngLiteral;
  stage?: string;
  teamSize?: string;
  vacancies?: number;
  hiringEmail?: string;
  intent: BookmarkIntent;
  note?: string;
  bookmarkedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  phone: string;
  verified: boolean;
  onboardingCompleted: boolean;
  fullName: string;
  dob: string;
  age: number | null;
  educationLevel: EducationLevel | '';
  preferredDomains: SectorFilter[];
  skills?: string[];
  homeOrCollegeLabel?: string;
  bookmarks?: BookmarkedStartup[];
  browseMode: 'filtered' | 'explore_all';
  cvFileName?: string;
  cvMimeType?: string;
  cvText?: string;
  cvUploadedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDispatchRecord {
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

export interface GeneratedCvDocument {
  id: string;
  startupPlaceId: string;
  startupName: string;
  roleId: string;
  roleTitle: string;
  headline: string;
  summary: string;
  matchedSkills: string[];
  experienceHighlights: string[];
  projectAlignment: string[];
  fullText: string;
  generatedAt: string;
}

export interface BengaluruHub {
  id: HubId;
  label: string;
  shortLabel: string;
  center: LatLngLiteral;
  zoom: number;
  searchQuery: string;
  description: string;
}

export interface AnchorLocation {
  id: string;
  label: string;
  category: 'college' | 'neighborhood';
  coords: LatLngLiteral;
}

export interface PlacePhotoInfo {
  uri: string;
  authorName: string;
  authorUri: string;
}

export interface PlaceReviewInfo {
  rating?: number;
  text: string;
  relativePublishTime?: string;
  authorName: string;
  authorUri?: string;
}

export interface StartupPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
  primaryType: string;
  types: string[];
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  websiteURI?: string;
  googleMapsURI?: string;
  nationalPhoneNumber?: string;
  editorialSummary?: string;
  isOpenNow?: boolean | null;
  weekdayDescriptions?: string[];
  photos: PlacePhotoInfo[];
  reviews: PlaceReviewInfo[];
  attributions: Array<{provider: string; providerURI?: string}>;
  placeInstance: google.maps.places.Place;
  detailsLoaded: boolean;
  distanceMeters?: number;
}

export interface HiringRole {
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
  isCommunitySubmitted?: boolean;
}

export interface CollaborationSeek {
  id: string;
  type: string;
  title: string;
  description: string;
  contactChannel: string;
  contactEmail?: string;
  postedAt: string;
  isCommunitySubmitted?: boolean;
}

export interface ResponseTransparency {
  responseRatePercent: number;
  medianReplyTime: string;
  responseTier: 'Fast Responder' | 'Consistent' | 'Slow / Low Reply';
  applicantFeedbackCount: number;
}

export interface StartupOpportunityProfile {
  placeId: string;
  startupName: string;
  stage: string;
  teamSize: string;
  foundedYear?: number;
  verificationStatus: 'Verified Startup' | 'Places + Domain Verified' | 'Community Hirer' | 'Unverified Listing';
  verificationSource: string;
  responseTransparency: ResponseTransparency;
  hiringStatus: 'Actively Hiring' | 'Selective Hiring' | 'Open to Collaborations';
  hiringManagerName: string;
  hiringEmail: string;
  projectsDomainSummary: string;
  googleFormUrl?: string;
  roles: HiringRole[];
  collaborations: CollaborationSeek[];
  isCommunitySubmitted: boolean;
  updatedAt: string;
}

export interface CandidateApplication {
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

export interface CoFounderPost {
  id: string;
  founderName: string;
  founderEmail: string;
  founderBackground: string;
  ideaHeadline: string;
  domain: SectorFilter;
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

export interface CoFounderInterest {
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

export type TravelModeOption =
  | 'DRIVING'
  | 'TWO_WHEELER'
  | 'TRANSIT'
  | 'WALKING';

export interface RouteStepSummary {
  instruction: string;
  distanceText: string;
}

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  travelMode: TravelModeOption;
  steps: RouteStepSummary[];
}

export interface LiveLocationState {
  status: 'idle' | 'requesting' | 'active' | 'simulated' | 'error';
  coords: LatLngLiteral | null;
  accuracyMeters: number | null;
  heading: number | null;
  speedMps: number | null;
  updatedAt: number | null;
  sourceLabel: string;
  errorMessage: string | null;
}

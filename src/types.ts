export type UserRole = 'applicant' | 'officer' | 'admin';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  nationalId: string;
  kraPin: string;
  phone: string;
  postalAddress: string;
  county: string;
  createdAt: string;
  updatedAt: string;
}

export interface NameReservation {
  id: number;
  userId: number;
  referenceCode: string;
  proposedName: string;
  alternativeName1: string;
  alternativeName2: string;
  entityType: string;
  status: 'pending' | 'reserved' | 'rejected' | 'used';
  reviewerNotes: string;
  expiresAt: string | null;
  createdAt: string;
  applicantName?: string;
  applicantEmail?: string;
}

export interface BusinessApplication {
  id: number;
  userId: number;
  reservationId: number | null;
  trackingNumber: string;
  businessName: string;
  entityType: string;
  businessActivity: string;
  county: string;
  subCounty: string;
  physicalAddress: string;
  postalAddress: string;
  email: string;
  phone: string;
  shareCapitalKes: number;
  feeAmountKes: number;
  paymentStatus: string;
  status:
    | 'draft'
    | 'submitted'
    | 'under_review'
    | 'correction_requested'
    | 'approved'
    | 'rejected';
  officerRemarks: string;
  certificateNumber: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  applicantName?: string;
  applicantEmail?: string;
}

export interface DirectorShareholder {
  id: number;
  applicationId: number;
  fullName: string;
  roleType: string;
  idType: string;
  idNumber: string;
  kraPin: string;
  nationality: string;
  sharesCount: number;
  sharePercentage: number;
  email: string;
  phone: string;
}

export interface SupportingDocument {
  id: number;
  applicationId: number;
  docType: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  validationStatus: 'auto_validated' | 'verified' | 'rejected';
  validationNotes: string;
  createdAt: string;
}

export interface TimelineEvent {
  id: number;
  applicationId: number;
  actorName: string;
  actorRole: string;
  eventType: string;
  title: string;
  description: string;
  createdAt: string;
}

export interface ApplicationDetails {
  application: BusinessApplication;
  applicant: {
    id: number;
    fullName: string;
    email: string;
    nationalId: string;
    kraPin: string;
    phone: string;
    county: string;
  } | null;
  directors: DirectorShareholder[];
  documents: SupportingDocument[];
  timeline: TimelineEvent[];
}

export interface AppNotification {
  id: number;
  userId: number;
  applicationId: number | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SystemConfig {
  id: number;
  configKey: string;
  configValue: string;
  description: string;
  updatedAt: string;
}

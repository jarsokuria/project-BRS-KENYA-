import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('applicant'), // 'applicant' | 'officer' | 'admin'
  nationalId: text('national_id').default(''),
  kraPin: text('kra_pin').default(''),
  phone: text('phone').default(''),
  postalAddress: text('postal_address').default(''),
  county: text('county').default('Nairobi'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const nameReservations = pgTable('name_reservations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  referenceCode: text('reference_code').notNull().unique(),
  proposedName: text('proposed_name').notNull(),
  alternativeName1: text('alternative_name_1').default(''),
  alternativeName2: text('alternative_name_2').default(''),
  entityType: text('entity_type').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'reserved' | 'rejected' | 'used'
  reviewerNotes: text('reviewer_notes').default(''),
  reviewedBy: integer('reviewed_by').references(() => users.id),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const applications = pgTable('applications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reservationId: integer('reservation_id').references(() => nameReservations.id),
  trackingNumber: text('tracking_number').notNull().unique(),
  businessName: text('business_name').notNull(),
  entityType: text('entity_type').notNull(),
  businessActivity: text('business_activity').notNull(),
  county: text('county').notNull(),
  subCounty: text('sub_county').default(''),
  physicalAddress: text('physical_address').notNull(),
  postalAddress: text('postal_address').default(''),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  shareCapitalKes: integer('share_capital_kes').notNull().default(100000),
  feeAmountKes: integer('fee_amount_kes').notNull().default(10650),
  paymentStatus: text('payment_status').notNull().default('paid'),
  status: text('status').notNull().default('draft'), // 'draft' | 'submitted' | 'under_review' | 'correction_requested' | 'approved' | 'rejected'
  assignedOfficerId: integer('assigned_officer_id').references(() => users.id),
  officerRemarks: text('officer_remarks').default(''),
  certificateNumber: text('certificate_number').default(''),
  submittedAt: timestamp('submitted_at'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const directorsShareholders = pgTable('directors_shareholders', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => applications.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  roleType: text('role_type').notNull(), // 'Director' | 'Shareholder' | 'Director & Shareholder' | 'Partner' | 'Proprietor'
  idType: text('id_type').notNull().default('National ID'),
  idNumber: text('id_number').notNull(),
  kraPin: text('kra_pin').notNull(),
  nationality: text('nationality').notNull().default('Kenyan'),
  sharesCount: integer('shares_count').notNull().default(0),
  sharePercentage: integer('share_percentage').notNull().default(0),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => applications.id, { onDelete: 'cascade' })
    .notNull(),
  uploadedByUserId: integer('uploaded_by_user_id')
    .references(() => users.id)
    .notNull(),
  docType: text('doc_type').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileDataBase64: text('file_data_base64').notNull(),
  validationStatus: text('validation_status').notNull().default('auto_validated'), // 'auto_validated' | 'verified' | 'rejected'
  validationNotes: text('validation_notes').default(''),
  verifiedBy: integer('verified_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const applicationTimeline = pgTable('application_timeline', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .references(() => applications.id, { onDelete: 'cascade' })
    .notNull(),
  actorUserId: integer('actor_user_id').references(() => users.id),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  eventType: text('event_type').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  applicationId: integer('application_id').references(() => applications.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const systemConfigs = pgTable('system_configs', {
  id: serial('id').primaryKey(),
  configKey: text('config_key').notNull().unique(),
  configValue: text('config_value').notNull(),
  description: text('description').notNull(),
  updatedBy: integer('updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  reservations: many(nameReservations),
  applications: many(applications),
  notifications: many(notifications),
}));

export const nameReservationsRelations = relations(nameReservations, ({ one }) => ({
  applicant: one(users, {
    fields: [nameReservations.userId],
    references: [users.id],
  }),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  applicant: one(users, {
    fields: [applications.userId],
    references: [users.id],
  }),
  reservation: one(nameReservations, {
    fields: [applications.reservationId],
    references: [nameReservations.id],
  }),
  directors: many(directorsShareholders),
  documents: many(documents),
  timeline: many(applicationTimeline),
}));

export const directorsShareholdersRelations = relations(directorsShareholders, ({ one }) => ({
  application: one(applications, {
    fields: [directorsShareholders.applicationId],
    references: [applications.id],
  }),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  application: one(applications, {
    fields: [documents.applicationId],
    references: [applications.id],
  }),
}));

export const applicationTimelineRelations = relations(applicationTimeline, ({ one }) => ({
  application: one(applications, {
    fields: [applicationTimeline.applicationId],
    references: [applications.id],
  }),
}));

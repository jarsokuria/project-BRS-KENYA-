import { and, count, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  applications,
  applicationTimeline,
  directorsShareholders,
  documents,
  nameReservations,
  notifications,
  systemConfigs,
  users,
} from './schema.ts';

export type UserRecord = typeof users.$inferSelect;
export type ApplicationRecord = typeof applications.$inferSelect;
export type NameReservationRecord = typeof nameReservations.$inferSelect;

const DEFAULT_CONFIGS = [
  {
    configKey: 'fee_private_limited',
    configValue: '10650',
    description: 'Statutory registration fee in KES for a Private Limited Company (CR1).',
  },
  {
    configKey: 'fee_sole_proprietorship',
    configValue: '950',
    description: 'Statutory registration fee in KES for a Sole Proprietorship (BN2).',
  },
  {
    configKey: 'fee_partnership',
    configValue: '1950',
    description: 'Statutory registration fee in KES for a General Partnership.',
  },
  {
    configKey: 'fee_llp',
    configValue: '25000',
    description: 'Statutory registration fee in KES for a Limited Liability Partnership (LLP).',
  },
  {
    configKey: 'fee_name_reservation',
    configValue: '150',
    description: 'Statutory name search and 30-day reservation fee in KES.',
  },
  {
    configKey: 'reservation_validity_days',
    configValue: '30',
    description: 'Number of calendar days a reserved business name remains held.',
  },
  {
    configKey: 'max_upload_mb',
    configValue: '2',
    description: 'Maximum supporting document file size in MB allowed during upload.',
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const existingConfigs = await db.select().from(systemConfigs).limit(1);
      if (existingConfigs.length > 0) {
        return;
      }

      for (const cfg of DEFAULT_CONFIGS) {
        await db
          .insert(systemConfigs)
          .values(cfg)
          .onConflictDoNothing({ target: systemConfigs.configKey });
      }

      const existingUsers = await db.select().from(users).limit(1);
      if (existingUsers.length > 0) {
        return;
      }

      // Seed realistic Kenyan sample accounts for demonstration (non-login registry records)
      const [sampleApplicant1] = await db
        .insert(users)
        .values({
          uid: 'seed-applicant-wanjiku',
          email: 'wanjiku.mwangi@savannahlogistics.co.ke',
          fullName: 'Wanjiku Mwangi',
          role: 'applicant',
          nationalId: '31482910',
          kraPin: 'A009482711K',
          phone: '+254 712 345 678',
          postalAddress: 'P.O. Box 48210-00100, Nairobi',
          county: 'Nairobi',
        })
        .onConflictDoNothing({ target: users.uid })
        .returning();

      const [sampleApplicant2] = await db
        .insert(users)
        .values({
          uid: 'seed-applicant-otieno',
          email: 'brian.otieno@lakebasinagro.co.ke',
          fullName: 'Brian Otieno',
          role: 'applicant',
          nationalId: '29834112',
          kraPin: 'A011384920M',
          phone: '+254 722 891 044',
          postalAddress: 'P.O. Box 1290-40100, Kisumu',
          county: 'Kisumu',
        })
        .onConflictDoNothing({ target: users.uid })
        .returning();

      const [sampleOfficer] = await db
        .insert(users)
        .values({
          uid: 'seed-officer-kamau',
          email: 'registrar.kamau@brs-demo.go.ke',
          fullName: 'Grace Kamau (Senior Registrar)',
          role: 'officer',
          nationalId: '24190832',
          kraPin: 'A004918201P',
          phone: '+254 733 500 120',
          postalAddress: 'Sheria House, Harambee Ave, Nairobi',
          county: 'Nairobi',
        })
        .onConflictDoNothing({ target: users.uid })
        .returning();

      if (!sampleApplicant1 || !sampleApplicant2 || !sampleOfficer) {
        return;
      }

      const futureDate = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);

      const [res1] = await db
        .insert(nameReservations)
        .values({
          userId: sampleApplicant1.id,
          referenceCode: 'BRS-NR-2026-0101',
          proposedName: 'Savannah Corridor Logistics Limited',
          alternativeName1: 'Savannah Freight East Africa Ltd',
          alternativeName2: 'Athi Logistics Holdings Ltd',
          entityType: 'Private Limited Company',
          status: 'used',
          reviewerNotes: 'Name cleared against existing Companies Registry index.',
          reviewedBy: sampleOfficer.id,
          expiresAt: futureDate,
        })
        .returning();

      const [res2] = await db
        .insert(nameReservations)
        .values({
          userId: sampleApplicant2.id,
          referenceCode: 'BRS-NR-2026-0104',
          proposedName: 'Lake Basin Cold Chain Ventures',
          alternativeName1: 'Kisumu Fresh Logistics',
          alternativeName2: 'Nyanza Agri-Cold Enterprises',
          entityType: 'Sole Proprietorship',
          status: 'reserved',
          reviewerNotes: 'Approved for 30 days under Business Names Act.',
          reviewedBy: sampleOfficer.id,
          expiresAt: futureDate,
        })
        .returning();

      await db.insert(nameReservations).values({
        userId: sampleApplicant2.id,
        referenceCode: 'BRS-NR-2026-0109',
        proposedName: 'Rift Valley Geothermal Supplies Ltd',
        alternativeName1: 'Naivasha Energy Partners Ltd',
        alternativeName2: 'Nakuru Industrial Hardware Ltd',
        entityType: 'Private Limited Company',
        status: 'pending',
        reviewerNotes: '',
      });

      const [app1] = await db
        .insert(applications)
        .values({
          userId: sampleApplicant1.id,
          reservationId: res1.id,
          trackingNumber: 'BRS-APP-2026-4012',
          businessName: 'Savannah Corridor Logistics Limited',
          entityType: 'Private Limited Company',
          businessActivity: 'Freight forwarding, warehousing, and last-mile cargo distribution across East Africa.',
          county: 'Nairobi',
          subCounty: 'Westlands',
          physicalAddress: '3rd Floor,Delta Corner Annex, Waiyaki Way',
          postalAddress: 'P.O. Box 48210-00100, Nairobi',
          email: 'info@savannahlogistics.co.ke',
          phone: '+254 712 345 678',
          shareCapitalKes: 500000,
          feeAmountKes: 10650,
          paymentStatus: 'paid',
          status: 'approved',
          assignedOfficerId: sampleOfficer.id,
          officerRemarks: 'All statutory forms and director KRA PIN records verified.',
          certificateNumber: 'PVT-2026-008412',
          submittedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
          reviewedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        })
        .returning();

      const [app2] = await db
        .insert(applications)
        .values({
          userId: sampleApplicant2.id,
          reservationId: res2.id,
          trackingNumber: 'BRS-APP-2026-4029',
          businessName: 'Lake Basin Cold Chain Ventures',
          entityType: 'Sole Proprietorship',
          businessActivity: 'Solar-powered cold storage leasing for smallholder fish and horticultural farmers.',
          county: 'Kisumu',
          subCounty: 'Kisumu Central',
          physicalAddress: 'Plot 14, Oginga Odinga Street, Kisumu',
          postalAddress: 'P.O. Box 1290-40100, Kisumu',
          email: 'brian.otieno@lakebasinagro.co.ke',
          phone: '+254 722 891 044',
          shareCapitalKes: 150000,
          feeAmountKes: 950,
          paymentStatus: 'paid',
          status: 'submitted',
          submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        })
        .returning();

      const [app3] = await db
        .insert(applications)
        .values({
          userId: sampleApplicant1.id,
          trackingNumber: 'BRS-APP-2026-4033',
          businessName: 'Kilimani Urban Health Clinic LLP',
          entityType: 'Limited Liability Partnership',
          businessActivity: 'Outpatient medical diagnostics and community pharmacy services.',
          county: 'Nairobi',
          subCounty: 'Dagoretti North',
          physicalAddress: 'Argwings Kodhek Road, Kilimani',
          postalAddress: 'P.O. Box 31022-00100, Nairobi',
          email: 'compliance@kilimanihealth.co.ke',
          phone: '+254 712 345 678',
          shareCapitalKes: 1000000,
          feeAmountKes: 25000,
          paymentStatus: 'paid',
          status: 'correction_requested',
          assignedOfficerId: sampleOfficer.id,
          officerRemarks: 'Please upload a clearer scan of the second partner KRA PIN certificate.',
          submittedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          reviewedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
        })
        .returning();

      await db.insert(directorsShareholders).values([
        {
          applicationId: app1.id,
          fullName: 'Wanjiku Mwangi',
          roleType: 'Director & Shareholder',
          idType: 'National ID',
          idNumber: '31482910',
          kraPin: 'A009482711K',
          nationality: 'Kenyan',
          sharesCount: 700,
          sharePercentage: 70,
          email: 'wanjiku.mwangi@savannahlogistics.co.ke',
          phone: '+254 712 345 678',
        },
        {
          applicationId: app1.id,
          fullName: 'David Njoroge',
          roleType: 'Director & Shareholder',
          idType: 'National ID',
          idNumber: '30911245',
          kraPin: 'A008112340L',
          nationality: 'Kenyan',
          sharesCount: 300,
          sharePercentage: 30,
          email: 'david.njoroge@savannahlogistics.co.ke',
          phone: '+254 720 441 900',
        },
        {
          applicationId: app2.id,
          fullName: 'Brian Otieno',
          roleType: 'Proprietor',
          idType: 'National ID',
          idNumber: '29834112',
          kraPin: 'A011384920M',
          nationality: 'Kenyan',
          sharesCount: 100,
          sharePercentage: 100,
          email: 'brian.otieno@lakebasinagro.co.ke',
          phone: '+254 722 891 044',
        },
        {
          applicationId: app3.id,
          fullName: 'Wanjiku Mwangi',
          roleType: 'Partner',
          idType: 'National ID',
          idNumber: '31482910',
          kraPin: 'A009482711K',
          nationality: 'Kenyan',
          sharesCount: 50,
          sharePercentage: 50,
          email: 'wanjiku.mwangi@savannahlogistics.co.ke',
          phone: '+254 712 345 678',
        },
        {
          applicationId: app3.id,
          fullName: 'Dr. Amina Hassan',
          roleType: 'Partner',
          idType: 'National ID',
          idNumber: '28744109',
          kraPin: 'A007823119D',
          nationality: 'Kenyan',
          sharesCount: 50,
          sharePercentage: 50,
          email: 'amina.hassan@kilimanihealth.co.ke',
          phone: '+254 735 901 223',
        },
      ]);

      await db.insert(applicationTimeline).values([
        {
          applicationId: app1.id,
          actorUserId: sampleApplicant1.id,
          actorName: 'Wanjiku Mwangi',
          actorRole: 'applicant',
          eventType: 'submitted',
          title: 'Application Submitted',
          description: 'CR1 Incorporation application and statutory fee of KES 10,650 submitted.',
        },
        {
          applicationId: app1.id,
          actorUserId: sampleOfficer.id,
          actorName: 'Grace Kamau (Senior Registrar)',
          actorRole: 'officer',
          eventType: 'approved',
          title: 'Certificate Issued (PVT-2026-008412)',
          description: 'All statutory documents verified and Certificate of Incorporation issued.',
        },
        {
          applicationId: app2.id,
          actorUserId: sampleApplicant2.id,
          actorName: 'Brian Otieno',
          actorRole: 'applicant',
          eventType: 'submitted',
          title: 'Application Submitted',
          description: 'BN2 Sole Proprietorship application submitted for registrar review.',
        },
        {
          applicationId: app3.id,
          actorUserId: sampleOfficer.id,
          actorName: 'Grace Kamau (Senior Registrar)',
          actorRole: 'officer',
          eventType: 'correction_requested',
          title: 'Correction Requested',
          description: 'Please upload a clearer scan of the second partner KRA PIN certificate.',
        },
      ]);
    } catch (err) {
      console.error('Seed check error:', err);
    }
  })();

  return seedPromise;
}

const BOOTSTRAP_ADMIN_EMAIL = 'developers4kenya@gmail.com';

export async function getOrCreateUser(
  uid: string,
  email: string,
  fullName: string
): Promise<UserRecord> {
  try {
    await ensureSeedData();
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      return existing[0];
    }

    // Check if any real Firebase admin exists; bootstrap primary user as admin
    const isBootstrapAdmin = email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const role = isBootstrapAdmin ? 'admin' : 'applicant';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: fullName || email.split('@')[0],
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('getOrCreateUser failed:', error);
    throw new Error('Unable to synchronize user account.', { cause: error });
  }
}

export async function updateUserProfile(
  userId: number,
  data: {
    fullName: string;
    nationalId: string;
    kraPin: string;
    phone: string;
    postalAddress: string;
    county: string;
  }
) {
  try {
    const updated = await db
      .update(users)
      .set({
        fullName: data.fullName,
        nationalId: data.nationalId,
        kraPin: data.kraPin.toUpperCase(),
        phone: data.phone,
        postalAddress: data.postalAddress,
        county: data.county,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('updateUserProfile failed:', error);
    throw new Error('Unable to update applicant profile.', { cause: error });
  }
}

export async function getPublicOverview() {
  try {
    await ensureSeedData();
    const configs = await db.select().from(systemConfigs);
    const [appCountRow] = await db.select({ value: count() }).from(applications);
    const [approvedCountRow] = await db
      .select({ value: count() })
      .from(applications)
      .where(eq(applications.status, 'approved'));
    const [reservedCountRow] = await db
      .select({ value: count() })
      .from(nameReservations)
      .where(or(eq(nameReservations.status, 'reserved'), eq(nameReservations.status, 'used')));

    return {
      configs,
      stats: {
        totalApplications: appCountRow?.value ?? 0,
        registeredBusinesses: approvedCountRow?.value ?? 0,
        reservedNames: reservedCountRow?.value ?? 0,
      },
    };
  } catch (error) {
    console.error('getPublicOverview failed:', error);
    throw new Error('Unable to load registry overview.', { cause: error });
  }
}

export async function checkNameAvailability(query: string) {
  try {
    await ensureSeedData();
    const clean = query.trim();
    if (!clean) {
      return { available: false, matches: [] };
    }

    const matchingReservations = await db
      .select({
        name: nameReservations.proposedName,
        entityType: nameReservations.entityType,
        status: nameReservations.status,
      })
      .from(nameReservations)
      .where(
        and(
          ilike(nameReservations.proposedName, `%${clean}%`),
          or(
            eq(nameReservations.status, 'reserved'),
            eq(nameReservations.status, 'used'),
            eq(nameReservations.status, 'pending')
          )
        )
      )
      .limit(10);

    const matchingApps = await db
      .select({
        name: applications.businessName,
        entityType: applications.entityType,
        status: applications.status,
      })
      .from(applications)
      .where(
        and(
          ilike(applications.businessName, `%${clean}%`),
          or(
            eq(applications.status, 'approved'),
            eq(applications.status, 'submitted'),
            eq(applications.status, 'under_review')
          )
        )
      )
      .limit(10);

    const exactTaken =
      matchingReservations.some((m) => m.name.toLowerCase() === clean.toLowerCase()) ||
      matchingApps.some((m) => m.name.toLowerCase() === clean.toLowerCase());

    return {
      query: clean,
      available: !exactTaken,
      matches: [...matchingReservations, ...matchingApps].slice(0, 8),
    };
  } catch (error) {
    console.error('checkNameAvailability failed:', error);
    throw new Error('Name availability check failed.', { cause: error });
  }
}

export async function getUserReservations(userId: number) {
  try {
    return await db
      .select()
      .from(nameReservations)
      .where(eq(nameReservations.userId, userId))
      .orderBy(desc(nameReservations.createdAt));
  } catch (error) {
    console.error('getUserReservations failed:', error);
    throw new Error('Failed to load name reservations.', { cause: error });
  }
}

export async function createNameReservation(
  userId: number,
  data: {
    proposedName: string;
    alternativeName1?: string;
    alternativeName2?: string;
    entityType: string;
  }
) {
  try {
    const availability = await checkNameAvailability(data.proposedName);
    if (!availability.available) {
      return { conflict: true, reservation: null };
    }

    const code = `BRS-NR-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const [created] = await db
      .insert(nameReservations)
      .values({
        userId,
        referenceCode: code,
        proposedName: data.proposedName.trim(),
        alternativeName1: (data.alternativeName1 || '').trim(),
        alternativeName2: (data.alternativeName2 || '').trim(),
        entityType: data.entityType,
        status: 'pending',
      })
      .returning();

    await db.insert(notifications).values({
      userId,
      title: 'Name Reservation Submitted',
      message: `Proposed name "${created.proposedName}" (${created.referenceCode}) has been queued for registrar verification.`,
    });

    return { conflict: false, reservation: created };
  } catch (error) {
    console.error('createNameReservation failed:', error);
    throw new Error('Unable to create name reservation.', { cause: error });
  }
}

export async function getFeeForEntity(entityType: string): Promise<number> {
  const configs = await db.select().from(systemConfigs);
  const map = new Map(configs.map((c) => [c.configKey, parseInt(c.configValue, 10)]));
  switch (entityType) {
    case 'Sole Proprietorship':
      return map.get('fee_sole_proprietorship') || 950;
    case 'Partnership':
      return map.get('fee_partnership') || 1950;
    case 'Limited Liability Partnership':
      return map.get('fee_llp') || 25000;
    case 'Private Limited Company':
    default:
      return map.get('fee_private_limited') || 10650;
  }
}

export async function getUserApplications(userId: number) {
  try {
    const apps = await db
      .select()
      .from(applications)
      .where(eq(applications.userId, userId))
      .orderBy(desc(applications.updatedAt));
    return apps;
  } catch (error) {
    console.error('getUserApplications failed:', error);
    throw new Error('Failed to load applications.', { cause: error });
  }
}

export async function createApplication(
  userId: number,
  userName: string,
  data: {
    reservationId?: number | null;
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
  }
) {
  try {
    const feeAmountKes = await getFeeForEntity(data.entityType);
    const trackingNumber = `BRS-APP-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const [created] = await db
      .insert(applications)
      .values({
        userId,
        reservationId: data.reservationId || null,
        trackingNumber,
        businessName: data.businessName.trim(),
        entityType: data.entityType,
        businessActivity: data.businessActivity.trim(),
        county: data.county,
        subCounty: data.subCounty || '',
        physicalAddress: data.physicalAddress.trim(),
        postalAddress: data.postalAddress || '',
        email: data.email.trim(),
        phone: data.phone.trim(),
        shareCapitalKes: Number(data.shareCapitalKes) || 100000,
        feeAmountKes,
        paymentStatus: 'paid',
        status: 'draft',
      })
      .returning();

    if (data.reservationId) {
      await db
        .update(nameReservations)
        .set({ status: 'used' })
        .where(and(eq(nameReservations.id, data.reservationId), eq(nameReservations.userId, userId)));
    }

    await db.insert(applicationTimeline).values({
      applicationId: created.id,
      actorUserId: userId,
      actorName: userName,
      actorRole: 'applicant',
      eventType: 'created',
      title: 'Application Draft Created',
      description: `Draft started for ${created.businessName} (${created.entityType}).`,
    });

    return created;
  } catch (error) {
    console.error('createApplication failed:', error);
    throw new Error('Unable to create application.', { cause: error });
  }
}

export async function getApplicationDetails(applicationId: number) {
  try {
    const [app] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!app) return null;

    const [applicant] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        nationalId: users.nationalId,
        kraPin: users.kraPin,
        phone: users.phone,
        county: users.county,
      })
      .from(users)
      .where(eq(users.id, app.userId))
      .limit(1);

    const directors = await db
      .select()
      .from(directorsShareholders)
      .where(eq(directorsShareholders.applicationId, applicationId));

    const docs = await db
      .select({
        id: documents.id,
        applicationId: documents.applicationId,
        docType: documents.docType,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        fileSizeBytes: documents.fileSizeBytes,
        validationStatus: documents.validationStatus,
        validationNotes: documents.validationNotes,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .where(eq(documents.applicationId, applicationId));

    const timeline = await db
      .select()
      .from(applicationTimeline)
      .where(eq(applicationTimeline.applicationId, applicationId))
      .orderBy(desc(applicationTimeline.createdAt));

    return {
      application: app,
      applicant: applicant || null,
      directors,
      documents: docs,
      timeline,
    };
  } catch (error) {
    console.error('getApplicationDetails failed:', error);
    throw new Error('Unable to load application details.', { cause: error });
  }
}

export async function updateApplicationDraft(
  applicationId: number,
  data: Partial<{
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
  }>
) {
  try {
    const [updated] = await db
      .update(applications)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(applications.id, applicationId))
      .returning();
    return updated;
  } catch (error) {
    console.error('updateApplicationDraft failed:', error);
    throw new Error('Unable to update application.', { cause: error });
  }
}

export async function addDirectorShareholder(
  applicationId: number,
  data: {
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
) {
  try {
    const [created] = await db
      .insert(directorsShareholders)
      .values({
        applicationId,
        fullName: data.fullName.trim(),
        roleType: data.roleType,
        idType: data.idType || 'National ID',
        idNumber: data.idNumber.trim(),
        kraPin: data.kraPin.trim().toUpperCase(),
        nationality: data.nationality || 'Kenyan',
        sharesCount: Number(data.sharesCount) || 0,
        sharePercentage: Number(data.sharePercentage) || 0,
        email: data.email.trim(),
        phone: data.phone.trim(),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('addDirectorShareholder failed:', error);
    throw new Error('Unable to add director or shareholder.', { cause: error });
  }
}

export async function removeDirectorShareholder(applicationId: number, directorId: number) {
  try {
    await db
      .delete(directorsShareholders)
      .where(
        and(
          eq(directorsShareholders.id, directorId),
          eq(directorsShareholders.applicationId, applicationId)
        )
      );
  } catch (error) {
    console.error('removeDirectorShareholder failed:', error);
    throw new Error('Unable to remove director or shareholder.', { cause: error });
  }
}

export async function saveUploadedDocument(data: {
  applicationId: number;
  uploadedByUserId: number;
  docType: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileDataBase64: string;
  validationNotes: string;
}) {
  try {
    const [created] = await db
      .insert(documents)
      .values({
        applicationId: data.applicationId,
        uploadedByUserId: data.uploadedByUserId,
        docType: data.docType,
        fileName: data.fileName,
        mimeType: data.mimeType,
        fileSizeBytes: data.fileSizeBytes,
        fileDataBase64: data.fileDataBase64,
        validationStatus: 'auto_validated',
        validationNotes: data.validationNotes,
      })
      .returning({
        id: documents.id,
        applicationId: documents.applicationId,
        docType: documents.docType,
        fileName: documents.fileName,
        mimeType: documents.mimeType,
        fileSizeBytes: documents.fileSizeBytes,
        validationStatus: documents.validationStatus,
        validationNotes: documents.validationNotes,
        createdAt: documents.createdAt,
      });
    return created;
  } catch (error) {
    console.error('saveUploadedDocument failed:', error);
    throw new Error('Unable to store uploaded document.', { cause: error });
  }
}

export async function getDocumentById(docId: number) {
  try {
    const [doc] = await db.select().from(documents).where(eq(documents.id, docId)).limit(1);
    return doc || null;
  } catch (error) {
    console.error('getDocumentById failed:', error);
    throw new Error('Unable to fetch document.', { cause: error });
  }
}

export async function submitApplication(applicationId: number, actor: UserRecord) {
  try {
    const [updated] = await db
      .update(applications)
      .set({
        status: 'submitted',
        submittedAt: new Date(),
        updatedAt: new Date(),
        officerRemarks: '',
      })
      .where(eq(applications.id, applicationId))
      .returning();

    await db.insert(applicationTimeline).values({
      applicationId,
      actorUserId: actor.id,
      actorName: actor.fullName || actor.email,
      actorRole: 'applicant',
      eventType: 'submitted',
      title: 'Application Submitted to Registry',
      description: `Submitted for statutory officer review. Tracking No: ${updated.trackingNumber}.`,
    });

    await db.insert(notifications).values({
      userId: updated.userId,
      applicationId,
      title: 'Application Submitted',
      message: `Your application for ${updated.businessName} (${updated.trackingNumber}) has been received by BizRegister Kenya.`,
    });

    return updated;
  } catch (error) {
    console.error('submitApplication failed:', error);
    throw new Error('Unable to submit application.', { cause: error });
  }
}

export async function getUserNotifications(userId: number) {
  try {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
  } catch (error) {
    console.error('getUserNotifications failed:', error);
    throw new Error('Unable to load notifications.', { cause: error });
  }
}

export async function markNotificationRead(notificationId: number, userId: number) {
  try {
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning();
    return updated;
  } catch (error) {
    console.error('markNotificationRead failed:', error);
    throw new Error('Unable to update notification.', { cause: error });
  }
}

// Officer Module
export async function getOfficerQueue() {
  try {
    await ensureSeedData();
    const allApps = await db
      .select({
        id: applications.id,
        trackingNumber: applications.trackingNumber,
        businessName: applications.businessName,
        entityType: applications.entityType,
        county: applications.county,
        feeAmountKes: applications.feeAmountKes,
        status: applications.status,
        certificateNumber: applications.certificateNumber,
        submittedAt: applications.submittedAt,
        updatedAt: applications.updatedAt,
        applicantName: users.fullName,
        applicantEmail: users.email,
      })
      .from(applications)
      .innerJoin(users, eq(applications.userId, users.id))
      .orderBy(desc(applications.updatedAt));

    const allReservations = await db
      .select({
        id: nameReservations.id,
        referenceCode: nameReservations.referenceCode,
        proposedName: nameReservations.proposedName,
        alternativeName1: nameReservations.alternativeName1,
        alternativeName2: nameReservations.alternativeName2,
        entityType: nameReservations.entityType,
        status: nameReservations.status,
        reviewerNotes: nameReservations.reviewerNotes,
        createdAt: nameReservations.createdAt,
        applicantName: users.fullName,
        applicantEmail: users.email,
      })
      .from(nameReservations)
      .innerJoin(users, eq(nameReservations.userId, users.id))
      .orderBy(desc(nameReservations.createdAt));

    return {
      applications: allApps,
      reservations: allReservations,
    };
  } catch (error) {
    console.error('getOfficerQueue failed:', error);
    throw new Error('Unable to load officer review queue.', { cause: error });
  }
}

export async function decideNameReservation(
  reservationId: number,
  officer: UserRecord,
  decision: 'reserved' | 'rejected',
  notes: string
) {
  try {
    const expiresAt =
      decision === 'reserved' ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null;

    const [updated] = await db
      .update(nameReservations)
      .set({
        status: decision,
        reviewerNotes: notes.trim(),
        reviewedBy: officer.id,
        expiresAt,
      })
      .where(eq(nameReservations.id, reservationId))
      .returning();

    if (updated) {
      await db.insert(notifications).values({
        userId: updated.userId,
        title: decision === 'reserved' ? 'Business Name Approved' : 'Business Name Rejected',
        message:
          decision === 'reserved'
            ? `"${updated.proposedName}" (${updated.referenceCode}) is reserved for 30 days. You may proceed to registration.`
            : `"${updated.proposedName}" (${updated.referenceCode}) was not approved: ${notes}`,
      });
    }
    return updated;
  } catch (error) {
    console.error('decideNameReservation failed:', error);
    throw new Error('Unable to process name reservation decision.', { cause: error });
  }
}

export async function verifyDocumentByOfficer(
  docId: number,
  officer: UserRecord,
  status: 'verified' | 'rejected',
  notes: string
) {
  try {
    const [updated] = await db
      .update(documents)
      .set({
        validationStatus: status,
        validationNotes: notes.trim(),
        verifiedBy: officer.id,
      })
      .where(eq(documents.id, docId))
      .returning({
        id: documents.id,
        applicationId: documents.applicationId,
        validationStatus: documents.validationStatus,
        validationNotes: documents.validationNotes,
      });
    return updated;
  } catch (error) {
    console.error('verifyDocumentByOfficer failed:', error);
    throw new Error('Unable to verify document.', { cause: error });
  }
}

export async function performOfficerApplicationAction(
  applicationId: number,
  officer: UserRecord,
  action: 'under_review' | 'correction_requested' | 'approved' | 'rejected',
  remarks: string
) {
  try {
    const [existing] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!existing) return null;

    let certificateNumber = existing.certificateNumber || '';
    if (action === 'approved' && !certificateNumber) {
      const prefix =
        existing.entityType === 'Sole Proprietorship'
          ? 'BN'
          : existing.entityType === 'Limited Liability Partnership'
          ? 'LLP'
          : existing.entityType === 'Partnership'
          ? 'PRT'
          : 'PVT';
      certificateNumber = `${prefix}-2026-${Math.floor(100000 + Math.random() * 899999)}`;
    }

    const [updated] = await db
      .update(applications)
      .set({
        status: action,
        assignedOfficerId: officer.id,
        officerRemarks: remarks.trim(),
        certificateNumber,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(applications.id, applicationId))
      .returning();

    const titleMap: Record<string, string> = {
      under_review: 'Assigned for Officer Review',
      correction_requested: 'Corrections Requested by Registrar',
      approved: `Approved — Certificate ${certificateNumber}`,
      rejected: 'Application Declined',
    };

    await db.insert(applicationTimeline).values({
      applicationId,
      actorUserId: officer.id,
      actorName: officer.fullName || officer.email,
      actorRole: 'officer',
      eventType: action,
      title: titleMap[action],
      description: remarks.trim() || `Status updated to ${action}.`,
    });

    await db.insert(notifications).values({
      userId: updated.userId,
      applicationId,
      title: titleMap[action],
      message: `${updated.businessName} (${updated.trackingNumber}): ${remarks.trim() || titleMap[action]}`,
    });

    return updated;
  } catch (error) {
    console.error('performOfficerApplicationAction failed:', error);
    throw new Error('Unable to update application status.', { cause: error });
  }
}

// Admin Module
export async function getAdminOverview() {
  try {
    await ensureSeedData();
    const allApps = await db.select().from(applications);
    const allUsers = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        county: users.county,
        phone: users.phone,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    const configs = await db.select().from(systemConfigs).orderBy(systemConfigs.configKey);

    const statusBreakdown: Record<string, number> = {};
    const entityBreakdown: Record<string, number> = {};
    const countyBreakdown: Record<string, number> = {};
    let totalRevenueKes = 0;

    for (const app of allApps) {
      statusBreakdown[app.status] = (statusBreakdown[app.status] || 0) + 1;
      entityBreakdown[app.entityType] = (entityBreakdown[app.entityType] || 0) + 1;
      countyBreakdown[app.county] = (countyBreakdown[app.county] || 0) + 1;
      if (app.status !== 'draft') {
        totalRevenueKes += app.feeAmountKes;
      }
    }

    return {
      totals: {
        users: allUsers.length,
        officers: allUsers.filter((u) => u.role === 'officer').length,
        applications: allApps.length,
        approved: statusBreakdown.approved || 0,
        totalRevenueKes,
      },
      statusBreakdown,
      entityBreakdown,
      countyBreakdown,
      users: allUsers,
      configs,
      applicationsForReport: allApps.map((a) => ({
        trackingNumber: a.trackingNumber,
        businessName: a.businessName,
        entityType: a.entityType,
        county: a.county,
        feeAmountKes: a.feeAmountKes,
        status: a.status,
        certificateNumber: a.certificateNumber || '',
        createdAt: a.createdAt,
      })),
    };
  } catch (error) {
    console.error('getAdminOverview failed:', error);
    throw new Error('Unable to load administrator overview.', { cause: error });
  }
}

export async function updateUserRole(targetUserId: number, role: 'applicant' | 'officer' | 'admin') {
  try {
    const [updated] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
      });
    return updated;
  } catch (error) {
    console.error('updateUserRole failed:', error);
    throw new Error('Unable to update user role.', { cause: error });
  }
}

export async function updateSystemConfig(
  configKey: string,
  configValue: string,
  adminUserId: number
) {
  try {
    const [updated] = await db
      .update(systemConfigs)
      .set({
        configValue: configValue.trim(),
        updatedBy: adminUserId,
        updatedAt: new Date(),
      })
      .where(eq(systemConfigs.configKey, configKey))
      .returning();
    return updated;
  } catch (error) {
    console.error('updateSystemConfig failed:', error);
    throw new Error('Unable to update system configuration.', { cause: error });
  }
}

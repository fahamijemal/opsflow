import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import { createFileStorage } from '../src/foundation/files/storage/create-file-storage';

const prisma = new PrismaClient();

const PASSWORD = 'devpassword';

const USERS = {
  admin: {
    email: 'admin@dev.local',
    displayName: 'Dev Admin',
    role: 'admin',
    department: 'Operations',
    phone: '+251911000001',
    isPlatformAdmin: true,
  },
  manager: {
    email: 'manager@dev.local',
    displayName: 'Sara Manager',
    role: 'manager',
    department: 'Property',
    phone: '+251911000002',
    isPlatformAdmin: false,
  },
  staff: {
    email: 'staff@dev.local',
    displayName: 'Yonas Staff',
    role: 'staff',
    department: 'Maintenance',
    phone: '+251911000003',
    isPlatformAdmin: false,
  },
  inactive: {
    email: 'inactive@dev.local',
    displayName: 'Inactive User',
    role: 'staff',
    department: 'Support',
    phone: null as string | null,
    isPlatformAdmin: false,
  },
  client: {
    email: 'client@dev.local',
    displayName: 'Bekele Client',
    role: 'client',
    department: 'Golden Beans Trading',
    phone: '+251911000004',
    isPlatformAdmin: false,
  },
} as const;

function daysAgo(days: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}

function utcDateOnly(daysAgoCount: number): Date {
  const d = daysAgo(daysAgoCount);
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

async function clearOperationalData() {
  // Dependency order — keep users so logins stay stable across re-seeds.
  await prisma.comment.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.executiveNote.deleteMany();
  await prisma.workflowTransition.deleteMany();
  await prisma.requestComment.deleteMany();
  await prisma.serviceRequest.deleteMany();
  await prisma.workflowInstance.deleteMany();
  await prisma.workflowTemplate.deleteMany();
  await prisma.service.deleteMany();
  await prisma.documentVersion.deleteMany();
  await prisma.document.deleteMany();
  await prisma.fileObject.deleteMany();
  await prisma.occupancyRecord.deleteMany();
  await prisma.maintenanceRequest.deleteMany();
  await prisma.contactLog.deleteMany();
  await prisma.client.deleteMany();
  await prisma.property.deleteMany();
  await prisma.auditEvent.deleteMany();
  await prisma.loginActivity.deleteMany();
}

async function upsertUsers(passwordHash: string) {
  const admin = await prisma.user.upsert({
    where: { email: USERS.admin.email },
    update: {
      ...USERS.admin,
      passwordHash,
      status: 'active',
    },
    create: {
      ...USERS.admin,
      passwordHash,
      status: 'active',
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: USERS.manager.email },
    update: {
      ...USERS.manager,
      passwordHash,
      status: 'active',
    },
    create: {
      ...USERS.manager,
      passwordHash,
      status: 'active',
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: USERS.staff.email },
    update: {
      ...USERS.staff,
      passwordHash,
      status: 'active',
    },
    create: {
      ...USERS.staff,
      passwordHash,
      status: 'active',
    },
  });

  const inactive = await prisma.user.upsert({
    where: { email: USERS.inactive.email },
    update: {
      ...USERS.inactive,
      passwordHash,
      status: 'inactive',
    },
    create: {
      ...USERS.inactive,
      passwordHash,
      status: 'inactive',
    },
  });

  return { admin, manager, staff, inactive };
}

async function putSeedFileViaApi(
  apiBase: string,
  token: string,
  input: {
    uploadedByUserId: string;
    originalFilename: string;
    body: string;
    createdAt: Date;
  },
) {
  const form = new FormData();
  form.append(
    'file',
    new Blob([input.body], { type: 'text/plain' }),
    input.originalFilename,
  );
  const res = await fetch(`${apiBase}/api/v1/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const json = (await res.json().catch(() => null)) as {
    data?: { id: string };
    error?: { message?: string };
  } | null;
  if (!res.ok || !json?.data?.id) {
    throw new Error(
      `SEED_API upload failed (${res.status}): ${json?.error?.message ?? res.statusText}`,
    );
  }
  // Align timestamps for analytics-ish demo dates (best-effort).
  return prisma.fileObject.update({
    where: { id: json.data.id },
    data: {
      uploadedByUserId: input.uploadedByUserId,
      createdAt: input.createdAt,
    },
  });
}

async function putSeedFileLocal(
  storage: ReturnType<typeof createFileStorage>,
  input: {
    uploadedByUserId: string;
    originalFilename: string;
    body: string;
    createdAt: Date;
  },
) {
  const id = randomUUID();
  const now = input.createdAt;
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const storageKey = `files/${yyyy}/${mm}/${id}`;
  const buffer = Buffer.from(input.body, 'utf8');
  const contentType = 'text/plain';

  await storage.put({
    key: storageKey,
    body: buffer,
    contentType,
  });

  return prisma.fileObject.create({
    data: {
      id,
      uploadedByUserId: input.uploadedByUserId,
      originalFilename: input.originalFilename,
      contentType,
      sizeBytes: BigInt(buffer.byteLength),
      storageBackend: storage.backend,
      storageKey,
      checksumSha256: createHash('sha256').update(buffer).digest('hex'),
      createdAt: input.createdAt,
    },
  });
}

async function loginSeedApi(
  apiBase: string,
): Promise<string> {
  const res = await fetch(`${apiBase}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: USERS.admin.email,
      password: PASSWORD,
    }),
  });
  const json = (await res.json().catch(() => null)) as {
    data?: { accessToken?: string };
    error?: { message?: string };
  } | null;
  const token = json?.data?.accessToken;
  if (!res.ok || !token) {
    throw new Error(
      `SEED_API login failed (${res.status}): ${json?.error?.message ?? res.statusText}`,
    );
  }
  return token;
}

async function main() {
  const seedApiUrl = process.env.SEED_API_URL?.trim().replace(/\/$/, '');
  const storage = seedApiUrl ? null : createFileStorage();
  console.log(
    seedApiUrl
      ? `File storage: via live API ${seedApiUrl}`
      : `File storage backend: ${storage!.backend}`,
  );

  const passwordHash = await argon2.hash(PASSWORD, {
    type: argon2.argon2id,
  });

  console.log('Clearing operational data…');
  await clearOperationalData();

  console.log('Seeding users…');
  const { admin, manager, staff } = await upsertUsers(passwordHash);

  let seedApiToken: string | null = null;
  if (seedApiUrl) {
    console.log('Logging into SEED_API_URL…');
    seedApiToken = await loginSeedApi(seedApiUrl);
  }

  const putFile = async (input: {
    uploadedByUserId: string;
    originalFilename: string;
    body: string;
    createdAt: Date;
  }) => {
    if (seedApiUrl && seedApiToken) {
      return putSeedFileViaApi(seedApiUrl, seedApiToken, input);
    }
    return putSeedFileLocal(storage!, input);
  };

  // --- Module 1: Properties ---
  console.log('Seeding properties, maintenance, occupancy…');
  const propAvailable = await prisma.property.create({
    data: {
      name: 'Bole Plaza Office A',
      address: 'Bole Road, Addis Ababa',
      type: 'Office',
      size: 320.5,
      status: 'Available',
      createdAt: daysAgo(40),
    },
  });

  const propOccupied = await prisma.property.create({
    data: {
      name: 'Kazanchis Tower Suite 12',
      address: 'Kazanchis, Addis Ababa',
      type: 'Office',
      size: 180,
      status: 'Occupied',
      createdAt: daysAgo(60),
    },
  });

  const propMaintenance = await prisma.property.create({
    data: {
      name: 'CMC Warehouse Bay 3',
      address: 'CMC Industrial Zone',
      type: 'Warehouse',
      size: 950,
      status: 'Under Maintenance',
      statusBeforeMaintenance: 'Available',
      // Overdue flag: > 10 calendar days under maintenance
      updatedAt: daysAgo(18),
      createdAt: daysAgo(90),
    },
  });

  // Force updatedAt for overdue executive flag (Prisma @updatedAt ignores create data on some paths)
  await prisma.$executeRaw`
    UPDATE properties
    SET updated_at = ${daysAgo(18)}
    WHERE id = ${propMaintenance.id}::uuid
  `;

  const propDecommissioned = await prisma.property.create({
    data: {
      name: 'Old HQ Annex',
      address: 'Mexico Square',
      type: 'Mixed',
      size: 400,
      status: 'Decommissioned',
      createdAt: daysAgo(200),
    },
  });

  const propArchived = await prisma.property.create({
    data: {
      name: 'Archived Demo Unit',
      address: 'Lideta',
      type: 'Retail',
      size: 75,
      status: 'Available',
      archivedAt: daysAgo(10),
      createdAt: daysAgo(120),
    },
  });

  await prisma.maintenanceRequest.createMany({
    data: [
      {
        propertyId: propMaintenance.id,
        description: 'Replace damaged roof panels and reseal gutters.',
        status: 'Open',
        priority: 'High',
        assignedTo: staff.id,
        createdAt: daysAgo(16),
      },
      {
        propertyId: propOccupied.id,
        description: 'HVAC filter replacement scheduled.',
        status: 'In Progress',
        priority: 'Medium',
        assignedTo: staff.id,
        createdAt: daysAgo(5),
      },
      {
        propertyId: propAvailable.id,
        description: 'Lobby lighting replaced.',
        status: 'Resolved',
        priority: 'Low',
        assignedTo: staff.id,
        createdAt: daysAgo(30),
        resolvedAt: daysAgo(25),
      },
    ],
  });

  // --- Module 2: Clients ---
  console.log('Seeding clients and contact logs…');
  const clientActive = await prisma.client.create({
    data: {
      name: 'Golden Beans Trading',
      type: 'organization',
      email: 'ops@goldenbeans.et',
      phone: '+251911111111',
      status: 'Active',
      createdAt: daysAgo(50),
    },
  });

  const clientLead = await prisma.client.create({
    data: {
      name: 'Hana Desta',
      type: 'individual',
      email: 'hana.desta@example.com',
      phone: '+251922222222',
      status: 'Lead',
      createdAt: daysAgo(7),
    },
  });

  const clientInactive = await prisma.client.create({
    data: {
      name: 'Nile Logistics PLC',
      type: 'organization',
      email: 'contact@nilelogistics.et',
      phone: '+251933333333',
      status: 'Inactive',
      createdAt: daysAgo(100),
    },
  });

  const clientArchived = await prisma.client.create({
    data: {
      name: 'Archived Prospect Co',
      type: 'organization',
      email: 'archived@prospect.et',
      status: 'Archived',
      createdAt: daysAgo(150),
    },
  });

  // Portal login linked to the active client (Module 8 role `client` + Module 2).
  // Created here because `users.client_id` needs the client row to exist first.
  const clientUser = await prisma.user.upsert({
    where: { email: USERS.client.email },
    update: {
      ...USERS.client,
      passwordHash,
      status: 'active',
      clientId: clientActive.id,
    },
    create: {
      ...USERS.client,
      passwordHash,
      status: 'active',
      clientId: clientActive.id,
    },
  });

  await prisma.contactLog.createMany({
    data: [
      {
        clientId: clientActive.id,
        type: 'meeting',
        notes: 'Quarterly occupancy review — renewing Suite 12.',
        createdBy: manager.id,
        createdAt: daysAgo(12),
      },
      {
        clientId: clientActive.id,
        type: 'email',
        notes: 'Sent renewal quote and floor plan PDF.',
        createdBy: admin.id,
        createdAt: daysAgo(10),
      },
      {
        clientId: clientLead.id,
        type: 'call',
        notes: 'Intro call — interested in Bole Plaza Office A.',
        createdBy: staff.id,
        createdAt: daysAgo(3),
      },
      {
        clientId: clientInactive.id,
        type: 'email',
        notes: 'Follow-up bounced; marked inactive.',
        createdBy: manager.id,
        createdAt: daysAgo(40),
      },
    ],
  });

  await prisma.occupancyRecord.createMany({
    data: [
      {
        propertyId: propOccupied.id,
        clientId: clientActive.id,
        startDate: utcDateOnly(45),
        endDate: null,
        notes: 'Current tenant — 12-month term.',
        createdAt: daysAgo(45),
      },
      {
        propertyId: propAvailable.id,
        clientId: clientInactive.id,
        startDate: utcDateOnly(120),
        endDate: utcDateOnly(60),
        notes: 'Past occupancy ended after lease expiry.',
        createdAt: daysAgo(120),
      },
    ],
  });

  // --- Module 3: Documents ---
  // Prefer SEED_API_URL (uploads into whatever storage the live API uses — local or S3).
  console.log('Seeding documents…');
  const leaseBodyV1 = 'OpsFlow seed — Lease agreement Suite 12 (v1)\n';
  const leaseBodyV2 = 'OpsFlow seed — Lease agreement Suite 12 (v2 renewed)\n';
  const invoiceBody = 'OpsFlow seed — Invoice AUG-2026 for Golden Beans\n';
  const policyBody = 'OpsFlow seed — Maintenance escalation policy\n';

  const fileLease = await putFile({
    uploadedByUserId: manager.id,
    originalFilename: 'lease-suite-12.txt',
    body: leaseBodyV1,
    createdAt: daysAgo(40),
  });

  const fileLeaseV2 = await putFile({
    uploadedByUserId: manager.id,
    originalFilename: 'lease-suite-12-v2.txt',
    body: leaseBodyV2,
    createdAt: daysAgo(12),
  });

  const fileInvoice = await putFile({
    uploadedByUserId: staff.id,
    originalFilename: 'invoice-2026-08.txt',
    body: invoiceBody,
    createdAt: daysAgo(8),
  });

  const filePolicy = await putFile({
    uploadedByUserId: admin.id,
    originalFilename: 'maintenance-policy.txt',
    body: policyBody,
    createdAt: daysAgo(20),
  });

  const docLease = await prisma.document.create({
    data: {
      title: 'Lease — Kazanchis Tower Suite 12',
      category: 'Legal',
      fileObjectId: fileLeaseV2.id,
      version: 2,
      linkedEntityType: 'Property',
      linkedEntityId: propOccupied.id,
      uploadedBy: manager.id,
      createdAt: daysAgo(40),
    },
  });

  await prisma.documentVersion.createMany({
    data: [
      {
        documentId: docLease.id,
        fileObjectId: fileLease.id,
        versionNumber: 1,
        uploadedBy: manager.id,
        createdAt: daysAgo(40),
      },
      {
        documentId: docLease.id,
        fileObjectId: fileLeaseV2.id,
        versionNumber: 2,
        uploadedBy: manager.id,
        createdAt: daysAgo(12),
      },
    ],
  });

  const docInvoice = await prisma.document.create({
    data: {
      title: 'Invoice AUG-2026 — Golden Beans',
      category: 'Finance',
      fileObjectId: fileInvoice.id,
      version: 1,
      linkedEntityType: 'Client',
      linkedEntityId: clientActive.id,
      uploadedBy: staff.id,
      createdAt: daysAgo(8),
    },
  });

  await prisma.documentVersion.create({
    data: {
      documentId: docInvoice.id,
      fileObjectId: fileInvoice.id,
      versionNumber: 1,
      uploadedBy: staff.id,
      createdAt: daysAgo(8),
    },
  });

  const docPolicy = await prisma.document.create({
    data: {
      title: 'Maintenance Escalation Policy',
      category: 'Compliance',
      fileObjectId: filePolicy.id,
      version: 1,
      linkedEntityType: null,
      linkedEntityId: null,
      uploadedBy: admin.id,
      createdAt: daysAgo(20),
    },
  });

  await prisma.documentVersion.create({
    data: {
      documentId: docPolicy.id,
      fileObjectId: filePolicy.id,
      versionNumber: 1,
      uploadedBy: admin.id,
      createdAt: daysAgo(20),
    },
  });

  // --- Module 4: Workflows ---
  console.log('Seeding workflows…');
  const leaseApprovalTemplate = await prisma.workflowTemplate.create({
    data: {
      name: 'Lease Approval',
      stages: [
        {
          key: 'draft',
          name: 'Draft Review',
          assigneeType: 'role',
          assigneeRole: 'staff',
          assigneeUserId: null,
        },
        {
          key: 'manager_review',
          name: 'Manager Review',
          assigneeType: 'role',
          assigneeRole: 'manager',
          assigneeUserId: null,
        },
        {
          key: 'final_signoff',
          name: 'Admin Sign-off',
          assigneeType: 'role',
          assigneeRole: 'admin',
          assigneeUserId: null,
        },
      ],
      createdAt: daysAgo(35),
    },
  });

  const maintenanceTemplate = await prisma.workflowTemplate.create({
    data: {
      name: 'Maintenance Clearance',
      stages: [
        {
          key: 'intake',
          name: 'Intake',
          assigneeType: 'user',
          assigneeRole: null,
          assigneeUserId: staff.id,
        },
        {
          key: 'approve',
          name: 'Manager Approve',
          assigneeType: 'role',
          assigneeRole: 'manager',
          assigneeUserId: null,
        },
      ],
      createdAt: daysAgo(25),
    },
  });

  // workflow-008 — default delivery path for software/IT engagements.
  const softwareDeliveryTemplate = await prisma.workflowTemplate.create({
    data: {
      name: 'Software Delivery',
      stages: [
        { key: 'client_request', name: 'Client Request', assigneeType: 'client', assigneeRole: null, assigneeUserId: null, dueInDays: 2 },
        { key: 'requirements_review', name: 'Requirements Review', assigneeType: 'role', assigneeRole: 'manager', assigneeUserId: null, dueInDays: 3 },
        { key: 'technical_analysis', name: 'Technical Analysis', assigneeType: 'role', assigneeRole: 'staff', assigneeUserId: null, dueInDays: 3 },
        { key: 'estimate_proposal', name: 'Estimate / Proposal', assigneeType: 'role', assigneeRole: 'manager', assigneeUserId: null, dueInDays: 2 },
        { key: 'manager_approval', name: 'Manager Approval', assigneeType: 'role', assigneeRole: 'manager', assigneeUserId: null, dueInDays: 2, commentRequired: true },
        { key: 'client_confirmation', name: 'Client Confirmation', assigneeType: 'client', assigneeRole: null, assigneeUserId: null, dueInDays: 5 },
        { key: 'project_setup', name: 'Project Setup', assigneeType: 'role', assigneeRole: 'staff', assigneeUserId: null, dueInDays: 2 },
        { key: 'development', name: 'Development', assigneeType: 'role', assigneeRole: 'staff', assigneeUserId: null, dueInDays: 20 },
        { key: 'client_review', name: 'Client Review', assigneeType: 'client', assigneeRole: null, assigneeUserId: null, dueInDays: 5, commentRequired: true },
        { key: 'changes_approval', name: 'Changes / Approval', assigneeType: 'role', assigneeRole: 'manager', assigneeUserId: null, dueInDays: 4 },
        { key: 'deployment', name: 'Deployment', assigneeType: 'role', assigneeRole: 'staff', assigneeUserId: null, dueInDays: 3 },
        { key: 'completed', name: 'Completed', assigneeType: 'role', assigneeRole: 'admin', assigneeUserId: null },
      ],
      createdAt: daysAgo(30),
    },
  });

  // Stalled InProgress (> 5 business days) for executive flags
  const stalledInstance = await prisma.workflowInstance.create({
    data: {
      templateId: leaseApprovalTemplate.id,
      linkedEntityType: 'Property',
      linkedEntityId: propOccupied.id,
      currentStage: 'manager_review',
      status: 'InProgress',
      createdAt: daysAgo(20),
      updatedAt: daysAgo(12),
    },
  });

  await prisma.$executeRaw`
    UPDATE workflow_instances
    SET updated_at = ${daysAgo(12)}
    WHERE id = ${stalledInstance.id}::uuid
  `;

  await prisma.workflowTransition.createMany({
    data: [
      {
        workflowInstanceId: stalledInstance.id,
        fromStage: null,
        toStage: 'draft',
        actorId: staff.id,
        comment: null,
        action: 'start',
        createdAt: daysAgo(20),
      },
      {
        workflowInstanceId: stalledInstance.id,
        fromStage: 'draft',
        toStage: 'manager_review',
        actorId: staff.id,
        comment: 'Draft complete — please review terms.',
        action: 'advance',
        createdAt: daysAgo(12),
      },
    ],
  });

  const approvedInstance = await prisma.workflowInstance.create({
    data: {
      templateId: leaseApprovalTemplate.id,
      linkedEntityType: 'Document',
      linkedEntityId: docLease.id,
      currentStage: 'final_signoff',
      status: 'Approved',
      createdAt: daysAgo(28),
      updatedAt: daysAgo(22),
    },
  });

  await prisma.workflowTransition.createMany({
    data: [
      {
        workflowInstanceId: approvedInstance.id,
        fromStage: null,
        toStage: 'draft',
        actorId: staff.id,
        action: 'start',
        createdAt: daysAgo(28),
      },
      {
        workflowInstanceId: approvedInstance.id,
        fromStage: 'draft',
        toStage: 'manager_review',
        actorId: staff.id,
        action: 'advance',
        createdAt: daysAgo(26),
      },
      {
        workflowInstanceId: approvedInstance.id,
        fromStage: 'manager_review',
        toStage: 'final_signoff',
        actorId: manager.id,
        comment: 'Looks good.',
        action: 'advance',
        createdAt: daysAgo(24),
      },
      {
        workflowInstanceId: approvedInstance.id,
        fromStage: 'final_signoff',
        toStage: 'final_signoff',
        actorId: admin.id,
        comment: 'Approved.',
        action: 'advance',
        createdAt: daysAgo(22),
      },
    ],
  });

  const openMaintenanceWf = await prisma.workflowInstance.create({
    data: {
      templateId: maintenanceTemplate.id,
      linkedEntityType: 'Property',
      linkedEntityId: propMaintenance.id,
      currentStage: 'intake',
      status: 'InProgress',
      createdAt: daysAgo(2),
    },
  });

  await prisma.workflowTransition.create({
    data: {
      workflowInstanceId: openMaintenanceWf.id,
      fromStage: null,
      toStage: 'intake',
      actorId: manager.id,
      action: 'start',
      createdAt: daysAgo(2),
    },
  });

  const clientDocWf = await prisma.workflowInstance.create({
    data: {
      templateId: leaseApprovalTemplate.id,
      linkedEntityType: 'Client',
      linkedEntityId: clientLead.id,
      currentStage: 'draft',
      status: 'InProgress',
      createdAt: daysAgo(1),
    },
  });

  await prisma.workflowTransition.create({
    data: {
      workflowInstanceId: clientDocWf.id,
      fromStage: null,
      toStage: 'draft',
      actorId: admin.id,
      action: 'start',
      createdAt: daysAgo(1),
    },
  });

  // --- Module 6: Notifications + comments ---
  console.log('Seeding notifications and comments…');
  await prisma.notification.createMany({
    data: [
      {
        userId: manager.id,
        type: 'workflow_stage_assignment',
        message: 'You are assigned to stage "Manager Review" on a stalled lease workflow.',
        isRead: false,
        linkedEntityType: 'WorkflowInstance',
        linkedEntityId: stalledInstance.id,
        createdAt: daysAgo(12),
      },
      {
        userId: staff.id,
        type: 'workflow_stage_assignment',
        message: 'You are assigned to stage "Intake" on Maintenance Clearance.',
        isRead: false,
        linkedEntityType: 'WorkflowInstance',
        linkedEntityId: openMaintenanceWf.id,
        createdAt: daysAgo(2),
      },
      {
        userId: admin.id,
        type: 'workflow_stage_assignment',
        message: 'You are assigned to stage "Draft Review" for lead Hana Desta.',
        isRead: true,
        linkedEntityType: 'WorkflowInstance',
        linkedEntityId: clientDocWf.id,
        createdAt: daysAgo(1),
      },
    ],
  });

  await prisma.comment.createMany({
    data: [
      {
        linkedEntityType: 'Property',
        linkedEntityId: propOccupied.id,
        authorId: manager.id,
        body: 'Tenant requested access cards for two new employees.',
        createdAt: daysAgo(6),
      },
      {
        linkedEntityType: 'Property',
        linkedEntityId: propMaintenance.id,
        authorId: staff.id,
        body: 'Parts ordered — ETA next week.',
        createdAt: daysAgo(14),
      },
      {
        linkedEntityType: 'Client',
        linkedEntityId: clientLead.id,
        authorId: staff.id,
        body: 'Lead prefers morning site visits.',
        createdAt: daysAgo(2),
      },
      {
        linkedEntityType: 'Document',
        linkedEntityId: docLease.id,
        authorId: admin.id,
        body: 'v2 renews term through next year.',
        createdAt: daysAgo(11),
      },
      {
        linkedEntityType: 'WorkflowInstance',
        linkedEntityId: stalledInstance.id,
        authorId: staff.id,
        body: 'Waiting on manager sign-off for clause 4.2.',
        createdAt: daysAgo(11),
      },
    ],
  });

  // --- Module 7: Executive notes ---
  console.log('Seeding executive notes…');
  await prisma.executiveNote.createMany({
    data: [
      {
        linkedEntityType: 'Property',
        linkedEntityId: propMaintenance.id,
        authorId: admin.id,
        note: 'Escalate roof repair — blocking warehouse intake.',
        createdAt: daysAgo(15),
      },
      {
        linkedEntityType: 'WorkflowInstance',
        linkedEntityId: stalledInstance.id,
        authorId: admin.id,
        note: 'Stalled at manager review — ping Sara before Friday.',
        createdAt: daysAgo(4),
      },
      {
        linkedEntityType: 'Client',
        linkedEntityId: clientActive.id,
        authorId: manager.id,
        note: 'Strategic account — prioritize renewal package.',
        createdAt: daysAgo(9),
      },
    ],
  });

  // --- Module 8 / shared: audit + login activity ---
  console.log('Seeding audit and login activity…');
  await prisma.loginActivity.createMany({
    data: [
      {
        userId: admin.id,
        success: true,
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(0),
      },
      {
        userId: manager.id,
        success: true,
        ipAddress: '10.0.0.12',
        createdAt: daysAgo(1),
      },
      {
        userId: staff.id,
        success: false,
        ipAddress: '10.0.0.44',
        createdAt: daysAgo(2),
      },
      {
        userId: staff.id,
        success: true,
        ipAddress: '10.0.0.44',
        createdAt: daysAgo(2),
      },
    ],
  });

  await prisma.auditEvent.createMany({
    data: [
      {
        actorUserId: admin.id,
        action: 'user.seed',
        resourceType: 'User',
        resourceId: admin.id,
        metadata: { source: 'prisma-seed' },
        createdAt: daysAgo(0),
      },
      {
        actorUserId: manager.id,
        action: 'property.create',
        resourceType: 'Property',
        resourceId: propOccupied.id,
        metadata: { name: propOccupied.name },
        createdAt: daysAgo(60),
      },
      {
        actorUserId: staff.id,
        action: 'document.upload',
        resourceType: 'Document',
        resourceId: docInvoice.id,
        metadata: { category: 'invoice' },
        createdAt: daysAgo(8),
      },
    ],
  });

  // --- Module 9 — Service Catalog seeding ---
  const SERVICE_SEED_DATA = [
    { name: 'Website Development', description: 'Custom website design and development tailored to your business.', category: 'Software Development', status: 'Published' },
    { name: 'Mobile App Development', description: 'Native and cross-platform mobile applications for iOS and Android.', category: 'Software Development', status: 'Published' },
    { name: 'Custom Software Development', description: 'Bespoke software solutions engineered to your exact specifications.', category: 'Software Development', status: 'Published', defaultWorkflowTemplateId: softwareDeliveryTemplate.id },
    { name: 'Cloud & DevOps', description: 'Cloud infrastructure setup, CI/CD pipelines, and DevOps automation.', category: 'Cloud & DevOps', status: 'Published' },
    { name: 'AI Solutions', description: 'Machine learning models, data pipelines, and AI-powered automation.', category: 'AI Solutions', status: 'Published' },
    { name: 'Cybersecurity', description: 'Security audits, penetration testing, and compliance consulting.', category: 'Cybersecurity', status: 'Published' },
    { name: 'IT Consulting', description: 'Strategic technology guidance and digital transformation advisory.', category: 'IT Consulting', status: 'Published' },
  ];

  const seededServices: { id: string; name: string }[] = [];
  for (const s of SERVICE_SEED_DATA) {
    const created = await prisma.service.create({ data: s });
    seededServices.push({ id: created.id, name: created.name });
  }

  // Sample service requests for the active client portal user
  const clientPortalUser = clientUser;
  if (clientPortalUser && seededServices[0] && seededServices[2] && seededServices[4]) {
    await prisma.serviceRequest.create({
      data: {
        clientId: clientActive.id,
        serviceId: seededServices[0].id,
        title: 'Company Website Redesign',
        description: 'Full redesign of our corporate website with modern UI.',
        status: 'InReview',
        createdByUserId: clientPortalUser.id,
        createdAt: daysAgo(9),
      },
    });

    await prisma.serviceRequest.create({
      data: {
        clientId: clientActive.id,
        serviceId: seededServices[4].id,
        title: 'AI Chatbot for Customer Support',
        description: 'Build an AI-powered chatbot integrated into our support system.',
        budgetNote: '~$15k',
        expectedTimelineNote: '3 months',
        status: 'Submitted',
        createdByUserId: clientPortalUser.id,
        createdAt: daysAgo(4),
      },
    });

    // Delivery request with an active Software Delivery workflow (progress + SLA demo)
    const deliveryRequest = await prisma.serviceRequest.create({
      data: {
        clientId: clientActive.id,
        serviceId: seededServices[2].id,
        title: 'Internal CRM Platform',
        description: 'Custom CRM to replace spreadsheets across sales and support.',
        budgetNote: '~$40k',
        expectedTimelineNote: '5 months',
        status: 'InDelivery',
        assignedStaffUserId: staff.id,
        createdByUserId: clientPortalUser.id,
        createdAt: daysAgo(40),
      },
    });

    const deliveryInstance = await prisma.workflowInstance.create({
      data: {
        templateId: softwareDeliveryTemplate.id,
        linkedEntityType: 'ServiceRequest',
        linkedEntityId: deliveryRequest.id,
        currentStage: 'development',
        status: 'InProgress',
        stageEnteredAt: daysAgo(25),
        createdAt: daysAgo(40),
      },
    });

    await prisma.workflowTransition.createMany({
      data: [
        { workflowInstanceId: deliveryInstance.id, fromStage: null, toStage: 'client_request', actorId: clientPortalUser.id, action: 'start', comment: null, createdAt: daysAgo(40) },
        { workflowInstanceId: deliveryInstance.id, fromStage: 'client_request', toStage: 'requirements_review', actorId: clientPortalUser.id, action: 'advance', comment: 'Ready for review.', createdAt: daysAgo(38) },
        { workflowInstanceId: deliveryInstance.id, fromStage: 'requirements_review', toStage: 'technical_analysis', actorId: manager.id, action: 'advance', comment: 'Scope agreed with client.', createdAt: daysAgo(34) },
        { workflowInstanceId: deliveryInstance.id, fromStage: 'technical_analysis', toStage: 'estimate_proposal', actorId: staff.id, action: 'advance', comment: null, createdAt: daysAgo(30) },
        { workflowInstanceId: deliveryInstance.id, fromStage: 'estimate_proposal', toStage: 'manager_approval', actorId: manager.id, action: 'advance', comment: 'Proposal drafted (checkpoint only).', createdAt: daysAgo(28) },
        { workflowInstanceId: deliveryInstance.id, fromStage: 'manager_approval', toStage: 'development', actorId: manager.id, action: 'advance', comment: 'Approved to build.', createdAt: daysAgo(25) },
      ],
    });

    await prisma.serviceRequest.update({
      where: { id: deliveryRequest.id },
      data: { workflowInstanceId: deliveryInstance.id },
    });

    await prisma.requestComment.createMany({
      data: [
        { serviceRequestId: deliveryRequest.id, authorUserId: clientPortalUser.id, body: 'Excited to get started — let us know if you need anything else from our side.', createdAt: daysAgo(39) },
        { serviceRequestId: deliveryRequest.id, authorUserId: staff.id, body: 'Thanks! We have everything we need for the first build milestone.', createdAt: daysAgo(24) },
      ],
    });
  }

  console.log(`
Seed complete — demo logins (password: ${PASSWORD}):
  admin@dev.local   (admin)
  manager@dev.local (manager)
  staff@dev.local   (staff)
  client@dev.local  (client portal — linked to ${clientActive.name})
  inactive@dev.local (inactive — login should fail)

Coverage:
  properties 5 (incl. archived + overdue maintenance)
  clients 4 · documents 3 (with versions)
  workflow templates 3 · instances 5 (incl. stalled for executive flags + Software Delivery)
  services 7 (all Published) · service requests 3 (demo, 1 in delivery)
  notifications · comments · executive notes
  maintenance · occupancy · contact logs · audit · login activity

Sample entities:
  Occupied: ${propOccupied.name}
  Under Maintenance: ${propMaintenance.name}
  Decommissioned: ${propDecommissioned.name}
  Archived property: ${propArchived.name}
  Active client: ${clientActive.name}
  Lead: ${clientLead.name}
  Archived client: ${clientArchived.name}
`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

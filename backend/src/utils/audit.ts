import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export interface AuditInput {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  previousValue?: unknown;
  newValue?: unknown;
}

export async function recordAudit(
  input: AuditInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;
  await client.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      previousValue:
        input.previousValue !== undefined
          ? (JSON.parse(JSON.stringify(input.previousValue)) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      newValue:
        input.newValue !== undefined
          ? (JSON.parse(JSON.stringify(input.newValue)) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
    },
  });
}

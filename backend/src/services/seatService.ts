import { Prisma, ProjectOpening } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';

/**
 * Find the Project Directory entry for an assignment. Falls back to the project
 * name only when exactly one entry has that name, so roles are never mixed up.
 */
export async function resolveOpening(
  tx: Prisma.TransactionClient,
  projectOpeningId: string | null | undefined,
  projectName: string
): Promise<ProjectOpening | null> {
  if (projectOpeningId) {
    const opening = await tx.projectOpening.findUnique({ where: { id: projectOpeningId } });
    if (!opening) throw new AppError(404, 'Project not found in the Project Directory');
    return opening;
  }
  const matches = await tx.projectOpening.findMany({ where: { projectName }, take: 2 });
  return matches.length === 1 ? matches[0] : null;
}

/** Take one seat atomically; the project becomes FILLED when the last seat goes. */
export async function takeSeat(tx: Prisma.TransactionClient, opening: ProjectOpening) {
  const taken = await tx.projectOpening.updateMany({
    where: { id: opening.id, status: 'OPEN', availableSeats: { gt: 0 } },
    data: { availableSeats: { decrement: 1 } },
  });
  if (taken.count === 0) {
    throw new AppError(
      400,
      `No seats left in ${opening.projectName} (${opening.roleTitle}). Add seats in the Project Directory first.`
    );
  }
  await tx.projectOpening.updateMany({
    where: { id: opening.id, availableSeats: 0 },
    data: { status: 'FILLED' },
  });
}

/** Give a seat back on release; a project that was full becomes OPEN again. */
export async function returnSeat(tx: Prisma.TransactionClient, projectOpeningId: string) {
  const reopened = await tx.projectOpening.updateMany({
    where: { id: projectOpeningId, availableSeats: 0 },
    data: { availableSeats: { increment: 1 }, status: 'OPEN' },
  });
  if (reopened.count === 0) {
    await tx.projectOpening.updateMany({
      where: { id: projectOpeningId },
      data: { availableSeats: { increment: 1 } },
    });
  }
}

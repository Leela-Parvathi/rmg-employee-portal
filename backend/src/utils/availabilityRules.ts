import { AvailabilityStatus } from '@prisma/client';

/**
 * Derive availability status from whether the employee has an active project allocation:
 * - No active allocation => AVAILABLE
 * - Has active allocation => ALLOCATED
 */
export function deriveStatusFromAllocation(hasActiveAllocation: boolean): AvailabilityStatus {
  return hasActiveAllocation ? AvailabilityStatus.ALLOCATED : AvailabilityStatus.AVAILABLE;
}

/**
 * Precedence rules for the 3 statuses (AVAILABLE, ALLOCATED, IN_INTERVIEW):
 * - IN_INTERVIEW is explicitly RMG-managed; stays IN_INTERVIEW until RMG clears it.
 * - Otherwise derived from whether the employee has an active allocation.
 */
export function resolveEffectiveAvailabilityStatus(
  currentStatus: AvailabilityStatus | undefined,
  hasActiveAllocation: boolean
): AvailabilityStatus {
  if (currentStatus === AvailabilityStatus.IN_INTERVIEW) {
    return currentStatus;
  }
  return deriveStatusFromAllocation(hasActiveAllocation);
}

/**
 * When RMG clears IN_INTERVIEW, restore based on active allocations.
 */
export function resolveStatusAfterInterview(
  hasActiveAllocation: boolean
): AvailabilityStatus {
  return deriveStatusFromAllocation(hasActiveAllocation);
}

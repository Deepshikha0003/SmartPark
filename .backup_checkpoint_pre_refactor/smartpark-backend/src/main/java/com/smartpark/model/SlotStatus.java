package com.smartpark.model;

/**
 * A slot is AVAILABLE when isBooked == false AND isBlocked == false,
 * mirroring the original Java console application's rule exactly.
 */
public enum SlotStatus {
    AVAILABLE,
    BOOKED,
    MAINTENANCE
}

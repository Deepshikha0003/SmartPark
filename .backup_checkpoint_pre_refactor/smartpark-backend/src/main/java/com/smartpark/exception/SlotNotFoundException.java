package com.smartpark.exception;

public class SlotNotFoundException extends RuntimeException {
    public SlotNotFoundException(String slotId) {
        super("Invalid slot ID: " + slotId + " does not exist.");
    }
}

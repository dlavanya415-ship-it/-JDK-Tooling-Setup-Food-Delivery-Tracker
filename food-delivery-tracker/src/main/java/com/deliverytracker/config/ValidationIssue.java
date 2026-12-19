package com.deliverytracker.config;

import java.util.Objects;

public record ValidationIssue(Severity severity, String field, String message) {

    public enum Severity {
        WARNING,
        ERROR
    }

    public ValidationIssue {
        severity = Objects.requireNonNullElse(severity, Severity.WARNING);
        field = Objects.requireNonNullElse(field, "general");
        message = Objects.requireNonNullElse(message, "Validation issue detected");
    }

    @Override
    public String toString() {
        return "[" + severity + "] " + field + ": " + message;
    }
}

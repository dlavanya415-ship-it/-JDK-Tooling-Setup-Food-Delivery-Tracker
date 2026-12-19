package com.deliverytracker.service;

public record FilterCriteria(String query, String statusRaw, String zoneRaw) {

    public static FilterCriteria empty() {
        return new FilterCriteria("", "ALL", "ALL");
    }

    public String safeQuery() {
        return query == null ? "" : query.trim();
    }

    public String safeStatus() {
        return (statusRaw == null || statusRaw.isBlank()) ? "ALL" : statusRaw.trim();
    }

    public String safeZone() {
        return (zoneRaw == null || zoneRaw.isBlank()) ? "ALL" : zoneRaw.trim();
    }
}

package com.snapfind.admin;

import com.snapfind.admin.dto.DashboardDtos;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/admin/events/{eventId}/dashboard")
@RequiredArgsConstructor
@Tag(name = "Admin Dashboard", description = "Phase 11 — photo management, analytics, and notification history in one view")
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping
    @Operation(summary = "Aggregated dashboard: photo processing status, analytics totals, recent notifications")
    public DashboardDtos.EventDashboardResponse getDashboard(@PathVariable UUID eventId) {
        return dashboardService.getDashboard(eventId);
    }
}

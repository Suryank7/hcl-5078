package com.example.inventory.notification.controller;

import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.commons.security.CurrentUser;
import com.example.inventory.notification.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @Operation(summary = "List notifications for the current user plus system alerts")
    public PageResponse<NotificationService.NotificationView> list(@RequestParam(required = false) String status,
                                                                   @RequestParam(defaultValue = "all") String scope,
                                                                   @RequestParam(defaultValue = "0") int page,
                                                                   @RequestParam(defaultValue = "20") int size) {
        boolean all = "all".equalsIgnoreCase(scope) && CurrentUser.require().roles().contains("ADMIN");
        return notificationService.list(CurrentUser.userId(), all,
                (status == null || status.isBlank()) ? null : status.toUpperCase(),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/unread-count")
    @Operation(summary = "Count unread notifications for the badge")
    public Map<String, Long> unreadCount() {
        return Map.of("unread", notificationService.unreadCount(CurrentUser.userId()));
    }

    @PatchMapping("/{notificationId}/read")
    @Operation(summary = "Mark a notification as read")
    public NotificationService.NotificationView markRead(@PathVariable String notificationId) {
        boolean admin = CurrentUser.require().roles().contains("ADMIN");
        return notificationService.markRead(notificationId, CurrentUser.userId(), admin);
    }
}

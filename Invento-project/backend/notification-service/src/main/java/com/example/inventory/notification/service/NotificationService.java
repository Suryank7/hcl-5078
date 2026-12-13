package com.example.inventory.notification.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import com.example.inventory.notification.entity.DeliveryAttempt;
import com.example.inventory.notification.entity.Notification;
import com.example.inventory.notification.repository.DeliveryAttemptRepository;
import com.example.inventory.notification.repository.NotificationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final DeliveryAttemptRepository deliveryAttemptRepository;

    public NotificationService(NotificationRepository notificationRepository,
                               DeliveryAttemptRepository deliveryAttemptRepository) {
        this.notificationRepository = notificationRepository;
        this.deliveryAttemptRepository = deliveryAttemptRepository;
    }

    public record NotificationView(String id, String recipientUserId, String eventType, String channel,
                                   String subject, String message, String status, String referenceId,
                                   Instant createdAt) {
    }

    /**
     * Stores an in-app notification and records a delivery attempt. Duplicate events are
     * ignored through the unique source_event_id, so a replayed Kafka message cannot create
     * a second notification.
     */
    @Transactional
    public boolean createFromEvent(String sourceEventId, String recipientUserId, String eventType,
                                   String subject, String message, String referenceId) {
        if (notificationRepository.existsBySourceEventId(sourceEventId)) {
            return false;
        }
        Notification notification = new Notification();
        notification.setSourceEventId(sourceEventId);
        notification.setRecipientUserId(recipientUserId == null || recipientUserId.isBlank()
                ? "SYSTEM" : recipientUserId);
        notification.setEventType(eventType);
        notification.setSubject(subject);
        notification.setMessage(message);
        notification.setReferenceId(referenceId);
        notification.setChannel("IN_APP");
        notification.setStatus("UNREAD");
        notification.setCreatedAt(Instant.now());
        Notification saved = notificationRepository.save(notification);

        // In-app delivery is synchronous. Email delivery is not configured in this release;
        // the delivery attempt row records the channel outcome for audit.
        DeliveryAttempt attempt = new DeliveryAttempt();
        attempt.setNotification(saved);
        attempt.setAttemptNo(1);
        attempt.setStatus("DELIVERED");
        attempt.setProviderReference("in-app");
        attempt.setAttemptedAt(Instant.now());
        deliveryAttemptRepository.save(attempt);
        return true;
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationView> list(String recipient, boolean all, String status, Pageable pageable) {
        Page<Notification> page = notificationRepository.search(recipient, status, all, pageable);
        List<NotificationView> content = page.getContent().stream()
                .map(this::toView)
                .toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public long unreadCount(String recipient) {
        return notificationRepository.countByRecipientUserIdOrRecipientUserIdAndStatus(recipient, "SYSTEM", "UNREAD");
    }

    @Transactional
    public NotificationView markRead(String notificationId, String recipient, boolean canSeeAll) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Notification not found."));
        boolean allowed = canSeeAll || notification.getRecipientUserId().equals(recipient)
                || "SYSTEM".equals(notification.getRecipientUserId());
        if (!allowed) {
            throw BusinessException.forbidden("FORBIDDEN", "You cannot change this notification.");
        }
        notification.setStatus("READ");
        return toView(notificationRepository.save(notification));
    }

    private NotificationView toView(Notification notification) {
        return new NotificationView(notification.getId(), notification.getRecipientUserId(),
                notification.getEventType(), notification.getChannel(), notification.getSubject(),
                notification.getMessage(), notification.getStatus(), notification.getReferenceId(),
                notification.getCreatedAt());
    }
}

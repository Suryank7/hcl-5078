package com.example.inventory.notification.repository;

import com.example.inventory.notification.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, String> {

    boolean existsBySourceEventId(String sourceEventId);

    long countByRecipientUserIdOrRecipientUserIdAndStatus(String recipient, String broadcast, String status);

    @Query("""
            select n from Notification n
            where (n.recipientUserId = :recipient or n.recipientUserId = 'SYSTEM' or :all = true)
              and (:status is null or n.status = :status)
            order by n.createdAt desc
            """)
    Page<Notification> search(@Param("recipient") String recipient,
                              @Param("status") String status,
                              @Param("all") boolean all,
                              Pageable pageable);
}

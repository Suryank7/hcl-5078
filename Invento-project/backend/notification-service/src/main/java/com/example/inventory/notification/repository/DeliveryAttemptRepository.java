package com.example.inventory.notification.repository;

import com.example.inventory.notification.entity.DeliveryAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeliveryAttemptRepository extends JpaRepository<DeliveryAttempt, String> {

    List<DeliveryAttempt> findByNotificationIdOrderByAttemptNoAsc(String notificationId);
}

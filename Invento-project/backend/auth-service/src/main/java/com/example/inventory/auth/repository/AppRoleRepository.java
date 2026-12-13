package com.example.inventory.auth.repository;

import com.example.inventory.auth.entity.AppRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AppRoleRepository extends JpaRepository<AppRole, String> {

    Optional<AppRole> findByName(String name);
}

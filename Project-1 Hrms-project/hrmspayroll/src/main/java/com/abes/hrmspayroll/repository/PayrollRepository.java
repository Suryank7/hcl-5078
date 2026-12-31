package com.abes.hrmspayroll.repository;

import com.abes.hrmspayroll.model.Payroll;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface PayrollRepository extends JpaRepository<Payroll, Long> {
    List<Payroll> findByEmployeeIdOrderByYearDescMonthDesc(Long employeeId);

    Optional<Payroll> findFirstByEmployeeIdAndMonthAndYearOrderByIdDesc(Long employeeId, int month, int year);
}

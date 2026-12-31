package com.abes.hrmspayroll.service;

import com.abes.hrmspayroll.client.AttendanceClient;
import com.abes.hrmspayroll.dto.MonthlyAttendanceResponse;
import com.abes.hrmspayroll.model.Payroll;
import com.abes.hrmspayroll.model.SalaryStructure;
import com.abes.hrmspayroll.repository.PayrollRepository;
import com.abes.hrmspayroll.repository.SalaryStructureRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class PayrollService {

    private static final int MONEY_SCALE = 2;

    @Autowired
    private SalaryStructureRepository salaryStructureRepository;

    @Autowired
    private PayrollRepository payrollRepository;

    @Autowired
    private AttendanceClient attendanceClient;

    public SalaryStructure saveStructure(SalaryStructure structure) {
        validateNonNegative("Basic salary", structure.getBasicSalary());
        validateNonNegative("HRA", structure.getHra());
        validateNonNegative("Other allowance", structure.getOtherAllowance());
        validateNonNegative("PF", structure.getPf());
        validateNonNegative("ESI", structure.getEsi());
        return salaryStructureRepository.save(structure);
    }

    public SalaryStructure getStructure(Long employeeId) {
        return salaryStructureRepository.findById(employeeId)
            .orElseThrow(() -> new RuntimeException("Salary structure not found for employee " + employeeId));
    }

    @Transactional
    public Payroll calculateSalary(long employeeId, int month, int year, int totalWorkingDays, int presentDays) {
        if (totalWorkingDays <= 0) {
            throw new IllegalArgumentException("Working days must be greater than zero");
        }
        if (presentDays < 0) {
            throw new IllegalArgumentException("Present days cannot be negative");
        }
        if (presentDays > totalWorkingDays) {
            throw new IllegalArgumentException("Present days cannot exceed working days");
        }

        SalaryStructure structure = getStructure(employeeId);
        validateNonNegative("Basic salary", structure.getBasicSalary());
        validateNonNegative("HRA", structure.getHra());
        validateNonNegative("Other allowance", structure.getOtherAllowance());
        validateNonNegative("PF", structure.getPf());
        validateNonNegative("ESI", structure.getEsi());

        BigDecimal workingDays = BigDecimal.valueOf(totalWorkingDays);
        BigDecimal present = BigDecimal.valueOf(presentDays);

        BigDecimal monthlyGross = money(structure.getBasicSalary())
            .add(money(structure.getHra()))
            .add(money(structure.getOtherAllowance()));

        // Prorate monthly gross and deductions by attendance.
        BigDecimal earnedGross = prorate(monthlyGross, present, workingDays);
        BigDecimal pf = prorate(money(structure.getPf()), present, workingDays);
        BigDecimal esi = prorate(money(structure.getEsi()), present, workingDays);
        BigDecimal totalDeductions = pf.add(esi);
        BigDecimal netSalary = earnedGross.subtract(totalDeductions);

        if (netSalary.signum() < 0) {
            throw new IllegalArgumentException("Net salary cannot be negative");
        }

        // Update the existing employee-month record instead of creating a duplicate.
        Payroll payroll = payrollRepository
            .findFirstByEmployeeIdAndMonthAndYearOrderByIdDesc(employeeId, month, year)
            .orElseGet(Payroll::new);

        payroll.setEmployeeId(employeeId);
        payroll.setMonth(month);
        payroll.setYear(year);
        payroll.setTotalWorkingDays(totalWorkingDays);
        payroll.setPresentDays(presentDays);
        payroll.setAbsentDays(totalWorkingDays - presentDays);
        payroll.setGrossSalary(earnedGross.doubleValue());
        payroll.setAbsentDeduction(0.0);
        payroll.setPf(pf.doubleValue());
        payroll.setEsi(esi.doubleValue());
        payroll.setNetSalary(netSalary.doubleValue());
        payroll.setCalculatedAt(LocalDateTime.now());

        return payrollRepository.save(payroll);
    }

    public Payroll calculateSalaryFromAttendance(long employeeId, int month, int year, int totalWorkingDays) {
        MonthlyAttendanceResponse attendance = attendanceClient.getMonthlyAttendance(employeeId, month, year);
        int presentDays = Math.toIntExact(attendance.getPresentDays());
        return calculateSalary(employeeId, month, year, totalWorkingDays, presentDays);
    }

    public List<Payroll> getHistory(Long employeeId) {
        return payrollRepository.findByEmployeeIdOrderByYearDescMonthDesc(employeeId);
    }

    private static BigDecimal money(double value) {
        return BigDecimal.valueOf(value).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }

    private static BigDecimal prorate(BigDecimal amount, BigDecimal presentDays, BigDecimal workingDays) {
        return amount.multiply(presentDays)
            .divide(workingDays, MONEY_SCALE, RoundingMode.HALF_UP);
    }

    private static void validateNonNegative(String name, double value) {
        if (value < 0) {
            throw new IllegalArgumentException(name + " cannot be negative");
        }
    }
}

package com.abes.hrmspayroll.service;

import com.abes.hrmspayroll.client.AttendanceClient;
import com.abes.hrmspayroll.dto.MonthlyAttendanceResponse;
import com.abes.hrmspayroll.model.Payroll;
import com.abes.hrmspayroll.model.SalaryStructure;
import com.abes.hrmspayroll.repository.PayrollRepository;
import com.abes.hrmspayroll.repository.SalaryStructureRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class PayrollService {

    @Autowired
    private SalaryStructureRepository salaryStructureRepository;

    @Autowired
    private PayrollRepository payrollRepository;

    @Autowired
    private AttendanceClient attendanceClient;

    public SalaryStructure saveStructure(SalaryStructure structure) {
        return salaryStructureRepository.save(structure);
    }

    public SalaryStructure getStructure(Long employeeId) {
        return salaryStructureRepository.findById(employeeId)
            .orElseThrow(() -> new RuntimeException("Salary structure not found for employee " + employeeId));
    }

    public Payroll calculateSalary(long employeeId, int month, int year, int totalWorkingDays, int presentDays) {
        if (totalWorkingDays <= 0) {
            throw new RuntimeException("Total working days must be greater than zero");
        }
        if (presentDays > totalWorkingDays) {
            throw new RuntimeException("Present days cannot exceed working days");
        }

        SalaryStructure structure = getStructure(employeeId);
        double grossSalary = structure.getBasicSalary() + structure.getHra() + structure.getOtherAllowance();
        double perDaySalary = grossSalary / totalWorkingDays;
        int absentDays = totalWorkingDays - presentDays;
        double absentDeduction = perDaySalary * absentDays;
        double netSalary = grossSalary - absentDeduction - structure.getPf() - structure.getEsi();

        Payroll payroll = new Payroll();
        payroll.setEmployeeId(employeeId);
        payroll.setMonth(month);
        payroll.setYear(year);
        payroll.setTotalWorkingDays(totalWorkingDays);
        payroll.setPresentDays(presentDays);
        payroll.setAbsentDays(absentDays);
        payroll.setGrossSalary(grossSalary);
        payroll.setAbsentDeduction(absentDeduction);
        payroll.setPf(structure.getPf());
        payroll.setEsi(structure.getEsi());
        payroll.setNetSalary(netSalary);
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
}

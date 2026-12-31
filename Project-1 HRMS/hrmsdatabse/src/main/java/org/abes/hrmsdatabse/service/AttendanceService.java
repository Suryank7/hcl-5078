
package org.abes.hrmsdatabse.service;

import org.abes.hrmsdatabse.dto.MonthlyAttendanceResponse;
import org.abes.hrmsdatabse.model.Attendance;
import org.abes.hrmsdatabse.model.Employee;
import org.abes.hrmsdatabse.repository.AttendanceRepository;
import org.abes.hrmsdatabse.repository.EmployeeRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class AttendanceService {

    @Autowired
    private AttendanceRepository attendanceRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    // 1. Get all attendance records for an employee
    public List<Attendance> getAttendanceForEmployee(long empId) {
        return attendanceRepository
                .findByEmployee_EmpIdOrderByAttendancedateDesc(empId);
    }

    // 2. Mark attendance
    public String markAttendance(Attendance attendance) {

        if (attendance == null || attendance.getEmployee() == null) {
            return "Attendance not marked: Employee information missing";
        }

        Long empIdValue = attendance.getEmployee().getEmpId();
        if (empIdValue == null) {
            return "Attendance not marked: Employee ID missing";
        }
        long empId = empIdValue;

        if (!employeeRepository.existsById(empId)) {
            return "Attendance not marked: Employee does not exist";
        }

        LocalDate today = LocalDate.now();

        java.util.Optional<Attendance> existing =
                attendanceRepository.findByEmployee_EmpIdAndAttendancedate(empId, today);

        if (existing.isPresent()) {
            Attendance record = existing.get();
            if (attendance.getOutTime() != null && record.getOutTime() == null) {
                record.setOutTime(attendance.getOutTime());
                attendanceRepository.save(record);
                return "Attendance updated successfully";
            }
            return "Attendance already marked for today";
        }

        attendance.setAttendancedate(today);
        attendanceRepository.save(attendance);

        return "Attendance marked successfully";
    }

    // 3. Get monthly attendance for payroll calculation
    public MonthlyAttendanceResponse getMonthlyAttendance(
            long empId, int month, int year) {

        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("Invalid month");
        }

        YearMonth yearMonth = YearMonth.of(year, month);

        LocalDate startDate = yearMonth.atDay(1);
        LocalDate endDate = yearMonth.atEndOfMonth();

        Employee employee = employeeRepository.findById(empId)
                .orElseThrow(() ->
                        new RuntimeException("Employee not found"));

        long presentDays = attendanceRepository.countPresentDays(
                empId, startDate, endDate
        );

        return new MonthlyAttendanceResponse(
                employee.getEmpId(),
                employee.getEmpName(),
                employee.getDesignation(),
                month,
                year,
                Math.toIntExact(presentDays)
        );
    }
}
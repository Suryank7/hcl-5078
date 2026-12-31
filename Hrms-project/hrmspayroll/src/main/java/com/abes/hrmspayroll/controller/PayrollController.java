package com.abes.hrmspayroll.controller;

import com.abes.hrmspayroll.model.Payroll;
import com.abes.hrmspayroll.model.SalaryStructure;
import com.abes.hrmspayroll.service.PayrollService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/payroll")
public class PayrollController {

    @Autowired
    private PayrollService payrollService;

    @PostMapping("/structure")
    public ResponseEntity<SalaryStructure> saveStructure(@RequestBody SalaryStructure structure) {
        return ResponseEntity.ok(payrollService.saveStructure(structure));
    }

    @GetMapping("/structure/{employeeId}")
    public ResponseEntity<SalaryStructure> getStructure(@PathVariable Long employeeId) {
        try {
            return ResponseEntity.ok(payrollService.getStructure(employeeId));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/calculate")
    public ResponseEntity<Payroll> calculate(
            @RequestParam long employeeId,
            @RequestParam int month,
            @RequestParam int year,
            @RequestParam int totalWorkingDays,
            @RequestParam int presentDays) {
        return ResponseEntity.ok(payrollService.calculateSalary(employeeId, month, year, totalWorkingDays, presentDays));
    }

    @PostMapping("/calculate-from-attendance")
    public ResponseEntity<Payroll> calculateFromAttendance(
            @RequestParam long employeeId,
            @RequestParam int month,
            @RequestParam int year,
            @RequestParam int totalWorkingDays) {
        return ResponseEntity.ok(payrollService.calculateSalaryFromAttendance(employeeId, month, year, totalWorkingDays));
    }

    @GetMapping("/history/{employeeId}")
    public ResponseEntity<List<Payroll>> getHistory(@PathVariable Long employeeId) {
        return ResponseEntity.ok(payrollService.getHistory(employeeId));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> handleBadRequest(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(e.getMessage());
    }
}
